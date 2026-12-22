import { addDoc, collection, onSnapshot, orderBy, query, serverTimestamp } from 'firebase/firestore';
import { dbNodes } from './firestoreSchema.js';

function thread(db, studentId) {
  if (!studentId || studentId.includes('/')) throw Error('Invalid student ID');
  return collection(db, dbNodes.careerApplications, studentId, 'messages');
}

export function watchCareerMessages(db, studentId, receive, failed) {
  return onSnapshot(query(thread(db, studentId), orderBy('createdAt', 'asc')), { includeMetadataChanges: true }, snapshot => {
    receive(snapshot.docs.map(doc => ({
      ...doc.data({ serverTimestamps: 'estimate' }), id: doc.id, pending: doc.metadata.hasPendingWrites
    })));
  }, failed);
}

export async function sendCareerMessage(db, studentId, user, text) {
  const message = text.trim();
  if (!message) throw Error('Enter a message.');
  const role = user?.role?.trim().toLowerCase();
  const admin = user?.isSuperAdmin === true || ['superadmin', 'super_admin'].includes(role);
  if (!user?.uid || user.isBlocked || (!admin && !['trainer', 'staff'].includes(role))) {
    throw Error('Chat access denied.');
  }
  return addDoc(thread(db, studentId), {
    senderId: user.uid,
    senderName: user.fullName?.trim() || user.name?.trim() || (admin ? 'Admin' : 'Trainer'),
    senderRole: admin ? 'admin' : 'trainer',
    message,
    createdAt: serverTimestamp()
  });
}
