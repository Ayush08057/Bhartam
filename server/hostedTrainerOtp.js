import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

// One private, bounded record for the single enabled trainer. Conditional writes
// serialize attempts even when Vercel starts separate request and verify workers.
export function privateStore(credential, transport = fetch) {
  const base = 'https://bharatam-f3cd7-default-rtdb.firebaseio.com';
  const key = 'privateTrainerOtp';
  return async change => {
    const { access_token } = await credential.getAccessToken();
    const call = (path, method = 'GET', extra = {}, body) => transport(base + path, {
      method, body, redirect: 'error', signal: AbortSignal.timeout(4500),
      headers: { Authorization: 'Bearer ' + access_token, ...extra }
    });
    // The default rules export may contain comments. Request strict JSON.
    const settings = await call('/.settings/rules.json?format=strict');
    if (!settings.ok) throw Error('Cannot confirm database privacy');
    const { rules } = await settings.json();
    if (!rules || rules['.read'] || rules['.write'] || rules[key] ||
        Object.keys(rules).some(k => k.startsWith('$'))) throw Error('Private storage required');
    const path = '/' + key + '/v1.json';
    for (let i = 0; i < 4; i++) {
      const read = await call(path, 'GET', { 'X-Firebase-ETag': 'true' });
      const tag = read.headers.get('etag');
      if (!read.ok || !tag) throw Error('Storage unavailable');
      const { state, result } = change((await read.json()) ?? {});
      if (!state) return result;
      const write = await call(path, 'PUT', {
        'if-match': tag, 'content-type': 'application/json'
      }, JSON.stringify(state));
      if (write.status === 412) continue;
      if (!write.ok) throw Error('Storage unavailable');
      return result;
    }
    throw Error('Concurrent requests');
  };
}

const failure = (code, status = 400, retryAfter) => ({ status, body: { code, retryAfter } });
const success = body => ({ status: 200, body });

export function hostedLogin({ store, phone, secret, deliver, issue, now = Date.now }) {
  const hash = (id, code) => createHmac('sha256', secret).update(phone + id + code).digest('hex');
  return async (action, input) => {
    if (action === 'request') {
      if (input.phone !== phone || input.purpose !== 'login') return failure('trainer/access', 403);
      const id = randomBytes(32).toString('hex');
      const code = String(randomInt(100000, 1000000));
      const reserved = await store(state => {
        const time = now();
        const sends = (state.sends ?? []).filter(t => t > time - 3600000);
        const recent = sends.filter(t => t > time - 900000);
        const until = Math.max((sends.at(-1) ?? 0) + 120000,
          recent.length >= 3 ? recent[0] + 900000 : 0,
          sends.length >= 8 ? sends[0] + 3600000 : 0);
        const retry = Math.max(0, Math.ceil((until - time) / 1000));
        if (state.ready && state.id === input.resumeId && state.expires > time && !input.resend) {
          return { result: success({ challengeId: state.id, resumed: true, resendSeconds: retry }) };
        }
        if (retry) return { result: failure('auth/too-many-requests', 429, retry) };
        return { state: { id, sends: [...sends, time] } };
      });
      if (reserved) return reserved;
      try { await deliver(phone, code); }
      catch { return failure('trainer/otp-delivery', 502, 120); }
      return store(state => state.id !== id ? { result: failure('auth/code-expired') } : {
        state: { ...state, ready: true, hash: hash(id, code), expires: now() + 300000, attempts: 5 },
        result: success({ challengeId: id, resendSeconds: 120 })
      });
    }
    if (action !== 'verify') return failure('trainer/access', 403);
    const denied = await store(state => {
      if (!state.ready || state.id !== input.challengeId || state.expires <= now()) {
        return { result: failure('auth/code-expired') };
      }
      const cleared = { sends: state.sends };
      if (typeof input.code !== 'string' || !/^\d{6}$/.test(input.code) ||
          !timingSafeEqual(Buffer.from(hash(state.id, input.code)), Buffer.from(state.hash))) {
        if (state.attempts <= 1) return { state: cleared, result: failure('auth/too-many-requests', 429) };
        return { state: { ...state, attempts: state.attempts - 1 }, result: failure('auth/invalid-verification-code') };
      }
      return { state: cleared };
    });
    if (denied) return denied;
    return success({ token: await issue(phone, 'login') });
  };
}
