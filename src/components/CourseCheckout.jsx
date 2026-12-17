import { useState } from 'react';
import { auth } from '../firebase';

let loading;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (!loading) loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = resolve;
    script.onerror = () => { loading = null; reject(new Error('Checkout unavailable')); };
    document.head.appendChild(script);
  });
  return loading;
}

export default function CourseCheckout({ courses, uid, onComplete }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function checkout(course) {
    setBusy(true);
    setMessage('');
    try {
      if (auth.currentUser?.uid !== uid) throw Error('Session changed');
      const token = await auth.currentUser.getIdToken();
      const response = await fetch('/api/payments/orders', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ courseId: course.id })
      });
      if (response.status === 409) {
        setMessage('Check My Enrolled Courses before trying another payment.');
        setBusy(false);
        return;
      }
      if (!response.ok) throw Error('Order unavailable');
      const order = await response.json();
      if (order.amount !== Math.round(Number(course.price) * 100)) throw Error('Price changed');
      await loadCheckout();
      if (auth.currentUser?.uid !== uid) throw Error('Session changed');
      new window.Razorpay({
        ...order, name: 'Bharatam', description: course.title,
        modal: { ondismiss: () => setBusy(false) },
        handler: () => {
          setBusy(false);
          if (auth.currentUser?.uid === uid) onComplete();
        }
      }).open();
    } catch {
      setMessage('Checkout unavailable. Refresh your course list and try again.');
      setBusy(false);
    }
  }
  return <>
    {courses.filter(c => Number(c.price) > 0 && c.trainerId !== uid).map(c => (
      <button key={c.id} disabled={busy} onClick={() => checkout(c)}
        className="bg-white hover:bg-orange-50 border border-orange-100 text-orange-600 text-xs font-bold px-3.5 py-2 rounded-xl">
        Buy {c.title} · ₹{c.price}
      </button>
    ))}
    {message && <p role="status">{message}</p>}
  </>;
}
