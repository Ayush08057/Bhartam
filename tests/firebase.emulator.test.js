import assert from 'node:assert/strict';
import test from 'node:test';
import process from 'node:process';
import { randomUUID } from 'node:crypto';
import { serverTimestamp } from 'firebase/firestore';
import { checkDashboardAccess } from './dashboardAccess.js';
import { changeTicket, supportTicket, filterTickets } from '../src/utils/supportTickets.js';
import { notificationFeed } from '../src/utils/notifications.js';
import { needsReview, saveReview } from '../src/utils/courseReview.js';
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
  const adminEmail = auth.currentUser.email;
  assert.deepEqual((await getDocFromServer(course)).data(), draft);
  const admin = await adminProfile(auth, db);
  assert.equal(admin.uid, uid);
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
    await saveReview(ref, await view('Draft'), 'pending');
    assert.equal(needsReview(await view('Pending Review')), true);
    await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
    await saveReview(ref, await view('Pending Review'), 'rejected');
    assert.equal(needsReview(await view('Rejected')), false);
    assert.equal((await getDocFromServer(video)).data().status, 'rejected');
    await signInWithEmailAndPassword(auth, trainerEmail, trainerPassword);
    await saveReview(ref, await view('Rejected'), 'pending');
    await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
    await assert.rejects(saveReview(ref, await read(), 'approved'), /materials changed/i);
    assert.equal((await read()).approvalStatus, 'pending');
    await saveReview(ref, await view('Pending Review'), 'approved', 15);
    assert.equal((await read()).commission, 15);
    assert.equal((await getDocFromServer(video)).data().status, 'active');
    await deleteDoc(video);
    await deleteDoc(ref);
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
    const form = { name: 'Demo Partner', email: randomUUID() + '@example.test', password: randomUUID() };
    const companyId = await savePartner(auth, db, form);
    assert.equal(auth.currentUser.uid, owner);
    const ref = doc(db, 'bharatam_partner_companies', companyId);
    const company = (await getDocFromServer(ref)).data();
    assert.ok(company.authUid);
    assert.equal(company.password, undefined);
    const profile = doc(db, 'bharatam_users', company.authUid);
    assert.equal((await getDocFromServer(profile)).data().password, undefined);
    await savePartner(auth, db, { ...form, name: 'Updated partner', password: '' }, company);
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
