import test from 'node:test';
import process from 'node:process';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import express from 'express';
import { paymentRoutes } from './payments.js';
import { trainerOverview, trainerTransaction } from '../src/utils/trainerOverview.js';
import { accessState } from '../src/utils/courseAccess.js';

test('signed capture grants enrollment and credits one sale exactly once', async t => {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18080');
  assert.equal(process.env.GCLOUD_PROJECT, 'demo-bharatam');
  const app = initializeApp({ projectId: 'demo-bharatam' }, 'payment-test');
  const db = getFirestore(app);
  const uid = randomUUID();
  const courseId = randomUUID();
  const course = { trainerId: randomUUID(), approvalStatus: 'approved', courseName: 'Test', oneTimePrice: 150, commission: 10 };
  const ref = db.collection('bharatam_courses').doc(courseId);
  await ref.set(course);
  await db.collection('bharatam_users').doc(uid).set({ isBlocked: false });
  const config = { key: 'test', secret: randomUUID(), webhook: randomUUID() };
  const router = express();
  router.use(paymentRoutes({
    db, config, verify: async () => ({ uid }),
    send: async (_, options) => {
      const order = JSON.parse(options.body);
      assert.equal(order.amount, 15000);
      return Response.json({ ...order, id: 'order_demo' });
    }
  }));
  const server = router.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    const orderRef = db.doc('checkout_orders/order_demo');
    const id = (await orderRef.get()).data()?.enrollmentId;
    if (id) await Promise.all([db.doc('checkout_sessions/' + id).delete(), db.doc('enrollments/' + id).delete()]);
    await Promise.all([ref.delete(), orderRef.delete(), db.doc('purchases/pay_demo').delete(), db.doc('bharatam_users/' + uid).delete()]);
    await deleteApp(app);
  });
  const post = async (path, body, headers) => (await fetch('http://127.0.0.1:' + server.address().port + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body
  })).status;
  const order = JSON.stringify({ courseId, amount: 1, userId: 'wrong' });
  assert.equal(await post('/orders', order), 401);
  const auth = { Authorization: 'Bearer local' };
  assert.equal(await post('/orders', order, auth), 200);
  const capture = (amount, secret = config.webhook) => {
    const entity = { order_id: 'order_demo', id: 'pay_demo', amount, currency: 'INR', captured: true, status: 'captured' };
    const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity } } });
    return post('/webhook', body, { 'x-razorpay-signature': createHmac('sha256', secret).update(body).digest('hex') });
  };
  const rows = name => db.collection(name).where('userId', '==', uid).get();
  assert.equal(await capture(15000, 'wrong'), 401);
  assert.equal(await capture(1), 409);
  assert.equal((await rows('enrollments')).size, 0);
  assert.deepEqual(await Promise.all([capture(15000), capture(15000)]), [204, 204]);
  assert.equal(await post('/orders', order, auth), 409);
  const sales = await rows('purchases');
  const entries = await rows('enrollments');
  assert.equal(sales.size, 1);
  assert.equal(entries.size, 1);
  assert.equal(accessState(entries.docs[0].data(), course), 'Active');
  assert.equal((await ref.get()).data().enrollmentCount, 1);
  const tx = trainerTransaction(sales.docs[0].data(), 'purchases', 'pay_demo');
  assert.equal(tx.amount, 150);
  assert.equal(trainerOverview([tx], [], 20).totalEarnings, 135);
});
