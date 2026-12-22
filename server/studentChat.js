import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { otpCredential, sendMobiComm, trainerOtpConfig, trainerOtpRoutes } from './trainerOtp.js';

// Only a server-side, independently confirmed roster can authorize a legacy ID.
export function studentChatIdentity(auth, db, roster) {
  async function checkIdentity(phone, id) {
    if (!Object.hasOwn(roster, id) || roster[id] !== phone ||
        Object.values(roster).filter(n => n === phone).length !== 1) throw Error('Unapproved');
    const [application, profile] = await db.getAll(
      db.collection('careerGuidance').doc(id), db.collection('bharatam_users').doc(id));
    const user = profile.data();
    if (application.data()?.studentId !== id || !['student', 'learner'].includes(user?.role) ||
        user.isBlocked || user.isSuperAdmin || (user.uid && user.uid !== id) ||
        ![phone, phone.slice(3)].includes(String(user.phoneNumber))) throw Error('Profile mismatch');
    const { users } = await auth.getUsers([{ uid: id }, { phoneNumber: phone }]);
    if (users.some(u => u.uid !== id || u.phoneNumber !== phone || u.disabled || u.email ||
      u.multiFactor?.enrolledFactors?.length || Object.keys(u.customClaims || {}).length ||
      u.providerData.some(p => p.providerId !== 'phone'))) throw Error('Identity conflict');
    return users.length > 0;
  }
  return {
    checkIdentity,
    async issue(phone, id) {
      // Called only once the server has consumed a valid SMS challenge.
      if (!await checkIdentity(phone, id)) await auth.createUser({ uid: id, phoneNumber: phone });
      return auth.createCustomToken(id, { careerStudent: true });
    }
  };
}

export function configureStudentChat(app, env) {
  const { projectId, config } = trainerOtpConfig(env);
  let identity;
  if (config && env.CAREER_CHAT_ROSTER) {
    try {
      const roster = JSON.parse(env.CAREER_CHAT_ROSTER);
      const firebase = initializeApp({ projectId, credential: otpCredential(env, projectId) }, 'student-chat');
      identity = studentChatIdentity(getAuth(firebase), getFirestore(firebase), roster);
    } catch { console.error('Student chat configuration unavailable'); }
  }
  app.use('/api/student-chat', trainerOtpRoutes({
    studentChat: true, ...identity,
    deliver: (phone, code) => sendMobiComm(config, phone, code)
  }));
}
