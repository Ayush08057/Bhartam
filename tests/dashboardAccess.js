import assert from 'node:assert/strict';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import {
  collection, doc, getDocFromServer, getDocsFromServer, increment, or,
  query, serverTimestamp, setDoc, updateDoc, where
} from 'firebase/firestore';

// Called only from the isolated emulator suite, with a signed-in admin.
export async function checkDashboardAccess({ auth, db, course, trainerId, trainerEmail, trainerPassword, account }) {
  const ref = (name, id = 'sample') => doc(db, name, id);
  const list = (name, ...filters) => getDocsFromServer(query(collection(db, name), ...filters));
  const denied = operation => assert.rejects(operation, { code: 'permission-denied' });
  const history = ['purchases', 'payments', 'orders', 'enrollments', 'payouts'];
  const adminOnly = ['learners', 'bharatam_audit_logs', 'bharatam_webinars',
    'bharatam_career_guidance', 'bharatam_subscriptions', 'bharatam_tags'];
  const settings = ref('bharatam_settings', 'global');
  const wallet = ref('trainer_wallets', trainerId);
  const inbox = ref('notification_state', trainerId);
  const certificates = collection(inbox, 'certificates');
  const withdrawal = ref('bharatam_withdrawal_requests');
  const ticket = ref('bharatam_support_queries');
  const review = ref('bharatam_reviews');
  const faq = ref('bharatam_faqs');
  for (const name of adminOnly) await setDoc(ref(name), { title: name });
  for (const name of history) {
    await setDoc(ref(name), { trainerId, courseId: course.id, amount: 10 });
    await setDoc(ref(name, 'other'), { trainerId: 'other', userId: 'another', amount: 42 });
  }
  await setDoc(settings, { commissionRate: 20 });
  await setDoc(wallet, { withdrawn: 0 });
  await setDoc(withdrawal, { trainerId, amount: 10, status: 'pending', createdAt: serverTimestamp() });
  await setDoc(review, { trainerId, rating: 4 });
  await setDoc(ticket, { studentId: trainerId, answer: 'Test reply', status: 'answered' });
  await setDoc(faq, { clicks: 0 });
  await setDoc(ref('bharatam_courses', 'published'), { approvalStatus: 'approved', trainerId: 'other' });
  await setDoc(ref('bharatam_courses', 'legacy'), { status: 'Approved', trainerId: 'other' });
  for (const name of [...adminOnly, ...history, 'trainer_wallets', 'bharatam_reviews',
    'bharatam_settings', 'bharatam_withdrawal_requests', 'bharatam_support_queries']) {
    await list(name);
  }
  await denied(list('unknown_records'));
  await signInWithEmailAndPassword(auth, trainerEmail, trainerPassword);
  const mine = where('trainerId', '==', trainerId);
  await setDoc(inbox, { seen: ['course-a'] });
  assert.deepEqual((await getDocFromServer(inbox)).data().seen, ['course-a']);
  assert.equal((await getDocsFromServer(certificates)).size, 0);
  await denied(setDoc(doc(certificates, 'fake'), { title: 'Invalid' }));
  await denied(setDoc(inbox, { seen: [], role: 'admin' }));
  for (const name of history) {
    assert.equal((await list(name, mine)).size, 1);
    await denied(list(name));
    await denied(getDocFromServer(ref(name, 'other')));
  }
  assert.equal((await list('enrollments', where('courseId', 'in', [course.id]))).size, 1);
  assert.equal((await list('bharatam_courses', mine)).size, 1);
  assert.equal((await list('bharatam_courses', or(where('approvalStatus', '==', 'approved'),
    where('status', '==', 'Approved')))).size, 2);
  for (const name of [...adminOnly, 'bharatam_users', 'trainer_wallets']) await denied(list(name));
  assert.equal((await getDocFromServer(settings)).data().commissionRate, 20);
  await denied(updateDoc(settings, { commissionRate: 0 }));
  await getDocFromServer(wallet);
  await denied(updateDoc(wallet, { withdrawn: 500 }));
  await denied(setDoc(ref('purchases', 'self'), { trainerId, amount: 500 }));
  await updateDoc(review, { reply: 'Thank you', repliedAt: serverTimestamp() });
  await denied(updateDoc(review, { rating: 5 }));
  await updateDoc(faq, { clicks: increment(1) });
  await denied(updateDoc(faq, { answer: 'changed' }));
  await list('bharatam_support_queries', where('studentId', '==', trainerId));
  await denied(list('bharatam_support_queries'));
  await updateDoc(ticket, { status: 'solved' });
  await denied(updateDoc(ticket, { answer: 'changed' }));
  await denied(setDoc(ref('bharatam_withdrawal_requests', 'direct'), { trainerId, amount: 10, status: 'pending', createdAt: serverTimestamp() }));
  assert.equal((await list('bharatam_withdrawal_requests', mine)).size, 1);
  await denied(updateDoc(withdrawal, { status: 'approved' }));
  await denied(updateDoc(course, { approvalStatus: 'approved', isApproved: true }));
  await updateDoc(course, { approvalStatus: 'pending', isApproved: false });
  for (const kind of ['videos', 'pdfs', 'pdf', 'images', 'achievements']) {
    const media = doc(course, kind, 'one');
    await setDoc(media, { status: 'pending', approvalStatus: 'pending', approvedAt: null });
    assert.equal((await getDocsFromServer(collection(course, kind))).size, 1);
    await denied(updateDoc(media, { approvalStatus: 'approved' }));
  }
  const item = doc(course, 'achievements', 'one');
  await denied(updateDoc(course, { trainerId: 'other' }));
  await denied(setDoc(ref('bharatam_withdrawal_requests', 'invalid'), {
    trainerId, amount: -10, status: 'pending', createdAt: serverTimestamp()
  }));
  await setDoc(ref('bharatam_support_queries', 'new'), {
    studentId: trainerId, question: 'Test question', status: 'pending', answer: ''
  });
  await account('trainer');
  await denied(getDocFromServer(inbox));
  await denied(getDocsFromServer(certificates));
  await denied(setDoc(inbox, { seen: [] }));
  for (const itemRef of [item, wallet, review, ticket, withdrawal, course, ref('purchases')]) {
    await denied(getDocFromServer(itemRef));
  }
  await account('company');
  for (const itemRef of [item, wallet, review, ticket, withdrawal, settings, ref('learners')]) {
    await denied(getDocFromServer(itemRef));
  }
  await signOut(auth);
  await denied(getDocFromServer(ticket));
  await denied(getDocFromServer(item));
}
