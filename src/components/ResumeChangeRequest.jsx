import { useRef, useState } from 'react';
import { CheckCircle, Pencil } from 'lucide-react';
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { dbNodes } from '../utils/firestoreSchema';
import { careerApplication, sameSubmission } from '../utils/careerApplications';
import { readResume } from '../utils/resumeFile';
import { requestResumeChange } from '../utils/requestResumeChange';
import { db } from '../firebase';

export default function ResumeChangeRequest({ student }) {
  const [original, setOriginal] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const pending = useRef(false);
  const requested = student.status === 'Needs Modification';
  const stale = original && !sameSubmission(original, student);

  async function verify() {
    if (pending.current || original || !student.resume.fileUrl || student.status === 'Verified') return;
    pending.current = true;
    setVerifying(true);
    setError('');
    setSaved('');
    try {
      await readResume(student.resume, AbortSignal.timeout(30000));
      const ref = doc(db, dbNodes.careerApplications, student.id);
      const success = await runTransaction(db, async tx => {
        const current = await tx.get(ref);
        if (!current.exists() || !sameSubmission(student, careerApplication({ ...current.data(), id: current.id }))) return false;
        tx.update(ref, { status: 'VERIFIED', adminFeedback: '', updatedAt: serverTimestamp() });
        return true;
      });
      if (!success) setError('The application changed. Review the latest submission before verifying.');
    } catch (e) {
      setError(e.code === 'permission-denied' ? 'Access denied. Check Super Admin review permissions.'
        : e.code ? 'Could not verify. Check your connection and retry.' : e.message);
    } finally {
      pending.current = false;
      setVerifying(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current || stale) return;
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
    <button type="button" disabled={!!original || verifying || !student.resume.fileUrl || student.status === 'Verified'}
      onClick={verify}
      className="flex items-center justify-center gap-2 py-3.5 px-6 bg-[#22c55e] hover:bg-green-600 active:scale-98 text-white rounded-2xl font-black text-sm shadow-md shadow-green-500/20 transition-all cursor-pointer">
      <CheckCircle className="w-5 h-5 stroke-[2.5]" />
      <span role="status">{verifying ? 'Verifying…' : student.status === 'Verified' ? 'Already Verified' : 'Verify Resume'}</span>
    </button>
    <button type="button" disabled={busy || verifying || !!original} aria-expanded={!!original}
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
        <textarea autoFocus required rows={3} disabled={busy || stale} value={message} onChange={e => { setMessage(e.target.value); setError(''); }}
          placeholder="Describe what the student needs to change or upload."
          className="mt-2 block w-full rounded-xl border border-slate-200 bg-white p-3 font-normal" />
      </label>
      {stale && !busy && <p role="alert" className="text-sm text-red-700">This application changed. Cancel and review the latest submission.</p>}
      <div className="flex flex-wrap justify-end gap-4 text-sm font-bold">
        <button type="button" disabled={busy} onClick={() => { setOriginal(null); setError(''); }}>Cancel</button>
        <button type="submit" disabled={busy || stale || !message.trim() || (original.status === 'Needs Modification' && message.trim() === original.feedback)}
          className="rounded-xl bg-orange-500 px-4 py-2 text-white disabled:opacity-50">
          {busy ? 'Saving…' : original.status === 'Needs Modification' ? 'Save Changes' : 'Save Request'}
        </button>
      </div>
    </form>}
    {error && !stale && <p role="alert" className="col-span-full text-sm text-red-700">{error}</p>}
    {saved && requested && saved === student.feedback &&
      <p role="status" className="col-span-full text-sm text-emerald-700">Modification request saved for the student.</p>}
  </>;
}
