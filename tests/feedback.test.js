import test from 'node:test';
import assert from 'node:assert/strict';
import { confirmedWrite } from '../src/utils/feedback.js';
import { saveSession, endSession } from '../src/utils/portalSession.js';

test('a second click cannot repeat a pending write or confirm it early', async () => {
  const pending = new Set();
  const notices = [];
  let finish;
  let calls = 0;
  const save = () => confirmedWrite(pending, 'plan', () => {
    calls++;
    return new Promise(resolve => { finish = resolve; });
  }, 'Saved', 'save plan', message => notices.push(message));
  const first = save();
  assert.equal(await save(), false);
  assert.equal(calls, 1);
  assert.deepEqual(notices, []);
  finish();
  assert.equal(await first, true);
  assert.deepEqual(notices, ['Saved']);
  assert.equal(pending.size, 0);
});

test('failed writes show a safe error and allow retry', async () => {
  const pending = new Set();
  const notices = [];
  const save = write => confirmedWrite(pending, 'plan', write, 'Saved', 'save plan',
    (message, type) => notices.push({ message, type }));
  assert.equal(await save(() => Promise.reject({code: 'permission-denied', message: 'private'})), false);
  assert.equal(notices[0].type, 'error');
  assert.match(notices[0].message, /permission/);
  assert.doesNotMatch(notices[0].message, /private/);
  assert.equal(await save(async () => {}), true);
  assert.equal(notices[1].message, 'Saved');
});

test('restricted browser storage does not interrupt session cleanup', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  try {
    Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get() { throw Error('blocked'); } });
    assert.equal(saveSession({uid: 'test', role: 'staff'}), false);
    await endSession(null);
  } finally {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original);
    else delete globalThis.sessionStorage;
  }
});
