import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesFields, tablePage, transactionDetails } from '../src/utils/adminTable.js';

test('search handles spaces, mixed case, numeric phone fields and missing values', () => {
  assert.ok(matchesFields('  PHYs ', null, 'Physics'));
  assert.ok(matchesFields('123', 123456));
  assert.ok(matchesFields('  ', null));
  assert.equal(matchesFields('undefined', undefined), false);
});

test('filter before pagination and preserve original row order and objects', () => {
  const rows = Array.from({ length: 23 }, (_, id) => ({ id, status: id % 2 ? 'Pending' : 'Approved' }));
  const filtered = rows.filter(row => matchesFields('pending', row.status));
  const page = tablePage(filtered, 2);
  assert.equal(page.total, 11);
  assert.equal(page.start, 10);
  assert.deepEqual(page.rows, [rows[21]]);
  assert.equal(page.rows[0], rows[21]);
  assert.equal(rows.length, 23);
});

test('page bounds handle removals, exact page multiples and empty results', () => {
  const rows = Array.from({length: 10}, (_, i) => i);
  assert.equal(tablePage(rows, 3, 5).page, 2);
  assert.equal(tablePage(rows, 0).page, 1);
  assert.deepEqual(tablePage([], 9), { page: 1, pages: 1, start: 0, total: 0, rows: [] });
});

test('transaction search uses the displayed student and course, preserving recorded names', () => {
  const students = new Map([['s', { fullName: 'Example', email: 'student@example.test' }]]);
  const courses = new Map([['c', { title: 'Physics' }]]);
  const row = { learnerId: 's', course_id: 'c' };
  const details = transactionDetails(row, students, courses);
  assert.equal(details.studentName, 'Example');
  assert.equal(details.studentEmail, 'student@example.test');
  assert.equal(details.courseName, 'Physics');
  assert.equal(transactionDetails({ ...row, courseName: 'Math' }, students, courses).courseName, 'Math');
});
