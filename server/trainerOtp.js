import { dbNodes } from '../src/utils/firestoreSchema.js';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import express from 'express';
import { applicationDefault, cert, initializeApp } from 'firebase-admin/app';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const minute = 60_000;
const resendSeconds = 120;
const phonePattern = /^\+91[6-9]\d{9}$/;
const fail = (code, status = 400) => {
  throw Object.assign(new Error(code), { publicCode: code, status });
};

export async function sendMobiComm({ username, key, sender }, phone, code, send = fetch) {
  const body = new URLSearchParams({
    user: username, key, mobile: phone, senderid: sender, accusage: '1',
    message: 'Your Verification Code for login is ' + code + '. - Expertskill Technology.'
  });
  // Never put credentials or the OTP in a URL, return the gateway body, or follow redirects.
  const response = await send('https://mobicomm.dove-sms.com/submitsms.jsp', {
    method: 'POST', body, redirect: 'error', signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) throw Error('SMS delivery failed');
  let result = (await response.text()).trim();
  if (result.startsWith('{')) {
    let receipt;
    try { receipt = JSON.parse(result); } catch { throw Error('SMS delivery failed'); }
    if (receipt.error || receipt.success === false || typeof receipt.status !== 'string') {
      throw Error('SMS delivery failed');
    }
    result = receipt.status.trim();
  }
  if (!/^(?:(?:submit[_ -])?success|(?:message |sms )?(?:sent|submitted)(?: successfully)?)(?:$|[\s|,:;-])/i.test(result) ||
      /\b(?:not|fail(?:ed|ure)?|invalid|error|denied)\b/i.test(result)) {
    throw Error('SMS delivery failed');
  }
}

// The UID always comes from Firebase Auth. A Firestore phone match alone never grants access.
export function trainerTokenIssuer(auth, db) {
  return async (phone, purpose) => {
    if (phone === '+919999999999') fail('trainer/app-only', 403);
    const profiles = db.collection(dbNodes.users);
    const local = phone.slice(3);
    let account;
    try {
      account = await auth.getUserByPhoneNumber(phone);
    } catch (error) {
      if (error.code !== 'auth/user-not-found') throw error;
      if (purpose !== 'signup') fail('trainer/missing', 403);
    }
    if (account && (account.disabled || account.phoneNumber !== phone ||
        account.multiFactor?.enrolledFactors?.length || account.customClaims?.admin ||
        account.customClaims?.isSuperAdmin)) fail('trainer/access', 403);

    const profile = account && await profiles.doc(account.uid).get();
    if (profile?.exists) {
      const data = profile.data();
      if (['student', 'learner'].includes(String(data.role).trim().toLowerCase())) {
        fail('trainer/app-only', 403);
      }
      if (data.isBlocked || data.blocked === true || data.isSuperAdmin || (data.uid && data.uid !== account.uid) ||
          data.registrationCompleted === false || data.profileCompleted === false ||
          ['inactive', 'blocked', 'suspended'].includes(String(data.status).trim().toLowerCase()) ||
          !['trainer', 'staff'].includes(String(data.role).trim().toLowerCase()) ||
          ![phone, local].includes(String(data.phoneNumber))) fail('trainer/access', 403);
    } else {
      if (purpose !== 'signup') fail('trainer/missing', 403);
      if (account?.email || account?.providerData.some(p => p.providerId !== 'phone')) fail('trainer/access', 403);
      // A mobile-only identity may have a learner record but no web profile.
      if (account && (await db.collection(dbNodes.learners).doc(account.uid).get()).exists) {
        fail('trainer/app-only', 403);
      }
      const existing = await profiles.where('phoneNumber', 'in', [local, phone, Number(local)]).limit(2).get();
      if (!existing.empty) {
        // A standalone legacy admin contact is not a phone login. Never adopt its ID or permissions.
        const contact = existing.docs[0];
        const data = contact.data();
        if (existing.size !== 1 || data.role !== 'admin' || data.uid || data.authUid ||
            data.isBlocked || data.isSuperAdmin || data.companyId || data.email) {
          fail('trainer/link-required', 403);
        }
        try {
          await auth.getUser(contact.id);
          fail('trainer/link-required', 403);
        } catch (error) {
          if (error.code !== 'auth/user-not-found') throw error;
        }
      }
      if (!account) account = await auth.createUser({ phoneNumber: phone });
    }
    return auth.createCustomToken(account.uid);
  };
}

// Single server process. A restart invalidates outstanding codes. No OTP state in client-readable Firestore.
export function trainerOtpRoutes({ deliver, issue, origin, checkIdentity, studentChat = false, now = Date.now } = {}) {
  const router = express.Router();
  const secret = randomBytes(32);
  const digest = value => createHmac('sha256', secret).update(value).digest();
  const challenges = new Map();
  const sends = [];

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const source = req.get('origin') || '';
    const allowed = origin ? source === origin : /^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(source);
    if ((studentChat ? Boolean(source) : !allowed) || req.method !== 'POST' || !req.is('application/json')) {
      return res.status(403).json({ code: 'trainer/otp-origin' });
    }
    if (!deliver || !issue) return res.status(503).json({ code: 'trainer/otp-config' });
    next();
  });
  router.use(express.json({ limit: '1kb', inflate: false }));

  router.post('/request', async (req, res, next) => {
    try {
      const { phone } = req.body;
      const purpose = studentChat ? req.body.studentId : req.body.purpose;
      if (typeof phone !== 'string' || !phonePattern.test(phone) ||
          (studentChat ? typeof purpose !== 'string' || !/^[\w-]{1,128}$/.test(purpose)
            : !['login', 'signup'].includes(purpose))) fail('trainer/phone');
      if (!studentChat && phone === '+919999999999') fail('trainer/app-only', 403);
      const time = now();
      while (sends.length && time - sends[0].time >= 60 * minute) sends.shift();
      for (const [id, entry] of challenges) if (entry.expires <= time) challenges.delete(id);
      const number = digest(phone).toString('hex');
      const ip = digest(req.ip).toString('hex');
      const recent = sends.filter(s => time - s.time < 15 * minute);
      const same = recent.filter(s => s.number === number);
      const network = recent.filter(s => s.ip === ip);
      const retryAt = Math.max(
        sends.length >= 100 ? sends[0].time + 60 * minute : 0,
        network.length >= 10 ? network[0].time + 15 * minute : 0,
        same.length >= 3 ? same[0].time + 15 * minute : 0,
        same.length ? same.at(-1).time + resendSeconds * 1000 : 0
      );
      // Only a tab presenting the original random request ID can resume it.
      // The code, expiration and remaining guesses stay unchanged.
      const previous = challenges.get(req.body.resumeId);
      if (!studentChat && previous && previous.phone === phone && req.body.resend !== true) {
        previous.purpose = purpose;
        return res.json({
          challengeId: req.body.resumeId,
          resendSeconds: Math.max(0, Math.ceil((retryAt - time) / 1000)),
          resumed: true
        });
      }
      if (retryAt > time) {
        const seconds = Math.ceil((retryAt - time) / 1000);
        return res.set('Retry-After', String(seconds)).status(429)
          .json({ code: 'auth/too-many-requests', retryAfter: seconds });
      }
      // Reserve before the asynchronous checks so two clicks cannot send twice.
      const reservation = { number, ip, time };
      sends.push(reservation);
      try {
        await checkIdentity?.(phone, purpose);
      } catch {
        // A missing signing credential never contacted the gateway.
        const index = sends.indexOf(reservation);
        if (index >= 0) sends.splice(index, 1);
        if (studentChat) fail('chat/approval-required', 403);
        fail('trainer/otp-identity', 503);
      }
      const challengeId = randomBytes(32).toString('hex');
      const code = String(randomInt(100000, 1000000));
      try {
        await deliver(phone, code);
      } catch {
        res.set('Retry-After', String(resendSeconds));
        fail('trainer/otp-delivery', 502);
      }
      for (const [id, entry] of challenges) if (entry.phone === phone) challenges.delete(id);
      challenges.set(challengeId, {
        phone, purpose, hash: digest(challengeId + code), expires: now() + 5 * minute, attempts: 5
      });
      res.json({ challengeId, resendSeconds });
    } catch (error) { next(error); }
  });

  router.post('/verify', async (req, res, next) => {
    try {
      const { challengeId, code } = req.body;
      const entry = challenges.get(challengeId);
      if (!entry || entry.expires <= now()) {
        challenges.delete(challengeId);
        fail('auth/code-expired');
      }
      if (typeof code !== 'string' || !/^\d{6}$/.test(code) ||
          !timingSafeEqual(digest(challengeId + code), entry.hash)) {
        if (--entry.attempts <= 0) {
          challenges.delete(challengeId);
          fail('auth/too-many-requests', 429);
        }
        fail('auth/invalid-verification-code');
      }
      // Consume before any asynchronous identity operations to prevent parallel reuse.
      challenges.delete(challengeId);
      const token = await issue(entry.phone, entry.purpose);
      res.json({ token });
    } catch (error) { next(error); }
  });

  router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.publicCode) return res.status(error.status).json({ code: error.publicCode });
    if (error.type === 'entity.parse.failed' || error.status === 413) {
      return res.status(400).json({ code: 'trainer/phone' });
    }
    res.status(503).json({ code: 'trainer/otp-service' });
  });
  return router;
}

export function trainerOtpConfig(env) {
  const missing = ['MOBICOMM_USERNAME', 'MOBICOMM_AUTH_KEY', 'MOBICOMM_SENDER_ID']
    .filter(name => !env[name]?.trim());
  const projectId = env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID;
  if (!projectId) missing.push('FIREBASE_PROJECT_ID');
  const origin = env.MOBICOMM_WEB_ORIGIN?.trim();
  if (missing.length) return { origin, error: 'Missing ' + missing.join(', ') };
  if (env.VITE_FIREBASE_PROJECT_ID && projectId !== env.VITE_FIREBASE_PROJECT_ID) {
    return { origin, error: 'Server and client Firebase projects differ.' };
  }
  if (env.NODE_ENV === 'production' && !origin?.startsWith('https://')) {
    return { origin, error: 'Set MOBICOMM_WEB_ORIGIN to the HTTPS website origin.' };
  }
  const config = {
    username: env.MOBICOMM_USERNAME.trim(), key: env.MOBICOMM_AUTH_KEY.trim(),
    sender: env.MOBICOMM_SENDER_ID.trim()
  };
  return { origin, projectId, config };
}

// Only the local OTP service uses this optional file. Never change global credentials.
export function otpCredential(env, projectId, read = readFileSync) {
  if (env.GOOGLE_APPLICATION_CREDENTIALS || (env.NODE_ENV && env.NODE_ENV !== 'development')) {
    return applicationDefault();
  }
  let raw;
  try {
    raw = read(join(homedir(), '.firebase-private', 'service-account.json'), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return applicationDefault();
    throw error;
  }
  const key = JSON.parse(raw);
  if (key.type !== 'service_account' || !projectId || key.project_id !== projectId) {
    throw Error('OTP credential does not match the Firebase project');
  }
  return cert({ projectId, clientEmail: key.client_email, privateKey: key.private_key });
}

export function configureTrainerOtp(app, env) {
  const { origin, projectId, config } = trainerOtpConfig(env);
  const options = { origin };
  if (config) {
    let ready;
    async function prepareIdentity() {
      const credential = otpCredential(env, projectId);
      await credential.getAccessToken();
      const firebase = initializeApp({ projectId, credential }, 'trainer-otp');
      return { credential, issue: trainerTokenIssuer(getAuth(firebase), getFirestore(firebase)) };
    }
    options.checkIdentity = async () => {
      // Share concurrent startup, but allow a missing local file to be added without restarting.
      if (!ready) {
        ready = prepareIdentity().catch(error => {
          ready = undefined;
          throw error;
        });
        await ready;
        return;
      }
      await (await ready).credential.getAccessToken();
    };
    options.issue = async (phone, purpose) => (await ready).issue(phone, purpose);
    options.deliver = (phone, code) => sendMobiComm(config, phone, code);
  }
  app.use('/api/trainer-otp', trainerOtpRoutes(options));
}
