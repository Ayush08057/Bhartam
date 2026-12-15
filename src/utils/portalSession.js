import { signOut } from 'firebase/auth';
import { doc, getDocFromServer } from 'firebase/firestore';
import { loadTrainer } from './trainerAuth.js';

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

export async function adminProfile(auth, db) {
  await auth.authStateReady();
  const identity = auth.currentUser;
  if (!identity || identity.isAnonymous) throw new Error('Administrator sign-in required');
  const snapshot = await getDocFromServer(doc(db, 'bharatam_users', identity.uid));
  const session = portalSession({ ...snapshot.data(), uid: identity.uid });
  if (session?.page !== 'admin_dashboard' || auth.currentUser?.uid !== identity.uid) {
    throw new Error('Administrator profile required');
  }
  return session.user;
}

export function saveSession(user) {
  sessionStorage.setItem(key, JSON.stringify(user));
}

export async function restoreSession(auth, db) {
  try {
    const session = portalSession(JSON.parse(sessionStorage.getItem(key)));
    if (!session) return null;
    if (session.page === 'admin_dashboard' || session.page === 'staff_portal') {
      const verified = session.page === 'admin_dashboard'
        ? await adminProfile(auth, db) : await loadTrainer(auth, db);
      if (session.user.uid !== verified.uid) return null;
      return portalSession(verified);
    }
    return session;
  } catch {
    return null;
  }
}

export async function endSession(auth) {
  sessionStorage.removeItem(key);
  localStorage.removeItem(key);
  if (auth) await signOut(auth);
}
