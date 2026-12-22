import { dbNodes } from '../src/utils/firestoreSchema.js';
import express from 'express';
import { randomUUID } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { accessState, materialUrl } from '../src/utils/courseAccess.js';
import { prepareAssessment, grade } from '../src/utils/assessment.js';

function requireCheck(ok, status, message) {
  if (!ok) throw Object.assign(new Error(message), { status });
}

const escapeHtml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function certificateRoutes(db, verify) {
  const router = express.Router();
  router.use(express.json({ limit: '128kb' }));
  router.use((req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' });
    next();
  });
  router.get('/verify/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      requireCheck(/^[a-f0-9-]{36}$/.test(id), 404, 'Certificate unavailable');
      const record = (await db.collection(dbNodes.certificates).doc(id).get()).data();
      requireCheck(record && !record.revoked, 404, 'Certificate unavailable');
      res.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'");
      res.type('html').send(`<!doctype html><html lang="en"><meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <title>Verified course completion · Bharatam</title><style>
      @page{size:landscape}body{font:16px system-ui;color:#233349;text-align:center;margin:4vw}
      main{border:5px double #bd5920;padding:6vw 3vw;overflow-wrap:anywhere}
      strong{color:#984010;letter-spacing:.18em}h1,h2{font-family:Georgia,serif}
      h1{font-size:clamp(30px,5vw,64px)}h2{font-size:32px}small{display:block;margin:2em 0}
      </style><main><strong>BHARATAM</strong><h1>Certificate of completion</h1>
      <h2>${escapeHtml(record.name)}</h2><p>Completed the course and passed the final assessment</p>
      <h2>${escapeHtml(record.title)}</h2><p>Issued ${record.issuedAt.toDate().toISOString().slice(0,10)}</p>
      <small>Verified · ${id}</small></main></html>`);
    } catch (error) { next(error); }
  });

  router.post('/:courseId/:action', async (req, res, next) => {
    try {
      const token = req.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
      requireCheck(token, 401, 'Sign in first.');
      const identity = await verify(token).catch(() => null);
      requireCheck(identity?.uid, 401, 'Please sign in again.');
      const { uid } = identity;
      const { courseId, action } = req.params;
      requireCheck(/^[\w-]+$/.test(courseId), 400, 'Invalid course.');
      const courseRef = db.collection(dbNodes.courses).doc(courseId);
      const examRef = db.collection(dbNodes.exams).doc(courseId);
      const resultRef = db.collection(dbNodes.results).doc(uid).collection('courses').doc(courseId);
      const output = await db.runTransaction(async tx => {
        const [profile, course, exam, prior] = await tx.getAll(db.collection(dbNodes.users).doc(uid), courseRef, examRef, resultRef);
        const user = profile.data();
        const c = course.data();
        requireCheck(user && !user.isBlocked && c, 403, 'Access unavailable.');
        if (action === 'configure' || action === 'edit') {
          requireCheck(user.isSuperAdmin === true || ['superadmin', 'super_admin'].includes(user.role), 403, 'Admin access required.');
          if (action === 'edit') return { assessment: exam.data()?.assessment };
          const assessment = req.body?.assessment;
          let quiz;
          try { quiz = prepareAssessment(assessment); } catch (error) { requireCheck(false, 400, error.message); }
          requireCheck(quiz && quiz.pass > 0 && !quiz.minutes, 400, 'Add a question and a positive passing percentage.');
          const practice = c.assessment?.questions || [];
          requireCheck(!quiz.questions.some(q => practice.some(p => p.questionText?.trim().toLowerCase() === q.text.toLowerCase())),
            400, 'Use different questions from the public practice quiz.');
          tx.set(examRef, { assessment, version: randomUUID() });
          return { saved: true };
        }
        requireCheck(['start', 'submit'].includes(action), 400, 'Invalid action.');
        const { enrollmentId, answers, version } = req.body || {};
        requireCheck(typeof enrollmentId === 'string' && /^[^/]+$/.test(enrollmentId), 400, 'Enrollment required.');
        const [enrollment, progress] = await tx.getAll(db.collection(dbNodes.enrollments).doc(enrollmentId),
          db.collection(dbNodes.progress).doc(uid).collection('courses').doc(courseId));
        const row = enrollment.data();
        requireCheck(row?.userId === uid && (row.courseId || row.course_id) === courseId &&
          accessState(row, c) === 'Active', 403, 'Active enrollment required.');
        if (prior.data()?.certificateId) return { certificateId: prior.data().certificateId };
        requireCheck(exam.exists, 404, 'No final assessment has been published yet.');
        const done = new Set(progress.data()?.completed || []);
        const required = [];
        for (const kind of ['videos', 'pdfs']) {
          const files = await tx.get(courseRef.collection(kind));
          for (const file of files.docs) if (materialUrl(file.data())) required.push(kind + '/' + file.id);
        }
        requireCheck(required.length && required.every(key => done.has(key)), 409, 'Complete all published lessons first.');
        const quiz = prepareAssessment(exam.data().assessment);
        if (action === 'start') return {
          version: exam.data().version, pass: quiz.pass, questions: quiz.questions.map(({ text, options }) => ({ text, options }))
        };
        requireCheck(version === exam.data().version, 409, 'Questions changed. Reopen the assessment.');
        requireCheck(Array.isArray(answers) && answers.length === quiz.questions.length &&
          answers.every(v => Number.isInteger(v) && v >= 0 && v < 4), 400, 'Answer every question.');
        const result = grade(quiz, answers);
        const certificateId = result.passed ? randomUUID() : null;
        const issuedAt = new Date();
        if (certificateId) {
          const name = user.fullName || user.displayName || user.name;
          requireCheck(typeof name === 'string' && name.trim(), 409, 'Save your profile name first.');
          tx.create(db.collection(dbNodes.certificates).doc(certificateId), {
            courseId, name, title: c.courseName || c.title || 'Course', issuedAt, revoked: false
          });
          tx.create(db.collection(dbNodes.notifications).doc(uid).collection('certificates').doc(certificateId), {
            certificateId, title: c.courseName || c.title || 'Course', issuedAt
          });
        }
        tx.set(resultRef, { version, ...result, certificateId, enrollmentId, submittedAt: issuedAt });
        return { passed: result.passed, certificateId };
      });
      res.json(output);
    } catch (error) { next(error); }
  });
  router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = [400, 401, 403, 404, 409].includes(error.status) ? error.status : 500;
    res.status(status).json({ error: status === 500 ? 'Certificate service unavailable.' : error.message });
  });
  return router;
}

export function configureCertificates(app, env) {
  if (env.CERTIFICATES_ENABLED !== 'true') return;
  if (!env.FIREBASE_PROJECT_ID) throw Error('Certificate service needs FIREBASE_PROJECT_ID');
  const firebase = initializeApp({ projectId: env.FIREBASE_PROJECT_ID }, 'certificates');
  app.use('/api/certificates', certificateRoutes(getFirestore(firebase), token => getAuth(firebase).verifyIdToken(token, true)));
}
