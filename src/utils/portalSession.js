import { dbNodes } from './firestoreSchema.js';
import { signOut } from 'firebase/auth';
import { doc, getDocFromServer } from 'firebase/firestore';
import { loadTrainer } from './trainerAuth.js';
import { recruiterProfile } from './companyAccess.js';

const key = 'eLearningUser';
const routes = new Map([
  ['trainer', 'staff_portal'], ['staff', 'staff_portal'],
  ['admin', 'admin_dashboard'], ['superadmin', 'admin_dashboard'],
  ['super_admin', 'admin_dashboard'], ['company', 'company_portal'],
  ['recruiter', 'company_portal']
]);

export function portalSession(profile) {
  const role = String(profile?.role || '').trim().toLowerCase();
  const page = routes.get(role);
  if (!page || profile.isBlocked || profile.companyData?.isBlocked ||
      typeof profile.uid !== 'string' || !profile.uid.trim()) return null;
  const user = { ...profile, role };
  delete user.password;
  if (profile.companyData) {
    user.companyData = { ...profile.companyData };
    delete user.companyData.password;
  }
  return { page, user };
}

async function resolveEmailProfile(auth, db, allowCompany) {
  await auth.authStateReady();
  const identity = auth.currentUser;
  if (!identity || identity.isAnonymous) throw new Error('Administrator sign-in required');
  const snapshot = await getDocFromServer(doc(db, dbNodes.users, identity.uid));
  const profile = snapshot.data();
  if (!profile) throw Object.assign(new Error('Profile missing'), { code: 'portal/missing' });
  if (profile.isBlocked) throw Object.assign(new Error('Profile blocked'), { code: 'portal/blocked' });
  if (profile.uid != null && profile.uid !== identity.uid) throw new Error('Profile link mismatch');
  const session = portalSession({ ...profile, uid: identity.uid });
  if (allowCompany && session?.page === 'company_portal') {
    if (profile.uid !== identity.uid) throw new Error('Company profile mismatch');
    return recruiterProfile(auth, db, session.user);
  }
  const authorized = ['superadmin', 'super_admin'].includes(profile.role) || profile.isSuperAdmin === true;
  if (!authorized || session?.page !== 'admin_dashboard' || auth.currentUser?.uid !== identity.uid) {
    throw new Error('Administrator profile required');
  }
  return session.user;
}

export function emailProfile(auth, db) {
  return resolveEmailProfile(auth, db, true);
}

export function adminProfile(auth, db) {
  return resolveEmailProfile(auth, db, false);
}

export function saveSession(user) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ uid: user.uid, role: user.role }));
    return true;
  } catch { return false; }
}

export function clearSessionHint() {
  try { sessionStorage.removeItem(key); } catch { /* Browser storage may be restricted. */ }
}

export async function restoreSession(auth, db) {
  try {
    const session = portalSession(JSON.parse(sessionStorage.getItem(key)));
    if (!session) return null;
    const verified = session.page === 'staff_portal'
      ? await loadTrainer(auth, db) : await emailProfile(auth, db);
    const current = portalSession(verified);
    return current?.page === session.page && session.user.uid === verified.uid ? current : null;
  } catch (error) {
    if (['unavailable', 'auth/network-request-failed', 'deadline-exceeded'].includes(error?.code)) throw error;
    return null;
  }
}

export async function endSession(auth) {
  clearSessionHint();
  try { localStorage.removeItem(key); } catch { /* Always proceed to Firebase sign-out. */ }
  if (auth) await signOut(auth);
}
