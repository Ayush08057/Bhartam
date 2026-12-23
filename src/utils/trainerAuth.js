import { dbNodes } from './firestoreSchema.js';
import { signOut } from 'firebase/auth';
import { doc, getDocFromServer, runTransaction, serverTimestamp } from 'firebase/firestore';

const messages = {
  'trainer/app-only': 'Students register and sign in through the mobile app.',
  'trainer/phone': 'Enter a valid 10-digit Indian mobile number.',
  'trainer/name': 'Please enter your full name.',
  'trainer/missing': 'No trainer profile is linked to this number. New trainers can sign up. If you already have courses, contact your administrator to link your original account.',
  'trainer/access': 'This account cannot use trainer login. Please contact your administrator.',
  'trainer/link-required': 'An existing profile needs to be linked by your administrator before you can sign in.',
  'trainer/otp-config': 'Phone verification is not configured on the server. Contact your administrator.',
  'trainer/otp-paused': 'SMS verification for this trainer is currently paused. Contact your administrator.',
  'trainer/otp-identity': 'The sign-in service is unavailable. Ask your administrator to check Firebase Admin access.',
  'trainer/otp-origin': 'This website is not authorized for phone verification.',
  'trainer/otp-service': 'The phone login service is unavailable. Please try again later.',
  'trainer/otp-delivery': 'The SMS service could not send your code. Please try again later.',
  'auth/invalid-verification-code': 'Incorrect OTP. Check the code and try again.',
  'auth/code-expired': 'This code has expired. Request another OTP.',
  'auth/session-expired': 'This code has expired. Request another OTP.',
  'auth/invalid-phone-number': 'Check the mobile number and try again.',
  'auth/too-many-requests': 'Too many attempts. Please wait before trying again.',
  'auth/user-disabled': 'This account is disabled. Contact your administrator.',
  'auth/network-request-failed': 'Check your connection and try again.',
  'auth/quota-exceeded': 'SMS delivery is temporarily unavailable. Please try later.',
  'auth/captcha-check-failed': 'Phone verification failed. Refresh the page and try again.',
  'auth/unauthorized-domain': 'This website needs authorization in Firebase Authentication.',
  'auth/billing-not-enabled': 'SMS billing is unavailable. Contact the administrator.',
  'auth/operation-not-allowed': 'Phone sign-in is unavailable. Contact the administrator.',
  'permission-denied': 'Unable to access your trainer profile. Contact your administrator.',
  unavailable: 'Unable to reach the account service. Check your connection and try again.'
};

function fail(code) {
  throw Object.assign(new Error(messages[code]), { code });
}

export function phoneError(error) {
  return messages[error?.code] || 'Phone verification could not be completed. Please try again.';
}

export function indianPhone(number) {
  if (number === '9999999999') fail('trainer/app-only');
  if (!/^[6-9]\d{9}$/.test(number)) fail('trainer/phone');
  return '+91' + number;
}

function requirePhone(identity) {
  if (!identity?.uid || identity.isAnonymous || !/^\+91[6-9]\d{9}$/.test(identity.phoneNumber)) {
    fail('trainer/access');
  }
  if (identity.phoneNumber === '+919999999999') fail('trainer/app-only');
  return identity.phoneNumber.slice(3);
}

function trainerFrom(snapshot, identity) {
  const phone = requirePhone(identity);
  if (!snapshot.exists()) fail('trainer/missing');
  const data = snapshot.data();
  const role = String(data.role).trim().toLowerCase();
  if (['student', 'learner'].includes(role)) fail('trainer/app-only');
  if (snapshot.id !== identity.uid || (data.uid && data.uid !== identity.uid) ||
      data.isBlocked || data.blocked === true || data.isSuperAdmin || !['trainer', 'staff'].includes(role) ||
      data.registrationCompleted === false || data.profileCompleted === false ||
      ['inactive', 'blocked', 'suspended'].includes(String(data.status).trim().toLowerCase()) ||
      ![phone, identity.phoneNumber].includes(String(data.phoneNumber))) fail('trainer/access');
  return { ...data, uid: identity.uid, role, fullName: data.fullName || data.name };
}

export async function loadTrainer(auth, db) {
  await auth.authStateReady();
  const identity = auth.currentUser;
  requirePhone(identity);
  const snapshot = await getDocFromServer(doc(db, dbNodes.users, identity.uid));
  if (auth.currentUser?.uid !== identity.uid) fail('trainer/access');
  return trainerFrom(snapshot, identity);
}

// A confirmed phone identity may open its own existing profile, never overwrite it.
export async function finishTrainerLogin(auth, db, confirmation, code, registrationName) {
  if (!/^\d{6}$/.test(code)) fail('auth/invalid-verification-code');
  const { user } = await confirmation.confirm(code);
  try {
    const phoneNumber = requirePhone(user);
    if (auth.currentUser?.uid !== user.uid) fail('trainer/access');
    if (registrationName !== undefined) {
      const fullName = registrationName.trim();
      if (!fullName) fail('trainer/name');
      const ref = doc(db, dbNodes.users, user.uid);
      await runTransaction(db, async transaction => {
        const existing = await transaction.get(ref);
        if (existing.exists()) {
          trainerFrom(existing, user);
          return;
        }
        transaction.set(ref, {
          uid: user.uid, fullName, name: fullName, phoneNumber, role: 'trainer',
          isBlocked: false, preferredLanguage: 'en', profileImageUrl: '', createdAt: serverTimestamp()
        });
      });
    }
    return await loadTrainer(auth, db);
  } catch (error) {
    if (auth.currentUser?.uid === user.uid) await signOut(auth);
    throw error;
  }
}
