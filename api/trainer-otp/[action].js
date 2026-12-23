import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { createHash } from 'node:crypto';
import process from 'node:process';
import { hostedLogin, privateStore } from '../../server/hostedTrainerOtp.js';
import { sendMobiComm, trainerTokenIssuer } from '../../server/trainerOtp.js';

let login;
function setup() {
  const env = process.env;
  const { phone, username, key, sender, secret } = JSON.parse(env.TRAINER_SMS_CONFIG);
  const account = JSON.parse(env.TRAINER_FIREBASE_ADMIN);
  if (account.project_id !== 'bharatam-f3cd7' || !/^\+91[6-9]\d{9}$/.test(phone) ||
      !username || !key || !sender || !secret ||
      createHash('sha256').update(phone).digest('hex') !== env.VITE_TRAINER_SMS_DIGEST) {
    throw Error('Invalid configuration');
  }
  const credential = cert(account);
  const app = initializeApp({ projectId: account.project_id, credential }, 'hosted-trainer');
  return hostedLogin({
    phone, secret, store: privateStore(credential),
    deliver: (number, code) => sendMobiComm({ username, key, sender }, number, code),
    issue: trainerTokenIssuer(getAuth(app), getFirestore(app))
  });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST' || req.headers.origin !== 'https://bhartam.vercel.app' ||
      !/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) {
    return res.status(403).json({ code: 'trainer/otp-origin' });
  }
  // Opt in only after private storage has been approved and verified.
  if (process.env.TRAINER_SMS_ENABLED !== 'true') {
    return res.status(503).json({ code: 'trainer/otp-paused' });
  }
  try {
    login ??= setup();
    const result = await login(req.query.action, req.body ?? {});
    return res.status(result.status).json(result.body);
  } catch (error) {
    if (error.publicCode) return res.status(error.status).json({ code: error.publicCode });
    const known = ['Cannot confirm database privacy', 'Private storage required', 'Storage unavailable', 'Concurrent requests'];
    const reason = error.cause?.code || error.code || error.name;
    console.error('Trainer OTP failure', known.includes(error.message) ? error.message :
      (login ? 'Provider unavailable' : 'Configuration unavailable'),
      /^[a-zA-Z_/-]{2,40}$/.test(reason) ? reason : 'unknown');
    return res.status(503).json({ code: login ? 'trainer/otp-service' : 'trainer/otp-config' });
  }
}
