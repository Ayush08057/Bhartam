import test from 'node:test';
import assert from 'node:assert/strict';
import { Timestamp } from 'firebase/firestore';
import { draftChanges, editableDraft, mediaProblem, mediaError } from '../src/utils/trainerCourse.js';

const draft = { trainerId: 'owner', approvalStatus: 'draft', updatedAt: Timestamp.fromMillis(100) };

test('only the owner of an explicit, unpublished draft can edit it', () => {
  assert.ok(editableDraft(draft, 'owner'));
  assert.equal(editableDraft(draft, 'another'), false);
  for (const override of [{ approvalStatus: 'pending' }, { approvalStatus: 'approved' },
    { approvalStatus: 'rejected' }, { status: 'Approved' }, { isApproved: true }]) {
    assert.equal(editableDraft({ ...draft, ...override }, 'owner'), false);
  }
});

test('a stale edit cannot overwrite a submission, deletion or newer draft', () => {
  for (const current of [undefined, { ...draft, approvalStatus: 'pending' },
    { ...draft, trainerId: 'another' }, { ...draft, updatedAt: Timestamp.fromMillis(101) }]) {
    assert.throws(() => draftChanges(draft, current, 'owner', {}), { code: 'course/changed' });
  }
});

test('draft changes exclude ownership, approval, media and commission fields', () => {
  const changes = draftChanges(draft, { ...draft, updatedAt: Timestamp.fromMillis(100) }, 'owner',
    { courseName: 'Algebra', oneTimePrice: 0, trainerId: 'another', approvalStatus: 'approved', mediaKinds: [], commission: 45 });
  assert.equal(changes.courseName, 'Algebra');
  assert.equal(changes.oneTimePrice, 0);
  for (const key of ['trainerId', 'approvalStatus', 'mediaKinds', 'commission']) assert.ok(!(key in changes));
});

test('all files are validated before the first transfer', () => {
  const video = { name: 'lecture.mp4', type: 'video/mp4', size: 100 };
  const pdf = { name: 'notes.pdf', type: 'application/pdf', size: 20 };
  assert.equal(mediaProblem('video', [video, video], ''), '');
  assert.equal(mediaProblem('pdf', [pdf], ''), '');
  assert.ok(mediaProblem('video', [video, pdf], ''));
  assert.ok(mediaProblem('pdf', [{ ...pdf, size: 0 }], ''));
  assert.ok(mediaProblem('video', [video], 'https://example.test/course.mp4'));
});

test('video links, Bunny IDs and CDN paths are accepted but invalid links are rejected', () => {
  for (const link of ['https://example.test/embed/123', '12345678-1234-1234-1234-123456789abc', 'courses/a.mp4']) {
    assert.equal(mediaProblem('video', [], link), '');
  }
  for (const link of ['', 'https://', 'javascript:alert(1)', 'not a link']) assert.ok(mediaProblem('video', [], link));
});

test('storage failures show useful guidance without raw provider details', () => {
  const message = mediaError(Error('Server upload failed (404): private details'));
  assert.match(message, /library/);
  assert.doesNotMatch(message, /private/);
  assert.match(mediaError({status: 401}), /denied/);
  assert.match(mediaError(Error('Network error')), /connection/);
});
