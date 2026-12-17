import { useEffect, useState } from 'react';
import { arrayRemove, arrayUnion, collection, doc, onSnapshot, or, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { groupEnrollments, lessonProgress, materialUrl } from '../utils/courseAccess';
import { displayDate } from '../utils/displayData';
import CoursePractice from './CoursePractice';
import CourseCertificate from './CourseCertificate';

function Materials({ courseId, uid, enrollmentId }) {
  const [files, setFiles] = useState({});
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const ref = doc(db, 'learning_progress', uid, 'courses', courseId);
  function save(fields) {
    setError('');
    return setDoc(ref, { ...fields, enrollmentId, updatedAt: serverTimestamp() }, { merge: true })
      .catch(() => setError('Progress could not be saved. Check your connection and enrollment.'));
  }
  useEffect(() => {
    const target = doc(db, 'learning_progress', uid, 'courses', courseId);
    let closed = false;
    let stop;
    setDoc(target, { enrollmentId, updatedAt: serverTimestamp() }, { merge: true }).then(() => {
      if (closed) return;
      stop = onSnapshot(target, snap => setProgress(snap.data()), () => {
        setError('Progress unavailable. Reopen your materials.');
        setProgress(null);
      });
    }).catch(() => {
      if (!closed) setError('Unable to verify enrollment. Reopen your materials or contact support.');
    });
    return () => { closed = true; stop?.(); };
  }, [uid, courseId, enrollmentId]);
  const ready = Boolean(progress);
  useEffect(() => {
    if (!ready) return;
    const stops = ['videos', 'pdfs'].map(kind => {
      const source = collection(db, 'bharatam_courses', courseId, kind);
      const approved = or(where('approvalStatus', '==', 'approved'), where('status', '==', 'active'));
      return onSnapshot(query(source, approved), snapshot => {
        const rows = snapshot.docs.map(d => ({ ...d.data(), id: d.id }))
          .sort((a, b) => (a.order || 0) - (b.order || 0))
          .map(item => ({ ...item, key: kind + '/' + item.id, href: materialUrl(item) })).filter(item => item.href);
        setFiles(prev => ({ ...prev, [kind]: rows }));
      }, () => setFiles(prev => ({ ...prev, [kind]: null })));
    });
    return () => stops.forEach(stop => stop());
  }, [courseId, ready]);
  if (!ready) return <p>{error || 'Checking enrollment…'}</p>;
  const lessons = [...(files.videos || []), ...(files.pdfs || [])];
  const { completed, resume, done } = lessonProgress(lessons, progress);
  const title = item => item.fileName || item.title || (item.key.startsWith('videos/') ? 'Watch video' : 'Open PDF');
  const link = (item, label) => (
    <a className="block text-orange-600 underline break-words" href={item.href}
      onClick={() => save({ lastOpened: item.key })} target="_blank" rel="noopener noreferrer">{label}</a>
  );
  return <>
    {error && <p role="alert">{error}</p>}
    {files.videos && files.pdfs && lessons.length > 0 && <>
      <p>{completed} of {lessons.length} completed</p>
      {resume && (progress.lastOpened || completed > 0) && link(resume, 'Resume · ' + title(resume))}
    </>}
    {['videos', 'pdfs'].map(kind => {
    const items = files[kind];
    if (!items) return <p key={kind}>{items === null ? 'Unable to load' : 'Loading'} {kind}.</p>;
    if (!items.length) return <p key={kind}>No published {kind} available.</p>;
    return items.map(item => (
      <div key={item.key} className="mt-2">
        {link(item, title(item))}
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={done.has(item.key)} aria-label={'Completed ' + title(item)}
            onChange={e => save({ completed: e.target.checked ? arrayUnion(item.key) : arrayRemove(item.key) })} />
          {done.has(item.key) ? 'Completed' : 'Mark complete'}
        </label>
      </div>
    ));
    })}
  </>;
}

export default function LearnerAccount({ uid, courses, billing }) {
  const [history, setHistory] = useState({});
  const [selected, setSelected] = useState(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10000);
    const sources = billing ? ['enrollments', 'purchases', 'orders', 'payments'] : ['enrollments'];
    const stops = sources.map(name =>
      onSnapshot(query(collection(db, name), where('userId', '==', uid)), snapshot => {
        const rows = snapshot.docs.map(d => ({ ...d.data(), id: d.id }));
        setHistory(prev => ({ ...prev, [name]: rows }));
      }, () => setHistory(prev => ({ ...prev, [name]: null }))));
    return () => {
      clearInterval(timer);
      stops.forEach(stop => stop());
    };
  }, [uid, billing]);

  if (history.enrollments === undefined) return <p>Loading your account…</p>;
  if (history.enrollments === null) return <p>Enrollment records are unavailable. Please try again later.</p>;
  const groups = groupEnrollments(history.enrollments, courses, now);
  const purchases = new Map();
  for (const source of ['purchases', 'payments', 'orders']) {
    for (const row of history[source] || []) {
      const ref = row.orderId || row.paymentId || row.transactionId || row.id;
      if (!purchases.has(ref)) purchases.set(ref, row);
    }
  }
  if (billing) {
    const missing = ['orders', 'purchases', 'payments'].filter(name => history[name] === null);
    return <div className="space-y-3 break-words">
      {missing.length > 0 && <p>Unavailable records — {missing.join(', ')}</p>}
      {!purchases.size && !missing.length && <p>{Object.keys(history).length < 4 ? 'Loading payments…' : 'No payment records found.'}</p>}
      {[...purchases].map(([ref, row]) => {
        const id = row.courseId || row.course_id;
        const enrollment = id && groups.find(group => group.id === id);
        const amount = row.amount ?? row.price ?? row.totalAmount ?? row.paymentAmount ?? row.paidAmount ?? row.amountPaid;
        return <div key={ref}>
          <strong>{enrollment?.title || courses.find(c => c.id === id)?.title || row.courseTitle || 'Course purchase'}</strong>
          <p>Reference — {ref}</p>
          <p>{amount != null && '₹' + amount + ' · '}{row.status || 'Status unavailable'}</p>
          <p>Enrollment — {enrollment?.state || 'No matching enrollment'}</p>
        </div>;
      })}
    </div>;
  }
  if (!groups.length) return <p>No enrollments found. Check My Orders &amp; Payments if you recently purchased a course.</p>;
  return <div className="space-y-3">
    {groups.map(({ id, title, state, row }) => (
      <div key={row.id}>
        <strong>{title}</strong>
        <p>{state} · {displayDate(row.enrolledAt ?? row.createdAt)}</p>
        {state === 'Active' && <button className="text-orange-600 font-bold" onClick={() => {
          setNow(Date.now());
          setSelected(selected === id ? null : id);
        }}>{selected === id ? 'Hide materials' : 'View materials'}</button>}
        {state === 'Active' && selected === id && <Materials key={row.id} courseId={id} uid={uid} enrollmentId={row.id} />}
        {state === 'Active' && selected === id && (
          <CoursePractice key={'practice-' + row.id} uid={uid} courseId={id} enrollmentId={row.id}
            assessment={courses.find(c => c.id === id)?.assessment} />
        )}
        {import.meta.env.VITE_CERTIFICATES_ENABLED === 'true' && state === 'Active' && selected === id &&
          <CourseCertificate key={'final-' + row.id} courseId={id} enrollmentId={row.id} />}
      </div>
    ))}
  </div>;
}
