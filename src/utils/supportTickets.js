import { dbNodes } from './firestoreSchema.js';
import { collection, doc, onSnapshot, query, runTransaction, serverTimestamp, where } from 'firebase/firestore';

function time(value) {
  if (value?.seconds != null) return value.seconds * 1000 + Math.floor((value.nanoseconds || 0) / 1e6);
  return new Date(value || 0).getTime() || 0;
}

export function supportTicket(id, data) {
  const status = ['pending', 'answered', 'solved'].includes(data.status)
    ? data.status : data.answer ? 'answered' : 'pending';
  return {
    ...data, id, status,
    createdAt: time(data.createdAt),
    answeredAt: time(data.answeredAt),
    updatedAt: time(data.updatedAt) || time(data.answeredAt) || time(data.createdAt)
  };
}

export function filterTickets(tickets, filter, search) {
  const term = search.trim().toLowerCase();
  return tickets.filter(t => (filter === 'all' || filter === t.status) &&
    (!term || [t.id, t.studentName, t.studentContact, t.question].some(value =>
      String(value ?? '').toLowerCase().includes(term))));
}

export function watchSupport(db, uid, admin, receive, failed) {
  const source = collection(db, dbNodes.tickets);
  const scope = admin ? source : query(source, where('studentId', '==', uid));
  return onSnapshot(scope, snapshot => {
    const tickets = snapshot.docs.map(d => supportTicket(d.id, d.data({ serverTimestamps: 'estimate' })));
    receive(tickets.sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id)));
  }, failed);
}

export async function changeTicket(db, ticket, action, reply = '', author = '') {
  const ref = doc(db, dbNodes.tickets, ticket.id);
  return runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw Error('This ticket is no longer available.');
    const current = supportTicket(snap.id, snap.data());
    if (current.status !== ticket.status || current.answer !== ticket.answer || current.updatedAt !== ticket.updatedAt) {
      throw Error('This ticket changed. Review the latest update and try again.');
    }
    const updatedAt = serverTimestamp();
    if (action === 'answer' && current.status !== 'solved' && reply.trim()) {
      tx.update(ref, { answer: reply.trim(), answeredBy: author || 'Support Team', answeredAt: updatedAt, updatedAt, status: 'answered' });
    } else if (action === 'solve' && current.status !== 'solved') {
      tx.update(ref, { status: 'solved', updatedAt });
    } else if (action === 'reopen' && current.status === 'solved') {
      tx.update(ref, { status: 'pending', updatedAt });
    } else {
      throw Error('This action is no longer available.');
    }
  });
}
