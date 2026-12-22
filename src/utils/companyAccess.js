import { dbNodes } from './firestoreSchema.js';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  connectAuthEmulator, createUserWithEmailAndPassword, deleteUser,
  initializeAuth, inMemoryPersistence
} from 'firebase/auth';
import { deleteField, doc, getDocFromServer, runTransaction } from 'firebase/firestore';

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
  const snapshot = await getDocFromServer(doc(db, dbNodes.companies, profile.companyId));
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

function partnerError(message) {
  throw Object.assign(new Error(message), { code: 'company/validation' });
}

// A secondary, in-memory Auth instance leaves the administrator signed in.
export async function savePartner(auth, db, form, existing) {
  const email = form.email?.trim().toLowerCase();
  const name = form.name?.trim();
  if (!email || !name) partnerError('Company name and email are required.');
  if (!existing?.authUid && (!form.password || form.password.length < 8)) {
    partnerError('Use at least eight characters for the company password.');
  }
  await auth.authStateReady();
  const admin = auth.currentUser;
  if (!admin || admin.isAnonymous) partnerError('Sign in again as an administrator before saving this company.');
  const profile = (await getDocFromServer(doc(db, dbNodes.users, admin.uid))).data();
  if (!profile || profile.isBlocked || auth.currentUser?.uid !== admin.uid ||
      !(['superadmin', 'super_admin'].includes(profile.role) || profile.isSuperAdmin === true)) {
    partnerError('An active Super Admin account is required to save this company.');
  }
  const companyId = existing?.id || 'comp-' + crypto.randomUUID();
  const ref = doc(db, dbNodes.companies, companyId);
  const company = {
    ...form, email, name, id: companyId, website: form.website?.trim() || '',
    updatedAt: new Date().toISOString()
  };
  // Editing the contact details must not reactivate an inactive company.
  if (!existing?.authUid && !existing?.status) company.status = form.status || 'Active';
  delete company.password;
  delete company.authUid;
  // Only the dedicated access controls may change an existing company's status.
  if (existing) {
    delete company.status;
    delete company.isBlocked;
  }
  const stale = 'Company login details changed. Reopen the company before saving.';
  if (existing?.authUid) {
    if (email !== existing.email?.trim().toLowerCase()) partnerError('Linked login email cannot change here.');
    const userRef = doc(db, dbNodes.users, existing.authUid);
    await runTransaction(db, async tx => {
      const current = (await tx.get(ref)).data();
      const linked = (await tx.get(userRef)).data();
      if (current?.authUid !== existing.authUid || current.email?.trim().toLowerCase() !== email ||
          linked?.companyId !== companyId || linked.uid !== existing.authUid ||
          !['company', 'recruiter'].includes(linked.role)) partnerError(stale);
      tx.update(ref, { ...company, password: deleteField() });
      if (current.name !== name && linked.fullName === current.name) {
        tx.update(userRef, { fullName: name });
      }
    });
    return companyId;
  }
  const secondary = initializeApp(auth.app.options, 'partner-' + crypto.randomUUID());
  try {
    const signup = initializeAuth(secondary, { persistence: inMemoryPersistence });
    if (auth.emulatorConfig) {
      const { host, port } = auth.emulatorConfig;
      connectAuthEmulator(signup, 'http://' + host + ':' + port, { disableWarnings: true });
    }
    const { user } = await createUserWithEmailAndPassword(signup, email, form.password);
    const link = { ...company, authUid: user.uid };
    try {
      await runTransaction(db, async tx => {
        if (auth.currentUser?.uid !== admin.uid) partnerError(stale);
        const current = (await tx.get(ref)).data();
        if (existing) {
          if (!current || current.authUid) partnerError(stale);
          if (!current.status) link.status = 'Active';
          else delete link.status;
          tx.update(ref, { ...link, password: deleteField() });
        } else {
          if (current) partnerError(stale);
          tx.set(ref, link);
        }
        tx.set(doc(db, dbNodes.users, user.uid), {
          uid: user.uid, companyId, role: 'company', email, fullName: name, isBlocked: false
        });
      });
      return companyId;
    } catch (error) {
      if (['company/validation', 'permission-denied', 'not-found', 'already-exists', 'invalid-argument'].includes(error.code)) {
        await deleteUser(user);
      }
      throw error;
    }
  } finally {
    await deleteApp(secondary);
  }
}
