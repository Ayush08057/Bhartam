import { dbNodes } from '../src/utils/firestoreSchema.js';
import express from 'express';
import { Buffer } from 'node:buffer';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const check = (condition, status = 400) => {
  if (!condition) throw Object.assign(new Error('Payment check failed'), { status });
};
const published = c => c && c.isApproved !== false &&
  (c.approvalStatus ? c.approvalStatus === 'approved' : c.status === 'Approved');
const price = c => Math.round(Number(c.oneTimePrice ?? c.price) * 100);

export function paymentRoutes({ db, verify, config, send = fetch }) {
  const routes = express.Router();
  const { key, secret, webhook } = config;
  routes.post('/orders', express.json({ limit: '4kb' }), async (req, res, next) => {
    try {
      const token = req.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
      check(token, 401);
      const { uid } = await verify(token).catch(() => check(false, 401));
      const courseId = req.body?.courseId;
      check(typeof courseId === 'string' && /^[\w-]{1,128}$/.test(courseId));
      const courseRef = db.collection(dbNodes.courses).doc(courseId);
      const enrollmentId = createHash('sha256').update(JSON.stringify([uid, courseId])).digest('hex');
      const lock = db.collection(dbNodes.checkoutSessions).doc(enrollmentId);
      const [user, course, existing, settings, session] = await Promise.all([
        db.collection(dbNodes.users).doc(uid).get(), courseRef.get(),
        db.collection(dbNodes.enrollments).where('userId', '==', uid).where('courseId', '==', courseId).limit(1).get(),
        db.collection(dbNodes.settings).doc('global').get(), lock.get()
      ]);
      const c = course.data();
      check(user.exists && !user.get('isBlocked') && published(c) && c.trainerId && c.trainerId !== uid, 403);
      check(existing.empty, 409);
      const amount = price(c);
      check(Number.isSafeInteger(amount) && amount > 0);
      const commission = c.commission ?? settings.data()?.commissionRate ?? 20;
      check(Number.isFinite(commission) && commission >= 0 && commission <= 100);
      let order = session.data();
      if (!order) {
        const result = await send('https://api.razorpay.com/v1/orders', {
          method: 'POST', signal: AbortSignal.timeout(12000),
          headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(key + ':' + secret).toString('base64') },
          body: JSON.stringify({ amount, currency: 'INR', receipt: enrollmentId.slice(0, 40) })
        });
        check(result.ok, 502);
        const data = await result.json();
        check(/^order_[a-zA-Z0-9]+$/.test(data.id) && data.amount === amount && data.currency === 'INR', 502);
        order = { orderId: data.id, userId: uid, courseId, trainerId: c.trainerId, commission,
          courseTitle: c.courseName || c.title || '', amount, currency: 'INR', enrollmentId, status: 'created' };
        const batch = db.batch();
        batch.create(lock, order);
        batch.create(db.collection(dbNodes.checkoutOrders).doc(data.id), order);
        await batch.commit();
      }
      check(order.status === 'created' && order.amount === amount && order.trainerId === c.trainerId, 409);
      res.json({ key, order_id: order.orderId, amount, currency: 'INR' });
    } catch (error) { next(error); }
  });

  routes.post('/webhook', express.raw({ type: 'application/json', limit: '256kb' }), async (req, res, next) => {
    try {
      const signature = req.get('x-razorpay-signature') || '';
      check(Buffer.isBuffer(req.body) && /^[a-f0-9]{64}$/i.test(signature), 401);
      const expected = createHmac('sha256', webhook).update(req.body).digest();
      check(timingSafeEqual(expected, Buffer.from(signature, 'hex')), 401);
      const event = JSON.parse(req.body.toString());
      if (event.event !== 'payment.captured') return res.sendStatus(204);
      const payment = event.payload?.payment?.entity;
      check(payment?.status === 'captured' && payment.captured === true && !payment.amount_refunded &&
        /^pay_[a-zA-Z0-9]+$/.test(payment.id) && /^order_[a-zA-Z0-9]+$/.test(payment.order_id));
      const ref = db.collection(dbNodes.checkoutOrders).doc(payment.order_id);
      await db.runTransaction(async tx => {
        const order = (await tx.get(ref)).data();
        check(order && order.amount === payment.amount && order.currency === payment.currency, 409);
        if (order.status === 'paid' && order.paymentId === payment.id) return;
        check(order.status === 'created', 409);
        const courseRef = db.collection(dbNodes.courses).doc(order.courseId);
        const course = (await tx.get(courseRef)).data();
        check(published(course) && course.trainerId === order.trainerId, 409);
        const timestamp = FieldValue.serverTimestamp();
        const paid = { paymentId: payment.id, status: 'paid', paidAt: timestamp };
        const record = { ...order, ...paid, amount: order.amount / 100, createdAt: timestamp, paymentMethod: 'Razorpay' };
        tx.update(ref, paid);
        tx.update(db.collection(dbNodes.checkoutSessions).doc(order.enrollmentId), paid);
        tx.create(db.collection(dbNodes.purchases).doc(payment.id), record);
        tx.create(db.collection(dbNodes.enrollments).doc(order.enrollmentId), {
          ...record, status: 'active', enrolledAt: timestamp
        });
        const count = course.enrollmentCount ?? course.studentsEnrolled ?? 0;
        tx.update(courseRef, { enrollmentCount: (Array.isArray(count) ? count.length : Number(count) || 0) + 1 });
      });
      res.sendStatus(204);
    } catch (error) { next(error); }
  });
  routes.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = [400, 401, 403, 409, 413, 502].includes(err.status) ? err.status : 500;
    console.warn('Payment request failed', req.path, status);
    res.sendStatus(status);
  });
  return routes;
}

export function configurePayments(app, env) {
  const config = { key: env.RAZORPAY_KEY_ID, secret: env.RAZORPAY_KEY_SECRET, webhook: env.RAZORPAY_WEBHOOK_SECRET };
  if (env.PAYMENTS_ENABLED !== 'true') return;
  if (!config.key || !config.secret || !config.webhook || !env.FIREBASE_PROJECT_ID) throw Error('Missing payment configuration');
  const firebase = initializeApp({ projectId: env.FIREBASE_PROJECT_ID }, 'payments');
  app.use('/api/payments', paymentRoutes({
    db: getFirestore(firebase), verify: token => getAuth(firebase).verifyIdToken(token, true), config
  }));
}
