import test from 'node:test';
import assert from 'node:assert/strict';
import { courseUpdates, mapSnapshotRows, readCourseBatches, sharePendingReads } from '../src/utils/collectionReads.js';

test('live lists remap only changed documents and preserve query order', () => {
  let count = 0;
  const read = mapSnapshotRows(doc => ({ ...doc, count: ++count }));
  const a = { id: 'a' }, b = { id: 'b' }, c = { id: 'c' };
  const first = read({ docs: [a, b], docChanges: () => [a, b].map(doc => ({ type: 'added', doc })) });
  const second = read({ docs: [b, c, a], docChanges: () => [
    { type: 'modified', doc: b }, { type: 'added', doc: c }
  ] });
  assert.equal(count, 4);
  assert.equal(first[0], second[2]);
  assert.deepEqual(second.map(row => row.id), ['b', 'c', 'a']);
  assert.deepEqual(read({ docs: [a], docChanges: () => [b, c].map(doc => ({ type: 'removed', doc })) }), [first[0]]);
});
import { readCourseMedia } from '../src/utils/courseMedia.js';
import { dbNodes, courseMedia, adminBackup, saleSources } from '../src/utils/firestoreSchema.js';
import { courseCategories } from '../src/utils/courseCategories.js';
import { careerApplication, careerTabs, matchesCareerTab } from '../src/utils/careerApplications.js';
import { readResume } from '../src/utils/resumeFile.js';

test('Career Guidance decodes inline PDF and Word resumes without network access', async () => {
  const offline = () => assert.fail('Unexpected network request');
  for (const [type, content] of [
    ['application/pdf', '%PDF-1.7\n\x00\xff'],
    ['application/msword', '\xd0\xcf\x11\xe0'],
    ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'PK\x03\x04']
  ]) {
    const currentResumeUrl = 'data:' + type + ';base64,' + btoa(content);
    const { resume } = careerApplication({ id: 'example', currentResumeUrl });
    assert.equal(resume.fileUrl, currentResumeUrl);
    const blob = await readResume(resume, undefined, offline);
    assert.equal(blob.type, type);
    assert.equal(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer())), content);
  }
  for (const fileUrl of ['data:application/pdf;base64,!!!', 'data:text/html;base64,PGgxPg==',
    'data:application/pdf;base64,PGgxPg==', 'data:application/pdf,plain']) {
    await assert.rejects(readResume({ fileUrl }, undefined, offline), /resume/i);
  }
});

test('resume preview validates the response and reports missing or inaccessible files', async () => {
  const resume = { fileUrl: 'https://example.org/resume.pdf', fileName: 'resume.pdf' };
  const load = (body, status = 200) => readResume(resume, undefined, async () => new Response(body, { status }));
  assert.equal((await load('%PDF-1.7')).type, 'application/pdf');
  await assert.rejects(load('missing', 404), /missing/);
  await assert.rejects(load('billing', 402), /billing/);
  await assert.rejects(load('access', 403), /denied/);
  await assert.rejects(load('<html>'), /valid resume/);
  assert.equal(careerApplication({ id: 'a', status: 'RESUBMITTED' }).status, 'Pending');
  assert.equal(careerApplication({ id: 'a', status: 'MODIFICATION_REQUIRED' }).status, 'Needs Modification');
});

test('career guidance maps application fields and filters each review tab', () => {
  assert.equal(dbNodes.careerApplications, 'careerGuidance');
  const rows = ['PENDING_REVIEW', 'PENDING_REVIEW', 'VERIFIED', 'NEEDS_MODIFICATION'].map((status, i) =>
    careerApplication({ id: String(i), status, contactNumber: 123, courseId: 'a', courseName: 'Math',
      currentResumeName: 'Resume.pdf', currentResumeUrl: 'https://example.org/resume.pdf',
      completedCourseIds: ['a', 'b'], completedCourses: [{ courseId: 'a', courseName: 'Math' }],
      adminFeedback: 'Add projects' }));
  assert.deepEqual(careerTabs.map(tab => rows.filter(row => matchesCareerTab(row, tab)).length), [4, 1, 2, 1]);
  assert.ok(matchesCareerTab(rows[0], 'Pending', '123'));
  assert.deepEqual(rows[0].courseLabels, ['Math · a', 'b']);
  assert.equal(rows[0].feedback, 'Add projects');
  assert.equal(rows[0].resume.fileUrl, 'https://example.org/resume.pdf');
  assert.equal(careerApplication({ id: 'x', currentResumeUrl: 'javascript:alert(1)' }).resume.fileUrl, '');
});

test('empty category collection offers starter choices and existing trainer subjects', () => {
  assert.deepEqual(courseCategories([], [{ subject: ' mathematics ' }, { category: 'Banking' }]),
    ['Arts', 'Banking', 'Language', 'Mathematics', 'Philosophy', 'Science']);
});

test('managed categories replace defaults and inactive names stay hidden even on prior courses', () => {
  const rows = [{ name: ' Java ' }, { name: 'java' }, { name: 'Arts', isActive: false }];
  assert.deepEqual(courseCategories(rows, [{ category: 'ARTS' }, { subject: 'Music' }]), ['Java', 'Music']);
  assert.deepEqual(courseCategories([{ name: 'Arts', isActive: false }], []), []);
});

test('each root has a single name and only one path accepts each course file type', () => {
  const roots = Object.values(dbNodes);
  assert.equal(new Set(roots).size, roots.length);
  assert.ok(roots.every(name => name && !name.includes('/')));
  assert.equal(new Set(adminBackup).size, adminBackup.length);
  assert.ok(adminBackup.every(name => roots.includes(name)));
  assert.ok(!adminBackup.includes(dbNodes.exams));
  assert.deepEqual(saleSources, ['purchases', 'payments', 'orders', 'enrollments']);
  assert.deepEqual(Object.values(courseMedia).sort(), ['achievements', 'images', 'pdfs', 'videos']);
});

test('new empty courses issue no child queries and a PDF-only course issues one', async () => {
  const calls = [];
  const read = async kind => {
    calls.push(kind);
    return { docs: [] };
  };
  await readCourseMedia(null, { mediaKinds: [] }, read);
  assert.deepEqual(calls, []);
  await readCourseMedia(null, { mediaKinds: ['pdfs', 'pdfs'] }, read);
  assert.deepEqual(calls, ['pdfs']);
  calls.length = 0;
  const old = await readCourseMedia(null, { videos: [{ id: 'embedded' }] }, read);
  assert.deepEqual(calls.sort(), ['achievements', 'pdfs', 'videos']);
  assert.equal(old.videos[0].id, 'embedded');
});

function snapshot(ids, changed, removed = []) {
  return {
    docs: ids.map(id => ({ id })),
    docChanges: () => [
      ...changed.map(id => ({ type: 'modified', doc: { id } })),
      ...removed.map(id => ({ type: 'removed', doc: { id } }))
    ]
  };
}

test('only changed courses load media and unaffected local edits survive', async () => {
  const reads = [];
  let rows = [];
  const updates = courseUpdates(async doc => {
    reads.push(doc.id);
    return doc;
  }, apply => { rows = apply(rows); }, assert.fail);
  await updates.next(snapshot(['a', 'b'], ['a', 'b']));
  rows[0] = { id: 'a', status: 'Approved' };
  await updates.next(snapshot(['b', 'a'], ['b']));
  assert.deepEqual(rows, [{ id: 'b' }, { id: 'a', status: 'Approved' }]);
  await updates.next(snapshot(['a'], [], ['b']));
  assert.deepEqual(rows, [{ id: 'a', status: 'Approved' }]);
  assert.deepEqual(reads, ['a', 'b', 'b']);
  await updates.next(snapshot([], [], ['a']));
  assert.deepEqual(rows, []);
});

test('late snapshots and work after unsubscribe cannot replace the latest view', async () => {
  const tasks = [];
  const results = [];
  const updates = courseUpdates(() => new Promise(resolve => tasks.push(resolve)),
    apply => results.push(apply([])), assert.fail);
  const first = updates.next(snapshot(['a', 'b'], ['a', 'b']));
  const second = updates.next(snapshot(['a', 'b'], ['a']));
  tasks[2]({ id: 'a', version: 2 });
  tasks[1]({ id: 'b' });
  await second;
  tasks[0]({ id: 'a', version: 1 });
  await first;
  const last = updates.next(snapshot(['a'], ['a'], ['b']));
  updates.close();
  tasks[3]({ id: 'a' });
  await last;
  assert.deepEqual(results, [[{ id: 'a', version: 2 }, { id: 'b' }]]);
});

test('only identical pending reads are shared, and failures can be retried', async () => {
  let calls = 0;
  const read = sharePendingReads(async () => {
    if (++calls === 1) throw new Error('offline');
    return calls;
  });
  const failed = read('purchases', 'a');
  assert.equal(read('purchases', 'a'), failed);
  await assert.rejects(failed, /offline/);
  assert.deepEqual(await Promise.all([
    read('purchases', 'a'), read('purchases', 'b'), read('orders', 'a')
  ]), [2, 3, 4]);
  assert.equal(await read('purchases', 'a'), 5);
});

test('course queries skip empty batches and duplicate IDs', async () => {
  const sizes = [];
  const read = async ids => {
    sizes.push(ids.length);
    return { docs: ids };
  };
  const ids = Array.from({ length: 21 }, (_, i) => String(i));
  assert.deepEqual(await readCourseBatches([], read), []);
  assert.deepEqual(await readCourseBatches([...ids, '2'], read), ids);
  assert.deepEqual(sizes, [10, 10, 1]);
});
