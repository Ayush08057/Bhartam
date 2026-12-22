import { dbNodes } from '../utils/firestoreSchema.js';
import { useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { collection, doc, onSnapshot, query, runTransaction, where } from 'firebase/firestore';
import { db } from '../firebase';
import { notificationFeed } from '../utils/notifications';

export default function NotificationBell({ uid, admin = false, courses, sales, withdrawals, tickets, navigate }) {
  const dialog = useRef(null);
  const [seen, setSeen] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    const state = doc(db, dbNodes.notifications, uid);
    const failed = () => setError('Some updates could not be loaded.');
    const list = (source, update) => onSnapshot(source, snapshot =>
      update(snapshot.docs.map(d => ({ ...d.data(), id: d.id }))), failed);
    const stops = [
      onSnapshot(state, snapshot => setSeen(snapshot.data()?.seen || []), failed),
      list(query(collection(db, dbNodes.enrollments), where('userId', '==', uid)), setEnrollments),
      list(collection(state, 'certificates'), setCertificates)
    ];
    return () => stops.forEach(stop => stop());
  }, [uid]);
  const events = notificationFeed({ admin, courses, sales, withdrawals, enrollments, certificates, tickets });
  const unread = events.filter(e => !seen.includes(e.key)).length;
  function mark(keys) {
    if (keys.every(key => seen.includes(key))) return;
    const ref = doc(db, dbNodes.notifications, uid);
    runTransaction(db, async tx => {
      const current = (await tx.get(ref)).data()?.seen || [];
      if (keys.every(key => current.includes(key))) return;
      tx.set(ref, { seen: [...new Set([...keys, ...current])].slice(0, 100) });
    })
      .catch(() => setError('Read status could not be saved.'));
  }
  function open(event) {
    mark([event.key]);
    dialog.current.close();
    if (event.target === 'learning') window.dispatchEvent(new Event('bharatam:enrollments'));
    else if (event.target === 'support' && !admin) {
      window.dispatchEvent(new CustomEvent('bharatam:support', { detail: event.ticketId }));
    } else navigate(event.target, event.ticketId);
  }
  return <>
    <button type="button" aria-label={'Notifications, ' + unread + ' unread'} title="Notifications"
      onClick={() => dialog.current.showModal()} className="relative p-2 text-slate-600 hover:text-orange-600">
      <Bell size={20} />
      {unread > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-orange-600 px-1 text-[10px] text-white">{unread}</span>}
    </button>
    <dialog ref={dialog} aria-label="Notifications" className="m-auto w-96 max-w-[94vw] max-h-[75vh] rounded-2xl bg-white p-5 shadow-xl backdrop:bg-black/30">
      <div className="flex items-center gap-3 mb-3">
        <h3 className="mr-auto font-bold text-slate-900">Notifications</h3>
        {unread > 0 && <button type="button" className="text-xs text-orange-700" onClick={() => mark(events.map(e => e.key))}>Mark all read</button>}
        <button type="button" aria-label="Close notifications" onClick={() => dialog.current.close()}><X size={18} /></button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!events.length && !error && <p>No recent updates.</p>}
      {events.map(event => {
        const content = <>
          <strong className={seen.includes(event.key) ? 'text-slate-600' : 'text-orange-700'}>{event.title}</strong>
          <span className="block text-slate-700 break-words">{event.detail}</span>
          <small className="text-slate-500">{new Date(event.time).toLocaleString('en-IN')}</small>
        </>;
        const style = 'block w-full text-left text-sm py-3 border-t border-slate-100';
        return event.certificateId
          ? <a key={event.key} className={style} href={'/api/certificates/verify/' + event.certificateId}
              target="_blank" rel="noopener noreferrer" onClick={() => mark([event.key])}>{content}</a>
          : <button key={event.key} type="button" className={style} onClick={() => open(event)}>{content}</button>;
      })}
    </dialog>
  </>;
}
