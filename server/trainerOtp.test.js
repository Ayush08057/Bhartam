import test from 'node:test';
import assert from 'node:assert/strict';
import process from 'node:process';
import { once } from 'node:events';
import express from 'express';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp as clientApp, deleteApp as deleteClient } from 'firebase/app';
import { connectAuthEmulator, getAuth as clientAuth, signInWithCustomToken, signOut } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore as clientStore, terminate } from 'firebase/firestore';
import { configureTrainerOtp, otpCredential, sendMobiComm, trainerOtpConfig, trainerOtpRoutes, trainerTokenIssuer } from './trainerOtp.js';
import { finishTrainerLogin } from '../src/utils/trainerAuth.js';

test('OTP rejects unrelated private files and respects explicit and production credentials', () => {
  const project = 'demo-bharatam';
  for (const key of [{ type: 'service_account', project_id: 'other' }, { type: 'authorized_user', project_id: project }]) {
    assert.throws(() => otpCredential({}, project, () => JSON.stringify(key)), /does not match/);
  }
  for (const env of [{ NODE_ENV: 'production' }, { GOOGLE_APPLICATION_CREDENTIALS: 'configured' }]) {
    otpCredential(env, project, () => assert.fail('Unexpected local credential read'));
  }
});

const phone = '+919000000067';
const origin = 'http://localhost:5174';
async function serve(t, options) {
  const app = express();
  if (options) app.use('/api/trainer-otp', trainerOtpRoutes(options));
  else configureTrainerOtp(app, {});
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  return async (path, body, source = origin) => {
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/trainer-otp/' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: source }, body: JSON.stringify(body)
    });
    assert.equal(res.headers.get('cache-control'), 'no-store');
    return { status: res.status, ...await res.json() };
  };
}

test('MobiComm uses a fixed HTTPS form, rejects ambiguous replies and never follows redirects', async () => {
  const config = { username: 'demo', sender: 'TEST', key: 'invalid-fixture-key' };
  const transport = result => async (url, init) => {
    assert.equal(url, 'https://mobicomm.dove-sms.com/submitsms.jsp');
    assert.equal(init.method, 'POST');
    assert.equal(init.redirect, 'error');
    assert.equal(init.body.get('key'), config.key);
    assert.equal(init.body.get('mobile'), phone);
    assert.match(init.body.toString(), /mobile=%2B91/);
    assert.equal(init.body.get('message'), 'Your Verification Code for login is 123456. - Expertskill Technology.');
    assert.equal(init.body.get('accusage'), '1');
    assert.equal(init.body.get('user'), config.username);
    assert.equal(init.body.get('senderid'), config.sender);
    return new Response(result);
  };
  await sendMobiComm(config, phone, '123456', transport('SUBMIT_SUCCESS | demo'));
  await sendMobiComm(config, phone, '123456', transport('{"status":"success"}'));
  for (const result of ['unsuccessful', 'not sent', 'Error: invalid key', '<html>success</html>',
    '{"status":"failed","message":"success"}', '{"status":"success","error":"invalid sender"}']) {
    await assert.rejects(sendMobiComm(config, phone, '123456', transport(result)), /delivery failed/);
  }
});

test('configuration diagnostics distinguish missing SMS settings from Firebase Admin failures', async t => {
  const env = {
    MOBICOMM_USERNAME: 'demo', MOBICOMM_SENDER_ID: 'TEST', VITE_FIREBASE_PROJECT_ID: 'demo-bharatam'
  };
  assert.match(trainerOtpConfig(env).error, /MOBICOMM_AUTH_KEY/);
  env.MOBICOMM_AUTH_KEY = 'fixture';
  assert.equal(trainerOtpConfig(env).projectId, 'demo-bharatam');
  assert.match(trainerOtpConfig({ ...env, FIREBASE_PROJECT_ID: 'other' }).error, /projects differ/);
  assert.match(trainerOtpConfig({ ...env, NODE_ENV: 'production' }).error, /MOBICOMM_WEB_ORIGIN/);
  let sent = false;
  const post = await serve(t, {
    checkIdentity: async () => { throw Error('private details'); },
    deliver: async () => { sent = true; }, issue: async () => assert.fail('Unexpected login')
  });
  assert.deepEqual(await post('request', { phone, purpose: 'login' }), { status: 503, code: 'trainer/otp-identity' });
  assert.equal((await post('request', { phone, purpose: 'login' })).status, 503);
  assert.equal(sent, false);
});

test('misconfiguration, rejected origin, invalid number and gateway failure do not produce a challenge', async t => {
  const body = { phone, purpose: 'login' };
  const off = await serve(t);
  assert.equal((await off('request', body)).code, 'trainer/otp-config');
  let calls = 0;
  const post = await serve(t, {
    issue: async () => assert.fail('should not issue'),
    deliver: async () => { calls++; throw Error('private gateway details'); }
  });
  assert.equal((await post('request', body, 'https://unrelated.example')).status, 403);
  assert.equal((await post('request', { ...body, phone: 'invalid' })).status, 400);
  assert.deepEqual(await post('request', body), { status: 502, code: 'trainer/otp-delivery' });
  assert.equal((await post('request', body)).status, 429);
  assert.equal(calls, 1);
});

test('same-tab signup recovers a pending login SMS without a second send or extra guesses', async t => {
  let sent = 0, code, time = 1000;
  const post = await serve(t, {
    now: () => time,
    deliver: async (_, value) => { sent++; code = value; },
    issue: async (number, purpose) => {
      assert.equal(number, phone);
      assert.equal(purpose, 'signup');
      return 'verified';
    }
  });
  const { challengeId } = await post('request', { phone, purpose: 'login' });
  time += 55000;
  const body = { phone, purpose: 'signup', resumeId: challengeId };
  assert.equal((await post('request', { ...body, resumeId: 'wrong' })).status, 429);
  assert.equal((await post('request', { ...body, resend: true })).status, 429);
  assert.deepEqual(await post('request', body), { status: 200, challengeId, resumed: true, resendSeconds: 65 });
  assert.equal(sent, 1);
  assert.equal((await post('verify', { challengeId, code })).token, 'verified');
  assert.equal((await post('request', body)).status, 429);
  time += 120000;
  const second = await post('request', body);
  for (let i = 1; i <= 5; i++) {
    await post('request', { ...body, resumeId: second.challengeId });
    const result = await post('verify', { challengeId: second.challengeId, code: '000000' });
    assert.equal(result.status, i === 5 ? 429 : 400);
  }
  assert.equal(sent, 2);
});

test('resend, expiry, bounded attempts, single-use codes and per-number limits', async t => {
  let time = 1, lastCode, count = 0;
  const post = await serve(t, {
    now: () => time, deliver: async (_, code) => { lastCode = code; },
    issue: async (verified, purpose) => {
      assert.equal(verified, phone);
      assert.equal(purpose, 'login');
      count++;
      return 'mock token';
    }
  });
  const request = () => post('request', { phone, purpose: 'login' });
  const verify = (challengeId, code) => post('verify', { challengeId, code, phone: '+919000000068', purpose: 'signup' });
  const first = await request();
  assert.deepEqual(Object.keys(first).sort(), ['challengeId', 'resendSeconds', 'status']);
  assert.equal(first.resendSeconds, 120);
  assert.match(lastCode, /^[1-9]\d{5}$/);
  assert.equal((await request()).status, 429);
  assert.equal((await post('request', { phone, purpose: 'signup' })).retryAfter, 120);
  time += 119999;
  assert.equal((await request()).retryAfter, 1);
  time++;
  const second = await request();
  assert.equal((await verify(first.challengeId, lastCode)).code, 'auth/code-expired');
  for (let i = 0; i < 4; i++) {
    assert.equal((await verify(second.challengeId, '000000')).code, 'auth/invalid-verification-code');
  }
  assert.equal((await verify(second.challengeId, '000000')).status, 429);
  assert.equal((await verify(second.challengeId, lastCode)).code, 'auth/code-expired');
  time += 120000;
  const third = await request();
  time += 300000;
  assert.equal((await verify(third.challengeId, lastCode)).code, 'auth/code-expired');
  assert.equal((await request()).status, 429);
  assert.equal((await request()).retryAfter, 360);
  time += 360000;
  const final = await request();
  const use = () => verify(final.challengeId, lastCode);
  const results = await Promise.all([use(), use()]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 400]);
  assert.equal(count, 1);
});

test('verified phone sign-up and return preserve Firebase UID and reject blocked, privileged and unlinked profiles', async t => {
  assert.equal(process.env.GCLOUD_PROJECT, 'demo-bharatam');
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:19099');
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18080');
  const options = { projectId: 'demo-bharatam' };
  const admin = initializeApp(options, 'otp-server');
  const app = clientApp({ ...options, apiKey: 'demo-only' }, 'otp-browser');
  const auth = clientAuth(app), db = clientStore(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:19099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 18080);
  t.after(async () => { await terminate(db); await deleteClient(app); await deleteApp(admin); });
  const store = getFirestore(admin);
  const identity = getAuth(admin);
  const issue = trainerTokenIssuer(identity, store);
  let currentCode, time = 1;
  const post = await serve(t, { now: () => time, issue, deliver: async (_, code) => { currentCode = code; } });
  const challenge = async purpose => {
    time += 1000000;
    const { challengeId } = await post('request', { phone, purpose });
    return { confirm: async code => {
      const result = await post('verify', { challengeId, code });
      if (result.code) throw Object.assign(Error(result.code), { code: result.code });
      return signInWithCustomToken(auth, result.token);
    } };
  };
  const login = async name => finishTrainerLogin(auth, db, await challenge(name ? 'signup' : 'login'), currentCode, name);
  await assert.rejects(login(), { code: 'trainer/missing' });
  const mobile = await identity.createUser({ phoneNumber: '+919000000069' });
  const student = store.doc('bharatam_users/' + mobile.uid);
  for (const role of ['student', 'learner']) {
    await student.set({ role, phoneNumber: '9000000069' });
    for (const purpose of ['login', 'signup']) {
      await assert.rejects(issue(mobile.phoneNumber, purpose), { publicCode: 'trainer/app-only' });
    }
    assert.equal((await student.get()).data().role, role);
  }
  await student.delete();
  const directory = store.doc('learners/' + mobile.uid);
  await directory.set({ uid: mobile.uid });
  await assert.rejects(issue(mobile.phoneNumber, 'signup'), { publicCode: 'trainer/app-only' });
  assert.equal((await student.get()).exists, false);
  await directory.delete();
  await identity.deleteUser(mobile.uid);
  const contact = store.doc('bharatam_users/legacy-admin-contact');
  const original = { role: 'admin', name: 'Separate contact', phoneNumber: phone.slice(3) };
  await contact.set(original);
  const duplicate = store.doc('bharatam_users/another-trainer');
  await duplicate.set({ role: 'trainer', phoneNumber: phone });
  await assert.rejects(login('Example Trainer'), { code: 'trainer/link-required' });
  await duplicate.delete();
  const first = await login('Example Trainer');
  assert.notEqual(first.uid, contact.id);
  assert.deepEqual((await contact.get()).data(), original);
  await contact.delete();
  assert.equal(first.role, 'trainer');
  assert.equal(auth.currentUser.phoneNumber, phone);
  await signOut(auth);
  const profile = store.doc('bharatam_users/' + first.uid);
  assert.equal((await login()).uid, first.uid);
  await signOut(auth);
  assert.equal((await login('Changed Name')).fullName, 'Example Trainer');
  await signOut(auth);
  await profile.update({ isBlocked: true });
  await assert.rejects(login(), { code: 'trainer/access' });
  await profile.update({ role: 'superadmin', isBlocked: false });
  await assert.rejects(login('Admin'), { code: 'trainer/access' });
  assert.equal(auth.currentUser, null);
  const old = store.doc('bharatam_users/unlinked-legacy');
  await old.set({ role: 'trainer', phoneNumber: '9000000068' });
  await assert.rejects(issue('+919000000068', 'signup'), { publicCode: 'trainer/link-required' });
  await assert.rejects(identity.getUserByPhoneNumber('+919000000068'), { code: 'auth/user-not-found' });
  await old.delete();
  await profile.delete();
  await identity.deleteUser(first.uid);
});
