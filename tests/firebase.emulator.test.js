import assert from 'node:assert/strict';
import test from 'node:test';
import process from 'node:process';
import { randomUUID } from 'node:crypto';
import { serverTimestamp } from 'firebase/firestore';
import { requestResumeChange } from '../src/utils/requestResumeChange.js';
import { careerApplication } from '../src/utils/careerApplications.js';
import { sendCareerMessage, watchCareerMessages } from '../src/utils/careerMessages.js';
import { runTransaction, writeBatch, getCountFromServer } from 'firebase/firestore';
import { readResume } from '../src/utils/resumeFile.js';
import { checkDashboardAccess } from './dashboardAccess.js';
import { changeTicket, supportTicket, filterTickets } from '../src/utils/supportTickets.js';
import { notificationFeed } from '../src/utils/notifications.js';
import { needsReview, reviewSummary, saveReview } from '../src/utils/courseReview.js';
import { courseUpload, readCourseMedia, removeCourseFile } from '../src/utils/courseMedia.js';
import { dbNodes, adminBackup } from '../src/utils/firestoreSchema.js';
import { adminProfile, emailProfile, restoreSession, saveSession, endSession } from '../src/utils/portalSession.js';
import { savePartner } from '../src/utils/companyAccess.js';
import { finishTrainerLogin, indianPhone } from '../src/utils/trainerAuth.js';
import { PhoneAuthCredential, signInWithCredential } from 'firebase/auth';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signOut, signInWithEmailAndPassword } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDocFromServer, getFirestore, setDoc, terminate, collection, query, where, getDocsFromServer, updateDoc, deleteDoc } from 'firebase/firestore';

test('local accounts, course ownership, admin read and logout', { timeout: 90000 }, async t => {
  const projectId = 'demo-bharatam';
  assert.equal(process.env.GCLOUD_PROJECT, projectId);
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:19099');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18080');
  const app = initializeApp({ projectId, apiKey: 'demo-only' });
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:19099', { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 18080);
  t.after(async () => {
    await terminate(db);
    await deleteApp(app);
  });

  const adminPassword = randomUUID();
  const trainerPassword = randomUUID();
  async function account(role) {
    const email = role + '-' + randomUUID() + '@example.test';
    const password = role === 'superadmin' ? adminPassword : role === 'trainer' ? trainerPassword : randomUUID();
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    // Provision fixtures through the local emulator so stricter client rules can be tested later.
    const url = 'http://127.0.0.1:18080/v1/projects/demo-bharatam/databases/(default)/documents/bharatam_users/';
    const result = await fetch(url + user.uid, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: {
        uid: { stringValue: user.uid }, role: { stringValue: role },
        isSuperAdmin: { booleanValue: role === 'superadmin' },
        isBlocked: { booleanValue: false }
      } })
    });
    assert.equal(result.ok, true, 'fixture creation failed');
    return user.uid;
  }

  const trainerId = await account('trainer');
  const trainerEmail = auth.currentUser.email;
  await assert.rejects(getDocsFromServer(collection(db, dbNodes.careerApplications)), { code: 'permission-denied' });
  await assert.rejects(adminProfile(auth, db), /Administrator profile required/);
  const course = doc(db, 'bharatam_courses', randomUUID());
  const draft = { trainerId, title: 'Local course', status: 'Draft', approvalStatus: 'draft' };
  await setDoc(course, draft);
  assert.deepEqual((await getDocFromServer(course)).data(), draft);
  await signOut(auth);
  assert.equal(auth.currentUser, null);
  await assert.rejects(getDocFromServer(course), { code: 'permission-denied' });
  await account('company');
  await assert.rejects(adminProfile(auth, db), /Administrator profile required/);
  await assert.rejects(getDocFromServer(course), { code: 'permission-denied' });
  await signOut(auth);
  await account('admin');
  await assert.rejects(adminProfile(auth, db), /Administrator profile required/);
  await signOut(auth);
  const uid = await account('superadmin');
  const adminEmail = auth.currentUser.email;
  assert.deepEqual((await getDocFromServer(course)).data(), draft);
  const admin = await adminProfile(auth, db);
  assert.equal(admin.uid, uid);
  await t.test('student chat exchanges live messages with admin and rejects impersonation', { timeout: 20000 }, async sub => {
    const mobile = initializeApp({ projectId, apiKey: 'demo-only' }, 'student-chat');
    const login = getAuth(mobile);
    connectAuthEmulator(login, 'http://127.0.0.1:19099', { disableWarnings: true });
    const client = getFirestore(mobile);
    connectFirestoreEmulator(client, '127.0.0.1', 18080);
    sub.after(async () => { await terminate(client); await deleteApp(mobile); });
    const { user } = await createUserWithEmailAndPassword(login, randomUUID() + '@example.test', randomUUID());
    const ref = doc(client, dbNodes.careerApplications, user.uid);
    const thread = collection(ref, 'messages');
    const message = { senderId: user.uid, senderName: 'Example', senderRole: 'student',
      message: 'Any feedback?', createdAt: serverTimestamp() };
    const denied = { code: 'permission-denied' };
    await assert.rejects(setDoc(doc(thread), message), denied);
    await setDoc(ref, { studentId: user.uid, status: 'PENDING_REVIEW', adminFeedback: '',
      currentResumeName: 'test.pdf', currentResumeUrl: 'data:application/pdf;base64,JVBERi0xLjcA/w==',
      submittedAt: serverTimestamp(), updatedAt: serverTimestamp() });
    const received = (store, count) => new Promise((resolve, reject) => {
      const stop = watchCareerMessages(store, user.uid, rows => {
        if (rows.length === count && rows.every(row => !row.pending)) resolve(rows);
      }, reject);
      sub.after(stop);
    });
    const web = received(db, 1);
    const reply = received(client, 2);
    const sent = doc(thread);
    await setDoc(sent, message);
    assert.equal((await web)[0].message, message.message);
    await sendCareerMessage(db, user.uid, admin, 'Please update your CV');
    assert.deepEqual((await reply).map(row => row.senderRole), ['student', 'admin']);
    for (const patch of [{ senderRole: 'admin' }, { senderRole: 'trainer' }, { senderId: uid }, { message: '  ' }]) {
      await assert.rejects(setDoc(doc(thread), { ...message, ...patch }), denied);
    }
    await assert.rejects(deleteDoc(sent), denied);
    await createUserWithEmailAndPassword(login, randomUUID() + '@example.test', randomUUID());
    await assert.rejects(getDocsFromServer(thread), denied);
    await assert.rejects(setDoc(doc(thread), { ...message, senderId: login.currentUser.uid }), denied);
  });
  await t.test('mobile Base64 submission, web preview, modification and replacement stay owner scoped', async () => {
    const email = randomUUID() + '@example.test';
    const password = randomUUID();
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    const ref = doc(db, dbNodes.careerApplications, user.uid);
    const versions = collection(ref, 'resumeVersions');
    const first = 'data:application/pdf;base64,JVBERi0xLjcA/w==';
    const replacement = 'data:application/pdf;base64,' + btoa('%PDF-1.7 revised');
    const read = async () => careerApplication({ id: user.uid, ...(await getDocFromServer(ref)).data() });
    const upload = async (resumeUrl, status) => {
      const version = doc(versions);
      const batch = writeBatch(db);
      const fields = { status, currentResumeName: 'test.pdf', currentResumeUrl: resumeUrl, updatedAt: serverTimestamp() };
      if (status === 'PENDING_REVIEW') {
        batch.set(ref, { ...fields, studentId: user.uid, studentName: 'Example', email, contactNumber: '',
          completedCourseIds: [], completedCourses: [], courseId: '', courseName: '',
          adminFeedback: '', submittedAt: serverTimestamp() }, { merge: true });
      } else batch.update(ref, fields);
      batch.set(version, { versionId: version.id, submittedBy: user.uid, submittedAt: serverTimestamp(),
        status, fileName: 'test.pdf', resumeUrl });
      await batch.commit();
    };
    try {
      assert.equal((await getDocFromServer(ref)).exists(), false);
      assert.equal((await getCountFromServer(versions)).data().count, 0);
      await assert.rejects(upload('data:text/html;base64,QUJD', 'PENDING_REVIEW'), { code: 'permission-denied' });
      await upload(first, 'PENDING_REVIEW');
      await signInWithEmailAndPassword(auth, trainerEmail, trainerPassword);
      await assert.rejects(read(), { code: 'permission-denied' });
      await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
      const row = await read();
      assert.equal((await readResume(row.resume)).size, 10);
      await requestResumeChange(db, row, 'Replace PDF');
      await signInWithEmailAndPassword(auth, email, password);
      await upload(replacement, 'RESUBMITTED');
      assert.equal((await getDocsFromServer(versions)).size, 2);
      await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
      assert.equal(await (await readResume((await read()).resume)).text(), '%PDF-1.7 revised');
      await requestResumeChange(db, await read(), 'Upload full resume');
      await signInWithEmailAndPassword(auth, email, password);
      const maximum = 'data:application/pdf;base64,' + btoa('%PDF-'.padEnd(700 * 1024, ' '));
      await upload(maximum, 'RESUBMITTED');
      assert.equal((await getCountFromServer(versions)).data().count, 3);
      await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
      assert.equal((await readResume((await read()).resume)).size, 700 * 1024);
    } finally {
      await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
    }
  });
  await t.test('career applications allow admin review without changing student details', async review => {
    const id = trainerId;
    const url = 'http://127.0.0.1:18080/v1/projects/demo-bharatam/databases/(default)/documents/careerGuidance/' + id;
    const result = await fetch(url, { method: 'PATCH',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { studentId: { stringValue: id }, status: { stringValue: 'PENDING_REVIEW' } } }) });
    assert.ok(result.ok);
    const ref = doc(db, dbNodes.careerApplications, id);
    assert.ok((await getDocsFromServer(collection(db, dbNodes.careerApplications))).docs.some(d => d.id === id));
    await review.test('career chat orders messages, isolates threads and checks sender identities', async () => {
      const thread = collection(ref, 'messages');
      const sent = await sendCareerMessage(db, id, admin, '  Please send a PDF.  ');
      const first = (await getDocFromServer(sent)).data();
      assert.equal(first.senderId, uid);
      assert.equal(first.senderRole, 'admin');
      assert.equal(first.message, 'Please send a PDF.');
      assert.ok(first.createdAt.toMillis());
      await assert.rejects(sendCareerMessage(db, id, admin, '  '), /Enter a message/);
      await assert.rejects(updateDoc(sent, { message: 'Edited' }), { code: 'permission-denied' });
      await assert.rejects(deleteDoc(sent), { code: 'permission-denied' });
      await signInWithEmailAndPassword(auth, trainerEmail, trainerPassword);
      try {
        await assert.rejects(getDocsFromServer(collection(db, dbNodes.careerApplications, uid, 'messages')), { code: 'permission-denied' });
        await assert.rejects(setDoc(doc(thread), { ...first, senderId: id, createdAt: serverTimestamp() }), { code: 'permission-denied' });
        await assert.rejects(setDoc(doc(thread), { ...first, senderRole: 'trainer', createdAt: serverTimestamp() }), { code: 'permission-denied' });
        await assert.rejects(setDoc(doc(thread), { ...first, senderRole: 'trainer', senderId: id, message: '  ', createdAt: serverTimestamp() }), { code: 'permission-denied' });
        await sendCareerMessage(db, id, { role: 'trainer', uid: id, fullName: 'Trainer' }, 'Uploaded.');
      } finally {
        await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
      }
      const rows = await new Promise((resolve, reject) => {
        const stop = watchCareerMessages(db, id, messages => {
          if (messages.length !== 2 || messages.some(m => m.pending)) return;
          stop();
          resolve(messages);
        }, reject);
      });
      assert.deepEqual(rows.map(m => m.senderRole), ['admin', 'trainer']);
      assert.deepEqual(rows.map(m => m.message), ['Please send a PDF.', 'Uploaded.']);
    });
    const read = async () => careerApplication({ id, ...(await getDocFromServer(ref)).data() });
    const initial = await read();
    await assert.rejects(requestResumeChange(db, initial, '  '), /Enter/);
    await requestResumeChange(db, initial, ' Update ');
    const requested = await read();
    assert.equal(requested.status, 'Needs Modification');
    assert.equal(requested.feedback, 'Update');
    await requestResumeChange(db, requested, 'Replace PDF');
    await assert.rejects(requestResumeChange(db, requested, 'Old'), /changed/);
    await signInWithEmailAndPassword(auth, trainerEmail, trainerPassword);
    try {
      assert.equal((await read()).feedback, 'Replace PDF');
      await assert.rejects(updateDoc(ref, { status: 'VERIFIED' }), { code: 'permission-denied' });
      await assert.rejects(getDocsFromServer(collection(db, dbNodes.careerApplications)), { code: 'permission-denied' });
      const resumeUrl = 'https://firebasestorage.googleapis.com/v0/b/bharatam-f3cd7.firebasestorage.app/o/career_guidance%2F' + id + '%2Fresumes%2F123.pdf?alt=media';
      const version = doc(collection(ref, 'resumeVersions'));
      await runTransaction(db, async tx => {
        await tx.get(ref);
        tx.update(ref, { status: 'RESUBMITTED', currentResumeName: 'New.pdf', currentResumeUrl: resumeUrl, updatedAt: serverTimestamp() });
        tx.set(version, { versionId: version.id, submittedBy: id, submittedAt: serverTimestamp(),
          status: 'RESUBMITTED', fileName: 'New.pdf', resumeUrl });
      });
      assert.equal((await read()).status, 'Pending');
    } finally {
      await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
    }
    await updateDoc(ref, { status: 'VERIFIED', adminFeedback: '', updatedAt: serverTimestamp() });
    await assert.rejects(updateDoc(ref, { email: 'changed@example.test' }), { code: 'permission-denied' });
  });
  await t.test('admin backup inventory only requests collections the admin can read', async () => {
    for (const name of adminBackup) await getDocsFromServer(collection(db, name));
  });
  await t.test('separate course files, one canonical PDF and atomic parent updates', async () => {
    const ref = doc(db, dbNodes.courses, randomUUID());
    const parent = { ...draft, mediaKinds: [] };
    await setDoc(ref, parent);
    const pdf = courseUpload(ref, parent, 'pdf');
    const id = pdf.add({ title: 'Notes', contentType: 'pdf', approvalStatus: 'approved' });
    await pdf.commit();
    assert.equal((await getDocsFromServer(collection(ref, 'pdf'))).size, 0);
    assert.equal((await getDocsFromServer(collection(ref, 'pdfs'))).size, 1);
    await signInWithEmailAndPassword(auth, trainerEmail, trainerPassword);
    const videos = courseUpload(ref, parent, 'video');
    const videoId = videos.add({ title: 'Lesson', approvalStatus: 'pending' });
    await videos.commit({ hasPendingContent: true, contentApprovalStatus: 'pending' });
    const current = (await getDocFromServer(ref)).data();
    assert.deepEqual(current.mediaKinds.sort(), ['pdfs', 'videos']);
    assert.ok(current.updatedAt);
    assert.equal(current.videos, undefined);
    const files = await readCourseMedia(ref, current);
    assert.equal(files.pdfs[0].id, id);
    assert.equal(files.videos[0].id, videoId);
    const failed = courseUpload(ref, current, 'achievement');
    failed.add({ title: 'First', approvalStatus: 'pending' });
    failed.add({ title: 'Denied', approvalStatus: 'approved' });
    await assert.rejects(failed.commit(), { code: 'permission-denied' });
    assert.equal((await getDocsFromServer(collection(ref, 'achievements'))).size, 0);
    assert.equal((await getDocFromServer(ref)).data().mediaKinds.includes('achievements'), false);
    await removeCourseFile(ref, 'video', videoId);
    assert.equal((await getDocsFromServer(collection(ref, 'videos'))).size, 0);
    await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
    await removeCourseFile(ref, 'pdf', id);
    await deleteDoc(ref);
  });
  await t.test('dashboard collections enforce admin, trainer and company boundaries', async () => {
    await checkDashboardAccess({ auth, db, course, trainerId, trainerEmail, trainerPassword, account });
    await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
  });
  await t.test('ticket replies, edits, owner resolution and reopening stay tied to one ticket', async () => {
    const ref = doc(db, 'bharatam_support_queries', randomUUID());
    const read = async () => supportTicket(ref.id, (await getDocFromServer(ref)).data());
    const asAdmin = () => signInWithEmailAndPassword(auth, adminEmail, adminPassword);
    const asOwner = () => signInWithEmailAndPassword(auth, trainerEmail, trainerPassword);
    const denied = action => assert.rejects(action, { code: 'permission-denied' });
    await asOwner();
    const pending = { studentId: trainerId, question: 'Where are my notes?', status: 'pending', answer: '', createdAt: serverTimestamp() };
    await denied(setDoc(ref, { ...pending, studentId: 'someone-else' }));
    await denied(setDoc(ref, { ...pending, answeredBy: 'Support' }));
    await setDoc(ref, pending);
    await denied(updateDoc(ref, { status: 'solved' }));
    await asAdmin();
    const first = await read();
    assert.equal(filterTickets([first], 'pending', ref.id.slice(0, 10)).length, 1);
    await changeTicket(db, first, 'answer', 'Check your course.');
    const answered = await read();
    await changeTicket(db, answered, 'answer', 'Open View materials.');
    const edited = await read();
    assert.equal(edited.answer, 'Open View materials.');
    assert.equal(notificationFeed({ tickets: [edited] })[0].ticketId, ref.id);
    await asOwner();
    await assert.rejects(changeTicket(db, answered, 'solve'), /changed/);
    await denied(updateDoc(ref, { status: 'solved', updatedAt: 1000 }));
    await changeTicket(db, edited, 'solve');
    const solved = await read();
    assert.equal(solved.status, 'solved');
    assert.equal(filterTickets([solved], 'pending', '').length, 0);
    await denied(changeTicket(db, solved, 'reopen'));
    await account('trainer');
    await denied(getDocFromServer(ref));
    await asAdmin();
    await changeTicket(db, solved, 'reopen');
    const reopened = await read();
    assert.equal(reopened.status, 'pending');
    assert.equal(reopened.answer, edited.answer);
    await deleteDoc(ref);
  });
  await t.test('draft, submit, reject, resubmit and publish with media', async () => {
    await signInWithEmailAndPassword(auth, trainerEmail, trainerPassword);
    const ref = doc(db, 'bharatam_courses', randomUUID());
    const video = doc(ref, 'videos', 'demo');
    const read = async () => (await getDocFromServer(ref)).data();
    const view = async status => ({ ...await read(), status, videos: [{ id: 'demo' }] });
    await setDoc(ref, draft);
    await setDoc(video, { approvalStatus: 'pending', status: 'pending' });
    assert.equal(needsReview(draft), false);
    await assert.rejects(saveReview(ref, await view('Draft'), 'approved'), /not awaiting review/);
    await saveReview(ref, await view('Draft'), 'pending');
    assert.equal(needsReview(await view('Pending Review')), true);
    await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
    await saveReview(ref, await view('Pending Review'), 'rejected');
    assert.equal(needsReview(await view('Rejected')), false);
    await assert.rejects(saveReview(ref, await view('Rejected'), 'approved'), /not awaiting review/);
    assert.equal((await getDocFromServer(video)).data().status, 'rejected');
    await signInWithEmailAndPassword(auth, trainerEmail, trainerPassword);
    await saveReview(ref, await view('Rejected'), 'pending');
    await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
    await assert.rejects(saveReview(ref, await read(), 'approved'), /materials changed/i);
    assert.equal((await read()).approvalStatus, 'pending');
    await assert.rejects(saveReview(ref, await view('Pending Review'), 'approved', 101), /commission/);
    await saveReview(ref, await view('Pending Review'), 'approved', 15);
    assert.equal((await read()).commission, 15);
    assert.equal((await read()).status, 'Approved');
    assert.equal((await getDocFromServer(video)).data().status, 'active');
    const approved = { ...await read(), videos: [{ id: 'demo', status: 'active' }] };
    await assert.rejects(saveReview(ref, approved, 'rejected'), /not awaiting review/);
    await assert.rejects(saveReview(ref, approved, 'approved'), /not awaiting review/);
    await deleteDoc(video);
    await deleteDoc(ref);
  });
  await t.test('two admins cannot overwrite a completed review, including embedded files', async () => {
    const ref = doc(db, 'bharatam_courses', randomUUID());
    const pending = { trainerId, approvalStatus: 'pending', status: 'Pending Review',
      videos: [{ id: 'video', status: 'pending' }], pdfs: [{ id: 'pdf', status: 'pending' }] };
    await setDoc(ref, pending);
    const outcomes = await Promise.allSettled([
      saveReview(ref, pending, 'approved', 0), saveReview(ref, pending, 'rejected')
    ]);
    assert.equal(outcomes.filter(o => o.status === 'fulfilled').length, 1);
    assert.match(outcomes.find(o => o.status === 'rejected').reason.message, /changed/i);
    const saved = (await getDocFromServer(ref)).data();
    assert.equal(saved.videos[0].approvalStatus, saved.approvalStatus);
    assert.equal(saved.pdfs[0].approvalStatus, saved.approvalStatus);
    assert.equal(saved.hasPendingContent, false);
    await deleteDoc(ref);
  });
  await t.test('declines an unseen price or replacement file under the same ID', async () => {
    const ref = doc(db, 'bharatam_courses', randomUUID());
    const file = doc(ref, 'pdfs', 'handout');
    const pending = { trainerId, approvalStatus: 'pending', oneTimePrice: 299 };
    const handout = { status: 'pending', storageUrl: 'https://example.test/a.pdf' };
    await setDoc(ref, pending);
    await setDoc(file, handout);
    const view = { ...pending, price: '299', pdfs: [{ id: file.id, ...handout }] };
    await updateDoc(ref, { oneTimePrice: 399 });
    await assert.rejects(saveReview(ref, view, 'approved'), /Course changed/);
    await updateDoc(file, { storageUrl: 'https://example.test/b.pdf' });
    await assert.rejects(saveReview(ref, { ...view, price: '399' }, 'approved'), /materials changed/i);
    assert.equal((await getDocFromServer(ref)).data().approvalStatus, 'pending');
    assert.equal((await getDocFromServer(file)).data().status, 'pending');
    await deleteDoc(file);
    await deleteDoc(ref);
  });
  await t.test('review new uploads separately without changing approved terms or earlier files', async () => {
    const ref = doc(db, 'bharatam_courses', randomUUID());
    const video = doc(ref, 'videos', 'same');
    const pdf = doc(ref, 'pdfs', 'same');
    const badge = doc(ref, 'achievements', 'badge');
    const read = async d => (await getDocFromServer(d)).data();
    const view = async () => ({ ...await read(ref),
      videos: [{ id: video.id, ...await read(video) }], pdfs: [{ id: pdf.id, ...await read(pdf) }],
      achievements: [{ id: badge.id, ...await read(badge) }] });
    await setDoc(ref, { trainerId, approvalStatus: 'approved', isApproved: true, commission: 12.5,
      approvedAt: serverTimestamp(), hasPendingContent: true, contentApprovalStatus: 'pending' });
    await setDoc(video, { status: 'active', approvalStatus: 'approved', approvedAt: serverTimestamp() });
    await setDoc(pdf, { approvalStatus: 'pending', status: 'pending' });
    await setDoc(badge, { approvalStatus: 'pending', status: 'pending' });
    const initial = await view();
    assert.equal(reviewSummary(initial).total, 3);
    assert.equal(reviewSummary(initial).pending, 2);
    await saveReview(ref, initial, 'rejected', undefined, { kind: 'pdfs', id: pdf.id });
    const latest = await view();
    assert.equal(latest.pdfs[0].status, 'rejected');
    assert.equal(latest.hasPendingContent, true);
    assert.equal(needsReview(latest), true);
    await assert.rejects(saveReview(ref, initial, 'approved'), /changed/i);
    await saveReview(ref, latest, 'approved');
    const saved = await view();
    assert.deepEqual(saved.videos, initial.videos);
    assert.deepEqual(saved.pdfs, latest.pdfs);
    assert.equal(saved.achievements[0].status, 'active');
    assert.equal(saved.isApproved, true);
    assert.equal(saved.approvalStatus, 'approved');
    assert.equal(saved.commission, initial.commission);
    assert.deepEqual(saved.approvedAt, initial.approvedAt);
    assert.equal(saved.hasPendingContent, false);
    assert.equal(needsReview(saved), false);
    await Promise.all([video, pdf, badge, ref].map(d => deleteDoc(d)));
  });
  await t.test('paid materials require current enrollment and progress is private', async () => {
    const ref = doc(db, 'bharatam_courses', randomUUID());
    const video = doc(ref, 'videos', 'sample');
    const enrollment = doc(db, 'enrollments', randomUUID());
    const progress = doc(db, 'learning_progress', trainerId, 'courses', ref.id);
    const write = () => setDoc(progress, { enrollmentId: enrollment.id, completed: ['videos/sample'], updatedAt: serverTimestamp() });
    const denied = operation => assert.rejects(operation, { code: 'permission-denied' });
    await setDoc(ref, { trainerId: 'other', approvalStatus: 'approved' });
    await setDoc(video, { approvalStatus: 'approved', isFree: false });
    await setDoc(enrollment, { userId: 'other', courseId: ref.id, status: 'active' });
    await signOut(auth);
    await denied(getDocFromServer(video));
    const login = () => signInWithEmailAndPassword(auth, trainerEmail, trainerPassword);
    const asAdmin = () => signInWithEmailAndPassword(auth, adminEmail, adminPassword);
    await login();
    await denied(write());
    await denied(getDocFromServer(video));
    await asAdmin();
    await updateDoc(enrollment, { userId: trainerId });
    await login();
    await write();
    assert.ok((await getDocFromServer(video)).exists());
    const attempt = doc(progress, 'practice', 'quiz1');
    const start = () => setDoc(attempt, { enrollmentId: enrollment.id, answers: {}, startedAt: serverTimestamp(), submittedAt: null });
    await start();
    await updateDoc(attempt, { 'answers.0': 2 });
    await denied(start());
    await updateDoc(attempt, { submittedAt: serverTimestamp() });
    assert.equal((await getDocFromServer(attempt)).data().answers[0], 2);
    await denied(updateDoc(attempt, { 'answers.0': 1 }));
    await start();
    await asAdmin();
    await denied(getDocFromServer(attempt));
    await denied(getDocFromServer(progress));
    await updateDoc(enrollment, { status: 'revoked' });
    await login();
    await denied(getDocFromServer(video));
    await denied(write());
    await denied(updateDoc(attempt, { 'answers.0': 3 }));
    await asAdmin();
    await updateDoc(enrollment, { status: 'active', expiresAt: new Date(0) });
    await login();
    await denied(getDocFromServer(video));
    await asAdmin();
    await deleteDoc(video);
    await deleteDoc(enrollment);
    await deleteDoc(ref);
  });
  const storage = () => {
    const store = new Map();
    return {
      getItem: key => store.get(key) ?? null,
      setItem: (key, value) => store.set(key, value),
      removeItem: key => store.delete(key)
    };
  };
  Object.defineProperty(globalThis, 'sessionStorage', { value: storage(), configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: storage(), configurable: true });
  saveSession(admin);
  assert.equal((await restoreSession(auth, db)).page, 'admin_dashboard');
  saveSession({ ...admin, uid: trainerId });
  assert.equal(await restoreSession(auth, db), null);
  saveSession(admin);
  await endSession(auth);
  assert.equal(auth.currentUser, null);
  assert.equal(await restoreSession(auth, db), null);
  saveSession(admin);
  assert.equal(await restoreSession(auth, db), null);

  await t.test('recruiters can access only their own active company and its applications', async () => {
    await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
    const owner = auth.currentUser.uid;
    const form = {
      name: 'Demo Partner', email: randomUUID() + '@example.test', password: randomUUID(),
      location: 'Pune', logoUrl: 'data:image/jpeg;base64,YWJj'
    };
    await assert.rejects(savePartner(auth, db, { ...form, name: ' ' }), { code: 'company/validation' });
    await assert.rejects(savePartner(auth, db, { ...form, password: 'short' }), { code: 'company/validation' });
    const companyId = await savePartner(auth, db, {
      ...form, name: ' Demo Partner ', email: ' ' + form.email.toUpperCase() + ' '
    });
    assert.equal(auth.currentUser.uid, owner);
    const ref = doc(db, 'bharatam_partner_companies', companyId);
    const company = (await getDocFromServer(ref)).data();
    assert.ok(company.authUid);
    assert.equal(company.name, form.name);
    assert.equal(company.email, form.email);
    assert.equal(company.location, form.location);
    assert.equal(company.logoUrl, form.logoUrl);
    assert.equal(company.status, 'Active');
    assert.equal(company.password, undefined);
    const profile = doc(db, 'bharatam_users', company.authUid);
    const linked = (await getDocFromServer(profile)).data();
    assert.equal(linked.companyId, companyId);
    assert.equal(linked.fullName, form.name);
    assert.equal(linked.password, undefined);
    await updateDoc(ref, { targetCourse: 'Design', status: 'Inactive' });
    await savePartner(auth, db, { ...form, name: 'Updated partner', password: '', status: 'Active' }, company);
    assert.equal((await getDocFromServer(profile)).data().fullName, 'Updated partner');
    await assert.rejects(savePartner(auth, db, form, { ...company, authUid: owner }), { code: 'company/validation' });
    const updated = (await getDocFromServer(ref)).data();
    assert.equal(updated.targetCourse, 'Design');
    assert.equal(updated.status, 'Inactive');
    await updateDoc(ref, { status: 'Active' });
    await assert.rejects(savePartner(auth, db, form), { code: 'auth/email-already-in-use' });
    const apps = collection(db, 'bharatam_job_applications');
    const other = doc(apps, randomUUID());
    await setDoc(other, { companyId: 'other' });
    await signOut(auth);
    const login = () => signInWithEmailAndPassword(auth, form.email, form.password);
    const denied = { code: 'permission-denied' };
    await login();
    const recruiter = await emailProfile(auth, db);
    assert.equal(recruiter.name, 'Updated partner');
    assert.equal(recruiter.companyId, companyId);
    saveSession(recruiter);
    assert.equal((await restoreSession(auth, db)).page, 'company_portal');
    await assert.rejects(adminProfile(auth, db), /Administrator profile required/);
    await assert.rejects(updateDoc(profile, { role: 'superadmin' }), denied);
    await assert.rejects(updateDoc(profile, { companyId: 'other' }), denied);
    await assert.rejects(updateDoc(ref, { status: 'Active' }), denied);
    await assert.rejects(getDocsFromServer(collection(db, 'bharatam_partner_companies')), denied);
    await assert.rejects(getDocsFromServer(apps), denied);
    await assert.rejects(getDocFromServer(other), denied);
    const application = doc(apps, randomUUID());
    await setDoc(application, { id: application.id, companyId, status: 'Pending' });
    await updateDoc(application, { status: 'Shortlisted', currentStage: 'Profile Shortlisted' });
    const results = await getDocsFromServer(query(apps, where('companyId', '==', companyId)));
    assert.equal(results.size, 1);
    assert.equal(results.docs[0].data().status, 'Shortlisted');
    await assert.rejects(updateDoc(application, { companyId: 'other' }), denied);
    await assert.rejects(updateDoc(application, { studentName: 'Edited' }), denied);
    await assert.rejects(updateDoc(application, { status: 'Verified' }), denied);
    await assert.rejects(deleteDoc(application), denied);
    await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
    await updateDoc(profile, { isBlocked: true });
    await login();
    assert.equal(await restoreSession(auth, db), null);
    await assert.rejects(getDocFromServer(application), denied);
    await assert.rejects(updateDoc(profile, { isBlocked: false }), denied);
    await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
    await updateDoc(profile, { isBlocked: false });
    await updateDoc(ref, { status: 'Inactive' });
    await login();
    assert.equal(await restoreSession(auth, db), null);
    await assert.rejects(getDocFromServer(application), denied);
    await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
    await deleteDoc(ref);
    await login();
    await assert.rejects(emailProfile(auth, db));
    await endSession(auth);
  });

  await t.test('phone registration, repeat signup, login and blocked account', async () => {
    const origin = 'http://127.0.0.1:19099';
    assert.throws(() => indianPhone('9999999999'), { code: 'trainer/app-only' });
    const number = indianPhone('9000000051');
    async function requestCode() {
      const response = await fetch(origin + '/identitytoolkit.googleapis.com/v1/accounts:sendVerificationCode?key=demo-only', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber: number, recaptchaToken: 'local-test' })
      });
      assert.equal(response.ok, true);
      const { sessionInfo } = await response.json();
      const codes = await fetch(origin + '/emulator/v1/projects/demo-bharatam/verificationCodes');
      const { code } = (await codes.json()).verificationCodes.find(c => c.sessionInfo === sessionInfo);
      const confirmation = {
        confirm: value => signInWithCredential(auth, PhoneAuthCredential.fromJSON({
          verificationId: sessionInfo, verificationCode: value
        }))
      };
      return [confirmation, code];
    }
    const [first, correct] = await requestCode();
    const wrong = correct === '123456' ? '654321' : '123456';
    await assert.rejects(finishTrainerLogin(auth, db, first, wrong, 'Test Trainer'), { code: 'auth/invalid-verification-code' });
    assert.equal(auth.currentUser, null);
    await assert.rejects(finishTrainerLogin(auth, db, ...await requestCode()), { code: 'trainer/missing' });
    assert.equal(auth.currentUser, null);
    const created = await finishTrainerLogin(auth, db, ...await requestCode(), 'Test Trainer');
    assert.equal(created.uid, auth.currentUser.uid);
    assert.equal(created.role, 'trainer');
    assert.equal(created.phoneNumber, '9000000051');
    const trainerProfile = doc(db, 'bharatam_users', created.uid);
    await assert.rejects(updateDoc(trainerProfile, { phoneNumber: '9000000052' }), { code: 'permission-denied' });
    await updateDoc(trainerProfile, { preferredLanguage: 'en' });
    saveSession(created);
    assert.equal((await restoreSession(auth, db)).page, 'staff_portal');
    const lesson = doc(db, 'bharatam_courses', randomUUID());
    await setDoc(lesson, { ...draft, trainerId: created.uid });
    await endSession(auth);
    const repeat = await finishTrainerLogin(auth, db, ...await requestCode(), 'Different Name');
    assert.equal(repeat.fullName, 'Test Trainer');
    await endSession(auth);
    const returning = await finishTrainerLogin(auth, db, ...await requestCode());
    assert.equal(returning.uid, created.uid);
    assert.equal((await getDocFromServer(lesson)).data().trainerId, returning.uid);
    saveSession(returning);
    const blocked = await fetch('http://127.0.0.1:18080/v1/projects/demo-bharatam/databases/(default)/documents/bharatam_users/' + created.uid + '?updateMask.fieldPaths=isBlocked', {
      method: 'PATCH',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { isBlocked: { booleanValue: true } } })
    });
    assert.equal(blocked.ok, true);
    assert.equal(await restoreSession(auth, db), null);
    await endSession(auth);
    await assert.rejects(finishTrainerLogin(auth, db, ...await requestCode()), { code: 'trainer/access' });
    assert.equal(auth.currentUser, null);
  });
});
