import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { dbNodes } from './firestoreSchema.js';
import { careerApplication } from './careerApplications.js';

export async function requestResumeChange(db, student, instructions) {
  const feedback = instructions.trim();
  if (!feedback) throw new Error('Enter the changes the student should make.');
  const ref = doc(db, dbNodes.careerApplications, student.id);
  await runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists()) throw new Error('This application is no longer available.');
    const latest = careerApplication({ ...snapshot.data(), id: snapshot.id });
    if (latest.resume.fileUrl !== student.resume.fileUrl || latest.feedback !== student.feedback ||
        latest.status !== student.status || latest.resume.fileName !== student.resume.fileName) {
      throw new Error('The application changed. Cancel and review the latest submission first.');
    }
    tx.update(ref, { status: 'NEEDS_MODIFICATION', adminFeedback: feedback, updatedAt: serverTimestamp() });
  });
}
