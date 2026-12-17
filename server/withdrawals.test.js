import test from 'node:test';
import assert from 'node:assert/strict';
import process from 'node:process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import express from 'express';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { withdrawalRoutes } from './withdrawals.js';

test('withdrawals reserve once, reject safely and record a unique linked payment', async t => {
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:18080');
  assert.equal(process.env.GCLOUD_PROJECT, 'demo-bharatam');
  const firebase = initializeApp({ projectId: process.env.GCLOUD_PROJECT }, 'withdrawal-test');
  const db = getFirestore(firebase);
  const app = express();
  app.use(withdrawalRoutes(db, async uid => ({ uid })));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { server.close(); await deleteApp(firebase); });
  const trainerId = randomUUID(), admin = randomUUID();
  const profile = db.doc('bharatam_users/' + trainerId);
  await profile.set({ role: 'trainer', upiId: 'test@example' });
  await db.doc('bharatam_users/' + admin).set({ role: 'superadmin' });
  await db.collection('purchases').add({ trainerId, amount: 100, commission: 10, status: 'paid' });
  const post = async (action, uid, data) => (await fetch('http://127.0.0.1:' + server.address().port + '/' + action, {
    method: 'POST', headers: { Authorization: 'Bearer ' + uid, 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  })).status;
  const first = { id: randomUUID(), amount: 60, channel: 'upi' };
  const second = { ...first, id: randomUUID() };
  const request = data => post('request', trainerId, data);
  assert.equal(await request({ ...first, channel: 'bank' }), 400);
  assert.equal(await request({ ...first, amount: 91 }), 409);
  const results = await Promise.all([request(first), request(second)]);
  assert.deepEqual([...results].sort(), [200, 409]);
  const winner = results[0] === 200 ? first : second;
  assert.equal(await request(winner), 200);
  assert.equal(await post('approve', trainerId, winner), 403);
  assert.equal(await post('reject', admin, winner), 200);
  const next = { ...first, id: randomUUID() };
  assert.equal(await request(next), 200);
  const transfer = { ...next, utrId: 'DEMO123' };
  assert.equal(await post('approve', admin, { ...transfer, amount: 10 }), 409);
  assert.equal(await post('approve', admin, transfer), 200);
  assert.equal(await post('approve', admin, transfer), 200);
  assert.equal(await post('reject', admin, transfer), 409);
  assert.equal((await db.doc('trainer_wallets/' + trainerId).get()).get('withdrawn'), 60);
  assert.equal((await db.doc('payouts/' + next.id).get()).get('withdrawalRequestId'), next.id);
  const last = { ...transfer, amount: 30, id: randomUUID() };
  assert.equal(await request({ ...last, amount: 31 }), 409);
  assert.equal(await request(last), 200);
  assert.equal(await post('approve', admin, last), 409);
});
