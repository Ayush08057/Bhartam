import test from 'node:test';
import assert from 'node:assert/strict';
import { hostedLogin, privateStore } from '../server/hostedTrainerOtp.js';

const phone = '+919000000067';
const input = { phone, purpose: 'login' };
function fixture() {
  let state = {}, code, time = Date.now(), sends = 0;
  const worker = () => hostedLogin({
    phone, secret: 'fixture', now: () => time,
    store: async change => {
      const next = change(state);
      state = next.state ?? state;
      return next.result;
    },
    deliver: async (_, value) => { code = value; sends++; },
    issue: async (number, purpose) => {
      assert.equal(number, phone);
      assert.equal(purpose, 'login');
      return 'test-token';
    }
  });
  return {
    request: (body = input) => worker()('request', body),
    verify: (challengeId, value = code) => worker()('verify', { challengeId, code: value }),
    advance: ms => { time += ms; }, count: () => sends
  };
}

test('pilot accepts only the selected login, resumes across workers and consumes once', async () => {
  const f = fixture();
  assert.equal((await f.request({ ...input, purpose: 'signup' })).status, 403);
  assert.equal((await f.request({ ...input, phone: '+919000000068' })).status, 403);
  const { challengeId } = (await f.request()).body;
  assert.equal((await f.request()).status, 429);
  assert.equal((await f.request({ ...input, resumeId: challengeId })).body.resumed, true);
  assert.equal(f.count(), 1);
  const results = await Promise.all([f.verify(challengeId), f.verify(challengeId)]);
  assert.deepEqual(results.map(r => r.status), [200, 400]);
});

test('expiry, replacement and attempt limits prevent reuse', async () => {
  const f = fixture();
  const first = (await f.request()).body.challengeId;
  f.advance(121000);
  const second = (await f.request()).body.challengeId;
  assert.equal((await f.verify(first)).status, 400);
  for (let i = 1; i <= 5; i++) assert.equal((await f.verify(second, '000000')).status, i === 5 ? 429 : 400);
  assert.equal((await f.verify(second)).status, 400);
  f.advance(121000);
  const third = (await f.request()).body.challengeId;
  f.advance(300000);
  assert.equal((await f.verify(third)).status, 400);
});

test('unprotected storage stops before reading or writing any challenge', async () => {
  for (const rules of [{ '.read': true }, { '.write': true }, { '$id': {} }, { privateTrainerOtp: {} }]) {
    const store = privateStore({ getAccessToken: async () => ({}) }, async url => {
      assert.ok(url.endsWith('/.settings/rules.json?format=strict'));
      return Response.json({ rules });
    });
    await assert.rejects(store(() => assert.fail()), /Private storage required/);
  }
});
