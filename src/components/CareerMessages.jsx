import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { db } from '../firebase';
import { sendCareerMessage, watchCareerMessages } from '../utils/careerMessages';

const roles = { admin: 'Admin', trainer: 'Trainer', student: 'Student' };

export default function CareerMessages({ studentId, user }) {
  const [rows, setRows] = useState(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [away, setAway] = useState(false);
  const log = useRef(null);
  const pending = useRef(false);
  const follow = useRef(true);

  useEffect(() => {
    const failed = () => setRows(false);
    try {
      return watchCareerMessages(db, studentId, setRows, failed);
    } catch {
      failed();
    }
  }, [studentId, attempt]);

  useEffect(() => {
    if (follow.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [rows]);

  async function submit(event) {
    event.preventDefault();
    if (!draft.trim() || pending.current || !rows) return;
    if (navigator.onLine === false) {
      setFailure('You are offline. Reconnect and send your message again.');
      return;
    }
    pending.current = true;
    follow.current = true;
    setAway(false);
    setSending(true);
    setFailure('');
    try {
      await sendCareerMessage(db, studentId, user, draft);
      setDraft('');
    } catch {
      setFailure('Message was not sent. Check your connection and chat permissions, then retry.');
    } finally {
      pending.current = false;
      setSending(false);
    }
  }

  return (
    <section className="flex min-w-0 flex-col gap-3 @4xl:col-start-2 @4xl:row-start-1" aria-label="Messages and queries">
      <h4 className="flex items-center gap-2 text-base font-bold tracking-tight text-slate-900">
        <MessageCircle size={20} className="text-orange-500" /> Messages &amp; Queries
      </h4>
      <div className="flex flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 @2xl:p-5 shadow-sm">
        <div ref={log} role="log" aria-label="Conversation" className="max-h-80 flex-1 space-y-3 overflow-y-auto pb-3"
          onScroll={e => {
            const el = e.currentTarget;
            follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
            setAway(!follow.current);
          }}>
          {rows === null ? <p className="text-sm text-slate-500">Loading messages…</p>
            : rows === false ? <p role="alert" className="text-sm text-red-700">Could not load messages. <button type="button" className="font-bold underline"
              onClick={() => { follow.current = true; setAway(false); setRows(null); setAttempt(n => n + 1); }}>Retry</button></p>
            : !rows.length ? <p className="py-4 text-center text-sm text-slate-500">No messages yet.</p>
            : rows.map(row => (
              <div key={row.id} className={'w-fit max-w-[85%] rounded-2xl px-4 py-3 [overflow-wrap:anywhere] ' +
                (row.senderId === user.uid ? 'ml-auto bg-orange-50' : 'bg-slate-50')}>
                <p className="text-xs font-bold text-slate-600">{String(row.senderName || '')} · {roles[row.senderRole] || 'Participant'}</p>
                <p className="my-1 whitespace-pre-wrap text-sm text-slate-900">{String(row.message || '')}</p>
                <p className="text-[11px] text-slate-500">{row.pending ? 'Sending…' : row.createdAt?.toDate?.()?.toLocaleString()}</p>
              </div>
            ))}
        </div>
        {away && rows?.length > 0 && <button type="button" className="mb-2 self-center text-sm font-bold text-orange-600"
          onClick={() => {
            follow.current = true;
            setAway(false);
            log.current.scrollTop = log.current.scrollHeight;
          }}>Jump to latest message</button>}
        <form onSubmit={submit} className="mt-auto flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
          <textarea rows={2} value={draft} onChange={e => { setDraft(e.target.value); setFailure(''); }}
            onKeyDown={event => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form.requestSubmit();
              }
            }}
            aria-label="Message" placeholder="Type a message…" disabled={sending}
            className="min-w-0 flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm focus:outline-orange-500" />
          <button type="submit" disabled={!rows || !draft.trim() || sending}
            className="flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">
            <Send size={16} /> {sending ? 'Sending…' : 'Send'}
          </button>
        </form>
        <p className="mt-2 hidden text-xs text-slate-500 md:block">Ctrl or ⌘ + Enter to send. Enter adds a line.</p>
        {failure && <p role="alert" className="mt-2 text-sm text-red-700">{failure}</p>}
      </div>
    </section>
  );
}
