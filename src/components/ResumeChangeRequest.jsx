import { useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import { requestResumeChange } from '../utils/requestResumeChange';
import { db } from '../firebase';

export default function ResumeChangeRequest({ student }) {
  const [original, setOriginal] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const requested = student.status === 'Needs Modification';

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await requestResumeChange(db, original, message);
      setSaved(message.trim());
      setOriginal(null);
    } catch (e) {
      setError(e.code === 'permission-denied' ? 'Access denied. Check Super Admin review permissions.'
        : e.code ? 'Could not save the request. Check your connection and retry.' : e.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <>
    <button type="button" disabled={busy} aria-expanded={!!original}
      onClick={() => {
        if (original) return;
        setOriginal(student);
        setMessage(requested ? student.feedback : '');
        setError('');
        setSaved('');
      }}
      className="flex items-center justify-center gap-2 py-3.5 px-6 border-2 border-red-500 hover:bg-red-50 active:scale-98 text-red-600 rounded-2xl font-black text-sm transition-all cursor-pointer">
      <Pencil className="w-4 h-4 text-red-500" />
      {requested ? 'Edit Modification Request' : 'Request Modification'}
    </button>
    {original && <form className="col-span-full space-y-3 rounded-2xl bg-slate-50 p-4" onSubmit={submit}>
      <label className="block text-sm font-bold text-slate-800">
        Changes requested from the student
        <textarea autoFocus required rows={3} disabled={busy} value={message} onChange={e => setMessage(e.target.value)}
          placeholder="Describe what the student needs to change or upload."
          className="mt-2 block w-full rounded-xl border border-slate-200 bg-white p-3 font-normal" />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap justify-end gap-4 text-sm font-bold">
        <button type="button" disabled={busy} onClick={() => setOriginal(null)}>Cancel</button>
        <button type="submit" disabled={busy || !message.trim() || (original.status === 'Needs Modification' && message.trim() === original.feedback)}
          className="rounded-xl bg-orange-500 px-4 py-2 text-white disabled:opacity-50">
          {busy ? 'Saving…' : original.status === 'Needs Modification' ? 'Save Changes' : 'Save Request'}
        </button>
      </div>
    </form>}
    {saved && requested && saved === student.feedback &&
      <p role="status" className="col-span-full text-sm text-emerald-700">Modification request saved for the student.</p>}
  </>;
}
