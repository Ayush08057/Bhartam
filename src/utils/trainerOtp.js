import { signInWithCustomToken } from 'firebase/auth';

async function post(path, body) {
  let response;
  try {
    response = await fetch('/api/trainer-otp/' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(25_000)
    });
  } catch {
    throw Object.assign(new Error(), { code: 'auth/network-request-failed' });
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    const seconds = Number(result?.retryAfter ?? response.headers.get('Retry-After'));
    throw Object.assign(new Error(), {
      code: result?.code || 'trainer/otp-service',
      retryAfter: Number.isInteger(seconds) && seconds > 0 && seconds <= 3600 ? seconds : 0
    });
  }
  return result;
}

// Match Firebase's confirmation interface so the normal profile checks still run.
export async function requestTrainerOtp(auth, phone, purpose, resend = false) {
  const key = 'trainerOtpRequest';
  let resumeId;
  try { resumeId = sessionStorage.getItem(key); } catch { /* Storage is optional. */ }
  const { challengeId, resendSeconds, resumed } = await post('request', { phone, purpose, resumeId, resend });
  if (!challengeId) throw Object.assign(new Error(), { code: 'trainer/otp-service' });
  try { sessionStorage.setItem(key, challengeId); } catch { /* Keep the in-memory form usable. */ }
  return {
    resendSeconds, resumed, serverOtp: true,
    async confirm(code) {
      const { token } = await post('verify', { challengeId, code });
      try {
        if (sessionStorage.getItem(key) === challengeId) sessionStorage.removeItem(key);
      } catch { /* Server already consumed the challenge. */ }
      if (!token) throw Object.assign(new Error(), { code: 'trainer/otp-service' });
      return signInWithCustomToken(auth, token);
    }
  };
}
