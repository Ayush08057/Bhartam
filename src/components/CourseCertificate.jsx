import { useState } from 'react';
import { auth } from '../firebase';

const blank = () => ({ questionText: '', options: ['', '', '', ''], correctOption: 'A' });
const button = 'text-sm font-bold text-orange-700 disabled:opacity-50';
const input = 'w-full border rounded-lg p-2 text-sm';

export default function CourseCertificate({ courseId, enrollmentId, admin = false }) {
  const [exam, setExam] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState('');
  async function request(action) {
    setBusy(true);
    setMessage('');
    try {
      const token = await auth.currentUser.getIdToken();
      const response = await fetch('/api/certificates/' + encodeURIComponent(courseId) + '/' + action, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(admin ? { assessment: exam } : { enrollmentId, answers, version: exam?.version })
      });
      const data = await response.json();
      if (!response.ok) { setMessage(data.error); return; }
      if (data.certificateId) setIssued(data.certificateId);
      else if (action === 'edit') setExam(data.assessment || { passingPercentage: 70, questions: [blank()] });
      else if (action === 'start') {
        setExam(data);
        setAnswers(data.questions.map(() => null));
      } else {
        setExam(null);
        setMessage(admin ? 'Final assessment saved.' : 'Below the pass mark. Review the lessons and try again.');
      }
    } catch {
      setMessage('Unable to reach the certificate service. Please try again later.');
    } finally { setBusy(false); }
  }
  const update = (i, patch) => setExam({ ...exam, questions: exam.questions.map((q, n) => n === i ? { ...q, ...patch } : q) });
  if (issued) return <div className="mt-3">
    <a className={button} href={'/api/certificates/verify/' + issued} target="_blank" rel="noopener noreferrer">
      View verified certificate
    </a>
    <p>Print or save as PDF from your browser. Anyone with the link can see your name and course.</p>
  </div>;
  return <section className="mt-3 space-y-2 text-sm">
    {message && <p role="status">{message}</p>}
    {!exam ? <button type="button" disabled={busy} className={button} onClick={() => request(admin ? 'edit' : 'start')}>
      {admin ? 'Configure final assessment' : 'Final assessment & certificate'}
    </button> : <fieldset disabled={busy} className="space-y-3">
      {admin ? <label>Passing percentage
        <input type="number" className={input} min="1" max="100" value={exam.passingPercentage}
          onChange={e => setExam({ ...exam, passingPercentage: Number(e.target.value) })} />
      </label> : <p>Final assessment · Pass at {exam.pass}%</p>}
      {exam.questions.map((q, i) => <fieldset key={i} className="space-y-1">
        {admin ? <input className={input} placeholder="Final question" aria-label={'Question ' + (i + 1)}
          value={q.questionText} onChange={e => update(i, { questionText: e.target.value })} />
          : <legend>{i + 1}. {q.text}</legend>}
        {q.options.map((value, j) => {
          const letter = 'ABCD'[j];
          return <div key={letter} className="flex gap-2 items-center">
            <input type="radio" name={'final-' + courseId + '-' + i} aria-label={admin ? 'Correct answer ' + letter : value}
              checked={admin ? q.correctOption === letter : answers[i] === j}
              onChange={() => admin ? update(i, { correctOption: letter }) : setAnswers(answers.map((v, n) => i === n ? j : v))} />
            {admin ? <input className={input} aria-label={'Option ' + letter} placeholder={'Option ' + letter} value={value}
              onChange={e => update(i, { options: q.options.map((v, n) => n === j ? e.target.value : v) })} /> : value}
          </div>;
        })}
        {admin && exam.questions.length > 1 && <button type="button" className={button}
          onClick={() => setExam({ ...exam, questions: exam.questions.filter((_, n) => n !== i) })}>Remove question</button>}
      </fieldset>)}
      {admin && <><p>Select the correct option beside each answer. Use different questions from the practice quiz.</p>
        <button type="button" className={button} onClick={() => setExam({ ...exam, questions: [...exam.questions, blank()] })}>Add question</button></>}
      <div className="flex gap-4">
        <button type="button" className={button} disabled={!admin && answers.includes(null)}
          onClick={() => request(admin ? 'configure' : 'submit')}>{admin ? 'Save final' : 'Submit final'}</button>
        <button type="button" onClick={() => setExam(null)}>Close</button>
      </div>
    </fieldset>}
  </section>;
}
