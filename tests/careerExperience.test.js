import test from 'node:test';
import assert from 'node:assert/strict';
import { Timestamp } from 'firebase/firestore';
import { careerApplication, matchesCareerTab, sameSubmission, reviewHint } from '../src/utils/careerApplications.js';

const source = {
  id: 'example', status: 'PENDING_REVIEW', updatedAt: Timestamp.fromMillis(100),
  currentResumeUrl: 'https://example.org/private-link', currentResumeName: 'Analyst.pdf',
  appliedCompany: 'Example Ltd', appliedJobTitle: 'Associate', placementStatus: 'Interview scheduled'
};
const initial = careerApplication(source);

test('resubmissions remain in Pending with distinct review guidance', () => {
  const next = careerApplication({ ...source, status: 'RESUBMITTED', adminFeedback: 'Add projects' });
  assert.ok(matchesCareerTab(next, 'Pending', 'resubmitted'));
  assert.equal(matchesCareerTab(next, 'Verified'), false);
  assert.match(reviewHint(next), /previous feedback/);
  assert.equal(next.feedback, 'Add projects');
});

test('search includes placement details and filenames but excludes private URLs', () => {
  for (const term of [' example LTD ', 'associate', 'interview', 'analyst.pdf']) {
    assert.ok(matchesCareerTab(initial, 'All', term));
  }
  assert.equal(matchesCareerTab(initial, 'All', 'private-link'), false);
});

test('review detects concurrent changes even if the resume URL was reused', () => {
  assert.ok(sameSubmission(initial, careerApplication({ ...source, updatedAt: Timestamp.fromMillis(100) })));
  for (const change of [{ status: 'RESUBMITTED' }, { currentResumeName: 'New.pdf' },
    { updatedAt: Timestamp.fromMillis(101) }, { adminFeedback: 'Change' }, { studentId: 'other' },
    { id: 'another' }, { currentResumeUrl: 'https://example.org/other' }]) {
    assert.equal(sameSubmission(initial, careerApplication({ ...source, ...change })), false);
  }
});

test('missing files and outstanding requests have different next steps', () => {
  assert.match(reviewHint(careerApplication({ id: 'a' })), /replacement/);
  assert.match(reviewHint(careerApplication({ id: 'a', status: 'NEEDS_MODIFICATION' })), /Waiting/);
});
