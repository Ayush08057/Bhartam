import test from 'node:test';
import assert from 'node:assert/strict';
import { courseStatus, enrollmentTotal, recentUploads, revenueBreakdown, watchPurchases } from '../src/utils/adminOverview.js';
import { weeklySeries } from '../src/utils/displayData.js';

test('live fallback sources switch without combining or accepting stale updates', () => {
  const listeners = new Map();
  let latest;
  const close = watchPurchases((name, receive) => {
    listeners.set(name, receive);
    return () => listeners.delete(name);
  }, rows => { latest = rows; });
  listeners.get('purchases')([]);
  listeners.get('payments')([]);
  listeners.get('orders')([]);
  const legacy = listeners.get('enrollments');
  legacy([1]);
  legacy([1, 2]);
  assert.deepEqual(latest, [1, 2]);
  listeners.get('orders')([3]);
  legacy([4]);
  assert.deepEqual(latest, [3]);
  listeners.get('purchases')([5]);
  assert.deepEqual([...listeners.keys()], ['purchases']);
  assert.deepEqual(latest, [5]);
  listeners.get('purchases')([]);
  listeners.get('payments')([6]);
  assert.deepEqual(latest, [6]);
  close();
  assert.equal(listeners.size, 0);
});

test('category totals use transaction amounts, keep unmatched sales and include every category', () => {
  const courses = [{ id: 'a', category: 'Math', price: 999 }, { id: 'b', price: 800 }];
  const amount = row => row.amount;
  assert.deepEqual(revenueBreakdown(courses, [], amount), { entries: [], total: 0 });
  const sales = [{ course_id: 'a', amount: 30 }, { courseId: 'a', amount: 20 },
    { amount: 40 }, ...['A', 'B', 'C'].map(category => ({ category, amount: 10 }))];
  const { entries, total } = revenueBreakdown(courses, sales, amount);
  assert.equal(total, 120);
  assert.deepEqual(entries, [['Math', 50], ['General', 40], ['A', 10], ['Other categories', 20]]);
});

test('legacy course data and enrollment counts stay numeric', () => {
  assert.equal(courseStatus({ status: 'Approved' }), 'Approved');
  assert.equal(courseStatus({ status: 'Approved', approvalStatus: 'rejected' }), 'Rejected');
  assert.equal(enrollmentTotal([{ enrollmentCount: '2' }, { studentsEnrolled: 3 }, { studentsEnrolled: ['a'] }], []), 6);
  assert.equal(enrollmentTotal([], [{}]), 1);
});

test('overview dates support timestamps and ISO strings without changing course order', () => {
  const now = new Date('2026-01-01T12:00:00Z');
  const courses = [{}, { createdAt: now.toISOString() }, { createdAt: { seconds: 123 } }];
  assert.deepEqual(recentUploads(courses), [courses[1], courses[2], courses[0]]);
  assert.deepEqual(weeklySeries([{ purchasedAt: now }, { timestamp: now }, {}], undefined, now), [0, 0, 0, 0, 2]);
});
