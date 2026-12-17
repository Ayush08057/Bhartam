import test from 'node:test';
import assert from 'node:assert/strict';
import process from 'node:process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import express from 'express';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { certificateRoutes } from './certificates.js';

test('private final, lesson checks, server grading, single issuance and verification', async t => {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18080');
  assert.equal(process.env.GCLOUD_PROJECT, 'demo-bharatam');
  const firebase = initializeApp({ projectId: 'demo-bharatam' }, 'certificate-tests');
  const db = getFirestore(firebase);
  const app = express();
  const learner = randomUUID(), admin = randomUUID(), course = randomUUID(), enrollmentId = randomUUID();
  app.use(certificateRoutes(db, async uid => ({ uid })));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { server.close(); await deleteApp(firebase); });
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = (action, data = {}, uid = learner) => fetch(base + '/' + course + '/' + action, {
    method: 'POST', headers: { Authorization: 'Bearer ' + uid, 'Content-Type': 'application/json' },
    body: JSON.stringify({ enrollmentId, ...data })
  });
  await db.doc('bharatam_users/' + admin).set({ role: 'superadmin' });
  await db.doc('bharatam_users/' + learner).set({ fullName: 'Example <Learner>' });
  const ref = db.doc('bharatam_courses/' + course);
  await ref.set({ title: 'Example', approvalStatus: 'approved' });
  await ref.collection('videos').doc('lesson').set({ approvalStatus: 'approved', url: 'https://example.test/lesson' });
  const assessment = { questions: [{ questionText: 'Two plus two?', options: ['4', '3', '2', '1'], correctOption: 'A' }] };
  assert.equal((await post('configure', { assessment })).status, 403);
  assert.equal((await post('configure', { assessment }, admin)).status, 200);
  assert.equal((await post('edit')).status, 403);
  assert.equal((await post('start')).status, 403);
  await db.doc('enrollments/' + enrollmentId).set({ courseId: course, userId: learner, status: 'active' });
  assert.equal((await post('start')).status, 409);
  await db.doc('learning_progress/' + learner + '/courses/' + course).set({ completed: ['videos/lesson'] });
  const { questions, version } = await (await post('start')).json();
  assert.deepEqual(Object.keys(questions[0]).sort(), ['options', 'text']);
  assert.equal((await post('submit', { version: 'old', answers: [0] })).status, 409);
  const failed = await (await post('submit', { version, answers: [1], passed: true })).json();
  assert.equal(failed.passed, false);
  assert.equal(failed.certificateId, null);
  const submit = async () => (await (await post('submit', { version, answers: [0] })).json()).certificateId;
  const [first, second] = await Promise.all([submit(), submit()]);
  assert.ok(first);
  assert.equal(first, second);
  const inbox = await db.collection('notification_state').doc(learner).collection('certificates').get();
  assert.equal(inbox.size, 1);
  assert.equal(inbox.docs[0].get('certificateId'), first);
  const url = base + '/verify/' + first;
  assert.match(await (await fetch(url)).text(), /Example &lt;Learner&gt;/);
  await db.doc('course_certificates/' + first).update({ revoked: true });
  assert.equal((await fetch(url)).status, 404);
  await ref.delete();
});
