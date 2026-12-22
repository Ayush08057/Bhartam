import test from 'node:test';
import assert from 'node:assert/strict';
import process from 'node:process';
import { once } from 'node:events';
import express from 'express';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp as client, deleteApp as remove } from 'firebase/app';
import { connectAuthEmulator, getAuth as login, signInWithCustomToken, signOut } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore as store, terminate, doc, setDoc, getDocFromServer, getDocsFromServer, collection, orderBy, query, serverTimestamp } from 'firebase/firestore';
import { trainerOtpRoutes } from './trainerOtp.js';
import { studentChatIdentity } from './studentChat.js';
import { protectChat } from './chatRules.js';
import { sendCareerMessage } from '../src/utils/careerMessages.js';
import { deleteDoc, updateDoc } from 'firebase/firestore';

test('reject rules drift and missing administrator identity', () => {
  const source = "rules_version = '2'; service cloud.firestore { match /databases/{database}/documents { match /{document=**} { allow read, write: if true; } } }";
  assert.throws(() => protectChat(source, undefined));
  assert.throws(() => protectChat(source.replace('true', 'false'), 'adminUid'));
  assert.throws(() => protectChat(protectChat(source, 'adminUid'), 'adminUid'));
});

test('isolated chat OTP, legacy ID linking, two clients and scoped permissions', async t => {
  const projectId = 'demo-bharatam';
  assert.equal(process.env.GCLOUD_PROJECT, projectId);
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:19099');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18080');
  const content = protectChat("rules_version = '2'; service cloud.firestore { match /databases/{database}/documents { match /{document=**} { allow read, write: if true; } } }", 'adminUid');
  assert.match(content, /careerStudent/);
  const rules = await fetch('http://127.0.0.1:18080/emulator/v1/projects/demo-bharatam:securityRules', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content }] } })
  });
  assert.equal(rules.ok, true, await rules.text());
  const app = initializeApp({ projectId });
  t.after(() => deleteApp(app));
  const db = getFirestore(app), auth = getAuth(app);
  const phone = '+919000000033', studentId = 'studentUid';
  await db.doc('careerGuidance/studentUid').set({ studentId });
  await db.doc('bharatam_users/studentUid').set({ role: 'student', phoneNumber: phone });
  await db.doc('bharatam_users/adminUid').set({ role: 'superadmin' });
  const identity = studentChatIdentity(auth, db, { studentUid: phone });
  let sms;
  const server = express().use(trainerOtpRoutes({ ...identity, studentChat: true,
    deliver: async (_, code) => { sms = code; } })).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const post = async (path, data) => (await fetch('http://127.0.0.1:' + server.address().port + '/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  })).json();
  assert.equal((await post('request', { phone, studentId: 'other' })).code, 'chat/approval-required');
  assert.equal(sms, undefined);
  const { challengeId } = await post('request', { phone, studentId });
  assert.ok(challengeId);
  assert.equal((await post('verify', { challengeId, code: '000000' })).code, 'auth/invalid-verification-code');
  await assert.rejects(auth.getUser(studentId), { code: 'auth/user-not-found' });
  const { token } = await post('verify', { challengeId, code: sms });
  assert.ok(token);
  assert.equal((await post('verify', { challengeId, code: sms })).code, 'auth/code-expired');
  assert.equal((await auth.getUserByPhoneNumber(phone)).uid, studentId);
  assert.ok(await identity.issue(phone, studentId));
  function device(name) {
    const instance = client({ projectId, apiKey: 'demo' }, name);
    const user = login(instance), data = store(instance);
    connectAuthEmulator(user, 'http://127.0.0.1:19099', { disableWarnings: true });
    connectFirestoreEmulator(data, '127.0.0.1', 18080);
    t.after(async () => { await terminate(data); await remove(instance); });
    return { user, data };
  }
  const mobile = device('mobile'), web = device('web');
  const path = 'careerGuidance/studentUid/messages';
  const ref = doc(mobile.data, path + '/question');
  const denied = { code: 'permission-denied' };
  await t.test('existing top-level and unrelated nested operations remain available', async () => {
    const roots = ['bharatam_courses', 'bharatam_users', 'bharatam_wallet_transactions',
      'bharatam_wallets', 'careerGuidance', 'commission_settings', 'earn_and_learn_settings',
      'learners', 'notification_state', 'purchases', 'sub_admin_activity_logs',
      'subscription_audit_logs', 'subscription_plans', 'subscription_settings', 'trainer_memberships'];
    const paths = roots.flatMap(root => [root, root + '/probe/history']);
    paths.push('careerGuidance/probe/resumeVersions', 'careerGuidance/probe/updates',
      'bharatam_users/probe/messages', 'careerGuidance/probe/history/one/attachments');
    await Promise.all(paths.map(async p => {
      const item = doc(mobile.data, p + '/probe');
      await setDoc(item, { n: 1 });
      await updateDoc(item, { n: 2 });
      assert.equal((await getDocFromServer(item)).data().n, 2);
      assert.ok((await getDocsFromServer(collection(mobile.data, p))).size);
      await deleteDoc(item);
    }));
  });
  await assert.rejects(getDocsFromServer(collection(mobile.data, path)), denied);
  await assert.rejects(setDoc(ref, { message: 'anonymous' }), denied);
  await assert.rejects(getDocFromServer(doc(mobile.data, ref.path + '/nested/data')), denied);
  await assert.rejects(getDocFromServer(ref), denied);
  await getDocFromServer(doc(mobile.data, 'careerGuidance/studentUid/resumeVersions/version'));
  await signInWithCustomToken(mobile.user, token);
  const question = { senderId: studentId, senderName: 'Test', senderRole: 'student', message: 'Help', createdAt: serverTimestamp() };
  await assert.rejects(setDoc(ref, { ...question, senderRole: 'admin' }), denied);
  await setDoc(ref, question);
  await assert.rejects(updateDoc(ref, { message: 'changed' }), denied);
  await assert.rejects(deleteDoc(ref), denied);
  await assert.rejects(getDocFromServer(doc(mobile.data, 'careerGuidance/other/messages/msg')), denied);
  await signInWithCustomToken(web.user, await auth.createCustomToken('adminUid'));
  assert.equal((await getDocFromServer(doc(web.data, ref.path))).data().message, 'Help');
  await sendCareerMessage(web.data, studentId, { uid: 'adminUid', role: 'superadmin' }, 'Reply');
  const rows = await getDocsFromServer(query(collection(mobile.data, path), orderBy('createdAt')));
  assert.deepEqual(rows.docs.map(d => d.data().message), ['Help', 'Reply']);
  await signOut(mobile.user);
  await assert.rejects(getDocFromServer(ref), denied);
});
