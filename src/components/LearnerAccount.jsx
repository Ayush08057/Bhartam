import { useEffect, useState } from 'react';
import { collection, onSnapshot, or, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { groupEnrollments, materialUrl } from '../utils/courseAccess';
import { displayDate } from '../utils/displayData';

function Materials({ courseId }) {
  const [files, setFiles] = useState({});
  useEffect(() => {
    const stops = ['videos', 'pdfs'].map(kind => {
      const source = collection(db, 'bharatam_courses', courseId, kind);
      const approved = or(where('approvalStatus', '==', 'approved'), where('status', '==', 'active'));
      return onSnapshot(query(source, approved), snapshot => {
        const rows = snapshot.docs.map(d => ({ ...d.data(), id: d.id }))
          .sort((a, b) => (a.order || 0) - (b.order || 0))
          .map(item => ({ ...item, href: materialUrl(item) })).filter(item => item.href);
        setFiles(prev => ({ ...prev, [kind]: rows }));
      }, () => setFiles(prev => ({ ...prev, [kind]: null })));
    });
    return () => stops.forEach(stop => stop());
  }, [courseId]);
  return ['videos', 'pdfs'].map(kind => {
    const items = files[kind];
    if (!items) return <p key={kind}>{items === null ? 'Unable to load' : 'Loading'} {kind}.</p>;
    if (!items.length) return <p key={kind}>No published {kind} available.</p>;
    return items.map(item => (
      <a key={kind + item.id} className="block text-orange-600 underline break-words"
        href={item.href} target="_blank" rel="noopener noreferrer">
        {item.fileName || item.title || (kind === 'videos' ? 'Watch video' : 'Open PDF')}
      </a>
    ));
  });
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
        {state === 'Active' && selected === id && <Materials key={id} courseId={id} />}
      </div>
    ))}
  </div>;
}
