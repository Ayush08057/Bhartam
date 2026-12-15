import test from 'node:test';
import assert from 'node:assert/strict';
import { courseUpdates, readCourseBatches, sharePendingReads } from '../src/utils/collectionReads.js';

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
