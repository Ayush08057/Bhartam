import test from 'node:test';
import { grade, prepareAssessment, secondsLeft } from '../src/utils/assessment.js';

test('practice quizzes skip placeholders, validate questions and grade without rounding up', () => {
  const question = { questionText: 'First?', options: ['A', 'B', 'C', 'D'], correctOption: 'A' };
  assert.equal(prepareAssessment({ questions: [{}] }), null);
  assert.throws(() => prepareAssessment({ questions: [{ ...question, options: [] }] }));
  const quiz = prepareAssessment({ questions: [question, question, question], passingPercentage: 67, timeLimit: 1 });
  assert.equal(grade(quiz, { 0: 0, 1: 0 }).passed, false);
  assert.equal(grade(quiz, [0, 0, 0]).passed, true);
  assert.equal(secondsLeft(quiz, 1000, 60000), 1);
  assert.equal(secondsLeft(quiz, 1000, 61001), 0);
  assert.equal(secondsLeft({ minutes: 0 }, 0, 61001), null);
});
import assert from 'node:assert/strict';
import { accessState, groupEnrollments, materialUrl, lessonProgress } from '../src/utils/courseAccess.js';

test('resume skips completed or removed materials and separates video and PDF IDs', () => {
  const lessons = [{ key: 'videos/a' }, { key: 'pdfs/a' }];
  const progress = { completed: ['removed'], lastOpened: 'pdfs/a' };
  assert.equal(lessonProgress(lessons, progress).resume, lessons[1]);
  progress.completed.push('pdfs/a');
  assert.equal(lessonProgress(lessons, progress).completed, 1);
  assert.equal(lessonProgress(lessons, progress).resume, lessons[0]);
  progress.completed.push('videos/a');
  assert.equal(lessonProgress(lessons, progress).resume, undefined);
});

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
