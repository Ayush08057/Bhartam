import test from 'node:test';
import assert from 'node:assert/strict';
import { courseStatus, enrollmentTotal, recentUploads, revenueBreakdown, watchPurchases } from '../src/utils/adminOverview.js';
import { weeklySeries } from '../src/utils/displayData.js';
import { studentEnrollments } from '../src/utils/studentEnrollments.js';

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

test('enrollments combine direct records and successful full-course purchases only', () => {
  const paid = { student_id: 's', course_id: 'c', payment_status: 'success', purchaseType: 'course', amountPaid: 299 };
  const rows = studentEnrollments([
    { userId: 's', courseId: 'c', status: 'completed', progressPercentage: 100 },
    { studentId: 'new', courseId: 'free', amount: 0, status: 'active' }
  ], [paid, { ...paid, userId: 'another' }, { ...paid, userId: 'another' },
    { ...paid, userId: 'video', videoId: 'lesson' }, { ...paid, userId: 'failed', status: 'failed' },
    { ...paid, userId: 'cancelled', payment_status: 'refunded' }, { ...paid, userId: 'module', purchaseType: 'module' },
    { userId: 'missing-course', status: 'success' }],
  [{ id: 'c', courseName: 'Science', trainerId: 't' }], [{ id: 't', fullName: 'Trainer A' }], [{ id: 's', name: 'Student A' }]);
  assert.equal(rows.length, 3);
  const direct = rows.find(r => r.studentId === 's');
  assert.equal(direct.direct, true);
  assert.equal(direct.progress, '100%');
  assert.equal(direct.student, 'Student A');
  assert.equal(direct.trainer, 'Trainer A');
  assert.equal(direct.course, 'Science');
  assert.equal(rows.find(r => r.studentId === 'new').amount, 'Free');
  const purchase = rows.find(r => !r.direct);
  assert.equal(purchase.student, 'another');
  assert.equal(purchase.amount, '₹299');
  assert.equal(purchase.progress, '—');
});

test('enrollment rows are unique per student and course, newest record first', () => {
  const item = { userId: 'u', courseId: 'course', status: 'paid', createdAt: { seconds: 1 } };
  const rows = studentEnrollments([], [item, { ...item, courseId: 'other' }, { ...item, createdAt: { seconds: 2 } }]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].time, 2000);
  assert.deepEqual(studentEnrollments([], [], [{ id: 'course', enrollmentCount: 20 }]), []);
});
