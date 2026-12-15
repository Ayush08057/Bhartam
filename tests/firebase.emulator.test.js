import assert from 'node:assert/strict';
import test from 'node:test';
import process from 'node:process';
import { randomUUID } from 'node:crypto';
import { adminProfile, restoreSession, saveSession, endSession } from '../src/utils/portalSession.js';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signOut } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDocFromServer, getFirestore, setDoc, terminate } from 'firebase/firestore';

test('local accounts, course ownership, admin read and logout', { timeout: 30000 }, async t => {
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

  async function account(role) {
    const email = role + '-' + randomUUID() + '@example.test';
    const { user } = await createUserWithEmailAndPassword(auth, email, randomUUID());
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
  const uid = await account('superadmin');
  assert.deepEqual((await getDocFromServer(course)).data(), draft);
  const admin = await adminProfile(auth, db);
  assert.equal(admin.uid, uid);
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
});
