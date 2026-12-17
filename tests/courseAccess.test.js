import test from 'node:test';
import assert from 'node:assert/strict';
import { accessState, groupEnrollments, materialUrl } from '../src/utils/courseAccess.js';

const course = { id: 'a', approvalStatus: 'approved', title: 'Physics' };
const row = { id: 'enrolled', courseId: 'a', status: 'active' };

test('only active enrollments in published courses display materials', () => {
  assert.equal(accessState(row, course), 'Active');
  for (const status of ['cancelled', 'revoked', 'pending', 'refunded']) {
    assert.equal(accessState({ ...row, status }, course), 'Inactive');
  }
  assert.equal(accessState(row, { status: 'Approved', approvalStatus: 'rejected' }), 'Course unavailable');
  assert.equal(accessState(row, undefined), 'Course unavailable');
  assert.equal(accessState({ ...row, expiresAt: { seconds: 10 } }, course, 10000), 'Expired');
  assert.equal(accessState({ ...row, startsAt: 12000 }, course, 10000), 'Not started');
});

test('renewals group by course and missing enrollment never grants access', () => {
  assert.deepEqual(groupEnrollments([], [course]), []);
  const result = groupEnrollments([{ ...row, status: 'expired' }, row], [course]);
  assert.equal(result.length, 1);
  assert.equal(result[0].state, 'Active');
});

test('only approved materials with HTTPS links are shown', () => {
  const url = 'https://example.test/file';
  assert.equal(materialUrl({ status: 'active', storageUrl: url }), url);
  assert.equal(materialUrl({ status: 'active', approvalStatus: 'rejected', url }), null);
  assert.equal(materialUrl({ approvalStatus: 'pending', url }), null);
  assert.equal(materialUrl({ approvalStatus: 'approved', url: 'javascript:void(0)' }), null);
});
