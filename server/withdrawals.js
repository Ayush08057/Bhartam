import { dbNodes, saleSources } from '../src/utils/firestoreSchema.js';
import express from 'express';
import { createHash } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { trainerHistory, trainerTransaction, trainerOverview } from '../src/utils/trainerOverview.js';

const requests = dbNodes.withdrawals;
function check(condition, message, status = 409) {
  if (!condition) throw Object.assign(new Error(message), { status });
}

async function balance(db, tx, uid) {
  const read = async name => (await tx.get(db.collection(name).where('trainerId', '==', uid))).docs;
  const history = async name => (await read(name)).map(d => trainerTransaction(d.data(), name, d.id));
  let sales = [];
  for (const source of saleSources) {
    sales = await history(source);
    if (sales.length) break;
  }
  const [payouts, withdrawals, courses, settings] = await Promise.all([
    history(dbNodes.payouts), history(requests), read(dbNodes.courses), tx.get(db.collection(dbNodes.settings).doc('global'))
  ]);
  const rate = settings.data()?.commissionRate;
  return trainerOverview(trainerHistory(sales, payouts, withdrawals),
    courses.map(d => ({ id: d.id, commission: d.data().commission })), typeof rate === 'number' ? rate : 20);
}

export function withdrawalRoutes(db, verify) {
  const router = express.Router();
  router.use(express.json({ limit: '8kb' }));
  router.post('/:action', async (req, res, next) => {
    try {
      const token = req.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
      const identity = token && await verify(token).catch(() => null);
      check(identity?.uid, 'Sign in again.', 401);
      const { uid } = identity;
      const { action } = req.params;
      const { id, amount, channel, proofUrl = '' } = req.body || {};
      const creating = action === 'request';
      check(['request', 'approve', 'reject'].includes(action) && typeof id === 'string' &&
        /^[\w-]{1,128}$/.test(id), 'Invalid withdrawal request.', 400);
      const ref = db.collection(requests).doc(id);
      await db.runTransaction(async tx => {
        const [actor, current] = await tx.getAll(db.collection(dbNodes.users).doc(uid), ref);
        const user = actor.data();
        const row = current.data();
        const admin = user?.isSuperAdmin === true || ['superadmin', 'super_admin'].includes(user?.role);
        check(user && !user.isBlocked && (creating ? ['trainer', 'staff'].includes(user.role) : admin), 'Access denied.', 403);
        if (creating && row?.trainerId === uid && row.amount === amount && row.method === channel) return;
        const utrId = String(req.body.utrId || '').trim().toUpperCase();
        if (!creating && row?.status === 'approved' && action === 'approve' && row.utrId === utrId && row.paidAmount === amount) return;
        check(creating ? !current.exists : row?.status === 'pending', 'Request already processed or unavailable.');
        const timestamp = FieldValue.serverTimestamp();
        const name = user.fullName || user.displayName || user.name || '';
        if (action === 'reject') {
          tx.update(ref, { status: 'rejected', rejectedAt: timestamp, rejectedBy: name, rejectedByUid: uid });
          return;
        }
        check(Number.isFinite(amount) && amount > 0 && Number.isSafeInteger(Math.round(amount * 100)) &&
          Math.round(amount * 100) / 100 === amount, 'Enter a positive amount with at most two decimal places.', 400);
        const trainerId = creating ? uid : row.trainerId;
        const wallet = db.collection(dbNodes.wallets).doc(trainerId);
        // Serialize reservations across tabs and devices, including the first request.
        const saved = (await tx.get(wallet)).data();
        const totals = await balance(db, tx, trainerId);
        const withdrawn = Math.max(Number(saved?.withdrawn || 0), totals.withdrawnAmount);
        const available = totals.totalEarnings - withdrawn - totals.pendingPayout;
        check(Math.round(available * 100) >= (creating ? Math.round(amount * 100) : 0), 'Insufficient available balance. Refresh the wallet.');
        if (creating) {
          const bank = channel === 'bank';
          check(bank ? user.bankAccount && user.ifscCode : channel === 'upi' && user.upiId,
            'Save your selected payout details in Profile first.', 400);
          tx.create(ref, {
            trainerId, trainerName: name, trainerEmail: user.email || '', amount, method: channel,
            bankAccount: bank ? user.bankAccount : '', accountNumber: bank ? user.bankAccount : '',
            ifscCode: bank ? user.ifscCode : '', bankName: bank ? user.bankName || '' : '',
            upiId: bank ? '' : user.upiId, status: 'pending', createdAt: timestamp
          });
          tx.set(wallet, { updatedAt: timestamp, trainerId }, { merge: true });
          return;
        }
        check(amount === Number(row.amount), 'Payment must match the requested amount.');
        check(/^[A-Z0-9_-]{1,100}$/.test(utrId), 'Enter a valid transfer reference.', 400);
        check(!proofUrl || (typeof proofUrl === 'string' && proofUrl.startsWith('https://')), 'Invalid proof URL.', 400);
        const reference = db.collection(dbNodes.withdrawalReferences).doc(createHash('sha256').update(utrId).digest('hex'));
        check(!(await tx.get(reference)).exists, 'This transfer reference has already been used.');
        tx.create(reference, { requestId: id });
        tx.update(ref, { status: 'approved', approvedAt: timestamp, approvedBy: name, approvedByUid: uid, paidAmount: amount, utrId, proofUrl });
        tx.create(db.collection(dbNodes.payouts).doc(id), {
          trainerId, withdrawalRequestId: id, status: 'paid', amount, utrId, createdAt: timestamp,
          method: row.method || (row.upiId && !row.bankAccount ? 'upi' : 'bank')
        });
        tx.set(wallet, { trainerId, withdrawn: Math.round((withdrawn + amount) * 100) / 100, updatedAt: timestamp }, { merge: true });
      });
      res.json({ id });
    } catch (error) { next(error); }
  });
  router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = [400, 401, 403, 409].includes(error.status) ? error.status : 500;
    res.status(status).json({ error: status === 500 ? 'Wallet service unavailable. Refresh before retrying.' : error.message });
  });
  return router;
}

export function configureWithdrawals(app, env) {
  if (!env.FIREBASE_PROJECT_ID) return;
  const firebase = initializeApp({ projectId: env.FIREBASE_PROJECT_ID }, 'withdrawals');
  app.use('/api/withdrawals', withdrawalRoutes(getFirestore(firebase), token => getAuth(firebase).verifyIdToken(token, true)));
}
