import { dbNodes } from '../utils/firestoreSchema.js';
import { useCallback, useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { grade, prepareAssessment, secondsLeft } from '../utils/assessment';

export default function CoursePractice({ assessment, ...props }) {
  let quiz;
  try { quiz = prepareAssessment(assessment); }
  catch { return <p>Quiz unavailable. Please contact your trainer.</p>; }
  if (!quiz) return null;
  // Separate attempts when a trainer changes questions or scoring settings.
  let hash = 2166136261;
  for (const char of JSON.stringify(quiz)) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  const version = String(hash >>> 0);
  return <Attempt {...props} key={version} quiz={quiz} version={version} />;
}

function Attempt({ uid, courseId, enrollmentId, quiz, version }) {
  const [attempt, setAttempt] = useState(undefined);
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const reference = useCallback(() => doc(db, dbNodes.progress, uid, 'courses', courseId, 'practice', version),
    [uid, courseId, version]);

  useEffect(() => onSnapshot(reference(), snapshot => {
    setNow(Date.now());
    setAttempt(snapshot.data({ serverTimestamps: 'estimate' }) ?? null);
  }, () => {
    setAttempt(undefined);
    setError('Unable to load quiz progress. Reopen the course to retry.');
  }), [reference]);

  const started = attempt?.startedAt?.toMillis();
  const running = !!started && !attempt.submittedAt;
  const remaining = running ? secondsLeft(quiz, started, now) : null;
  const save = useCallback(async (fields, restart = false) => {
    setBusy(true);
    setError('');
    try {
      const data = { ...fields, enrollmentId };
      if (restart) await setDoc(reference(), data);
      else await updateDoc(reference(), data);
    } catch {
      setError('Quiz progress could not be saved. Check your connection and try again.');
    } finally { setBusy(false); }
  }, [reference, enrollmentId]);

  useEffect(() => {
    if (!running || !quiz.minutes) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [running, quiz.minutes]);
  useEffect(() => {
    if (remaining !== 0 || busy || error) return;
    const timeout = setTimeout(() => save({ submittedAt: serverTimestamp() }), 0);
    return () => clearTimeout(timeout);
  }, [remaining, busy, error, save]);

  if (attempt === undefined) return <p>{error || 'Loading quiz…'}</p>;
  const result = attempt?.submittedAt && grade(quiz, attempt.answers);
  const button = 'text-orange-700 font-bold disabled:opacity-50';
  return <section className="mt-3 border-t pt-2 space-y-2">
    <strong>Practice quiz</strong>
    <p>{quiz.questions.length} questions · Pass at {quiz.pass}% · {quiz.minutes ? quiz.minutes + ' min' : 'Untimed'}</p>
    {error && <p role="alert">{error}</p>}
    {result && <p role="status">{result.passed ? 'Passed' : 'Try again'} · {result.correct}/{result.total} correct ({result.percent}%)</p>}
    {!running ? (
      <button className={button} disabled={busy}
        onClick={() => save({ startedAt: serverTimestamp(), submittedAt: null, answers: {} }, true)}>
        {result ? 'Retake quiz' : 'Start quiz'}
      </button>
    ) : <>
      {remaining !== null && <p>{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')} remaining</p>}
      {quiz.questions.map((q, i) => (
        <fieldset key={i} disabled={busy || remaining === 0}>
          <legend>{i + 1}. {q.text}</legend>
          {q.options.map((option, j) => (
            <label className="flex items-center gap-2 py-1" key={j}>
              <input type="radio" name={version + '-' + i} checked={attempt.answers[i] === j}
                onChange={() => {
                  if (secondsLeft(quiz, started, Date.now()) !== 0) save({ ['answers.' + i]: j });
                }} />
              {option}
            </label>
          ))}
        </fieldset>
      ))}
      <button className={button} disabled={busy || (remaining !== 0 && Object.keys(attempt.answers).length < quiz.questions.length)}
        onClick={() => save({ submittedAt: serverTimestamp() })}>Submit quiz</button>
    </>}
  </section>;
}
