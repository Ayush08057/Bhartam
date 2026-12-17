import test from 'node:test';
import assert from 'node:assert/strict';
import { notificationFeed } from '../src/utils/notifications.js';

test('inbox routes sales and reviews by role and skips drafts and failed payments', () => {
  const records = {
    courses: [{ id: 'a', title: 'Algebra', status: 'Pending Review', createdAt: 200 }, { id: 'b', status: 'Draft', createdAt: 300 }],
    sales: [{ id: 'paid', status: 'paid', amount: 200, courseId: 'a', createdAt: 100 },
      { id: 'failed', status: 'failed', amount: 200, createdAt: 400 }]
  };
  assert.deepEqual(notificationFeed(records).map(e => e.target), ['courses', 'revenue']);
  assert.deepEqual(notificationFeed({ ...records, admin: true }).map(e => e.target), ['approvals', 'transactions']);
});

test('a withdrawal decision replaces the pending event with a new unread key', () => {
  const request = { id: 'request', status: 'pending', createdAt: 20, amount: 10 };
  const [before] = notificationFeed({ withdrawals: [request] });
  const [after] = notificationFeed({ withdrawals: [{ ...request, status: 'approved', approvedAt: { seconds: 1 } }] });
  assert.notEqual(before.key, after.key);
  assert.equal(after.time, 1000);
  assert.equal(after.title, 'Withdrawal confirmed');
});

test('learner updates show the newest 30 and link only valid certificate IDs', () => {
  const enrollments = Array.from({ length: 35 }, (_, i) => ({ id: String(i), enrolledAt: i + 1 }));
  const feed = notificationFeed({ enrollments, certificates: [
    { id: 'valid', certificateId: 'acc127df-9bcd-4890-867c-325e65e74c36', issuedAt: 100 },
    { id: 'invalid', certificateId: '../other', issuedAt: 110 }
  ] });
  assert.equal(feed.length, 30);
  assert.equal(feed[0].target, 'certificate');
  assert.equal(feed[1].target, 'learning');
  assert.equal(feed[1].time, 35);
});
