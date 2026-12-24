import { useEffect, useState } from 'react';

export function LoadingPanel({ children }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(timer);
  }, []);
  return <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-gray-700">
    <span className="w-8 h-8 rounded-full border-4 border-orange-100 border-t-orange-500 motion-safe:animate-spin" aria-hidden="true" />
    <p role="status">{children}</p>
    {slow && <p>Taking longer than usual. Check your connection and{' '}
      <button className="text-orange-700 underline" onClick={() => window.location.reload()}>reload</button>.
    </p>}
  </div>;
}

export default function PortalFeedback() {
  const [notice, setNotice] = useState(null);
  useEffect(() => {
    const receive = event => setNotice(event.detail);
    window.addEventListener('portal-notice', receive);
    return () => window.removeEventListener('portal-notice', receive);
  }, []);
  useEffect(() => {
    if (!notice || notice.type !== 'success') return;
    const timer = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(timer);
  }, [notice]);
  if (!notice) return null;
  const error = notice.type === 'error';
  return <div role={error ? 'alert' : 'status'}
    className={'fixed top-4 right-4 z-[99999] max-w-[min(24rem,90vw)] rounded-xl border bg-white p-4 shadow-lg flex items-start gap-4 text-sm font-semibold ' +
      (error ? 'border-red-200 text-red-600' : 'border-orange-100 text-gray-700')}>
    <span>{notice.message}</span>
    <button aria-label="Dismiss notification" className="text-lg leading-none" onClick={() => setNotice(null)}>×</button>
  </div>;
}
