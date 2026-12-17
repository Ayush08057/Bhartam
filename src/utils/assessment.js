export function prepareAssessment(input) {
  const questions = [];
  for (const q of Array.isArray(input?.questions) ? input.questions : []) {
    const text = String(q?.questionText ?? '').trim();
    const options = Array.isArray(q?.options) ? q.options.map(v => String(v ?? '').trim()) : [];
    if (!text && !options.some(Boolean)) continue;
    const correct = String(q?.correctOption ?? '').toUpperCase().charCodeAt(0) - 65;
    if (!text || options.length !== 4 || options.some(v => !v) ||
        new Set(options).size !== 4 || !/^[A-D]$/i.test(q.correctOption)) {
      throw Error('Complete each question with four different options and select the correct answer.');
    }
    questions.push({ text, options, correct });
  }
  if (!questions.length) return null;
  const pass = Number(input.passingPercentage ?? 70);
  const minutes = Number(input.timeLimit ?? 0);
  if (!Number.isFinite(pass) || pass < 0 || pass > 100 || !Number.isSafeInteger(minutes) || minutes < 0) {
    throw Error('Use a passing percentage from 0 to 100 and a whole number of minutes. Use 0 for no timer.');
  }
  return { questions, pass, minutes };
}

export function grade(quiz, answers) {
  const total = quiz.questions.length;
  const correct = quiz.questions.filter((q, i) => answers[i] === q.correct).length;
  return { correct, total, percent: Math.floor(correct * 100 / total * 100) / 100,
    passed: correct * 100 >= quiz.pass * total };
}

export function secondsLeft(quiz, startedAt, now) {
  if (!quiz.minutes) return null;
  return Math.max(0, Math.ceil((startedAt + quiz.minutes * 60000 - now) / 1000));
}
