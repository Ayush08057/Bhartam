import { initializeApp, deleteApp } from 'firebase/app';
import {
  connectAuthEmulator, createUserWithEmailAndPassword, deleteUser,
  initializeAuth, inMemoryPersistence
} from 'firebase/auth';
import { deleteField, doc, getDocFromServer, writeBatch } from 'firebase/firestore';

export function publicCompany(snapshot) {
  const company = { ...snapshot.data(), id: snapshot.id };
  delete company.password;
  return company;
}

export async function recruiterProfile(auth, db, profile) {
  const identity = auth.currentUser;
  if (!identity?.email || identity.isAnonymous || profile.uid !== identity.uid ||
      typeof profile.companyId !== 'string' || !profile.companyId || profile.companyId.includes('/') || profile.isBlocked ||
      !['company', 'recruiter'].includes(profile.role)) throw new Error('Company access required');
  const snapshot = await getDocFromServer(doc(db, 'bharatam_partner_companies', profile.companyId));
  const company = publicCompany(snapshot);
  if (!snapshot.exists() || Object.hasOwn(snapshot.data(), 'password') || company.authUid !== identity.uid ||
      company.email?.toLowerCase() !== identity.email.toLowerCase() ||
      company.isBlocked || company.status !== 'Active' || auth.currentUser?.uid !== identity.uid) {
    throw new Error('Active company link required');
  }
  return {
    uid: identity.uid, companyId: company.id, role: profile.role,
    name: company.name, fullName: company.contactPerson || company.name,
    email: identity.email, industry: company.industry, companyData: company
  };
}

// A secondary, in-memory Auth instance leaves the administrator signed in.
export async function savePartner(auth, db, form, existing) {
  const email = form.email.trim().toLowerCase();
  const name = form.name.trim();
  if (!email || !name) throw new Error('Company name and email are required.');
  const admin = auth.currentUser;
  if (!admin || admin.isAnonymous) throw new Error('Administrator sign-in required');
  const profile = (await getDocFromServer(doc(db, 'bharatam_users', admin.uid))).data();
  if (!profile || profile.isBlocked || auth.currentUser?.uid !== admin.uid ||
      !(['superadmin', 'super_admin'].includes(profile.role) || profile.isSuperAdmin === true)) {
    throw new Error('Administrator access required');
  }
  const companyId = existing?.id || 'comp-' + crypto.randomUUID();
  const ref = doc(db, 'bharatam_partner_companies', companyId);
  const company = {
    ...form, email, name, id: companyId, website: form.website?.trim() || '',
    updatedAt: new Date().toISOString(), status: form.status || 'Active'
  };
  delete company.password;
  delete company.authUid;
  const batch = writeBatch(db);
  if (existing?.authUid) {
    if (email !== existing.email.toLowerCase()) throw new Error('Linked login email cannot change here.');
    batch.update(ref, { ...company, password: deleteField() });
    await batch.commit();
    return companyId;
  }
  if (!form.password || form.password.length < 8) throw new Error('Use at least eight characters.');
  const secondary = initializeApp(auth.app.options, 'partner-' + crypto.randomUUID());
  try {
    const signup = initializeAuth(secondary, { persistence: inMemoryPersistence });
    if (auth.emulatorConfig) {
      const { host, port } = auth.emulatorConfig;
      connectAuthEmulator(signup, 'http://' + host + ':' + port, { disableWarnings: true });
    }
    const { user } = await createUserWithEmailAndPassword(signup, email, form.password);
    const link = { ...company, authUid: user.uid };
    if (existing) batch.update(ref, { ...link, password: deleteField() });
    else batch.set(ref, link);
    batch.set(doc(db, 'bharatam_users', user.uid), {
      uid: user.uid, companyId, role: 'company', email, fullName: name, isBlocked: false
    });
    try {
      await batch.commit();
      return companyId;
    } catch (error) {
      if (['permission-denied', 'not-found', 'already-exists', 'invalid-argument'].includes(error.code)) {
        await deleteUser(user);
      }
      throw error;
    }
  } finally {
    await deleteApp(secondary);
  }
}
