import { displayDate } from './displayData.js';

const clean = value => typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
const state = value => clean(value).toLowerCase();
const successful = new Set(['success', 'successful', 'paid', 'completed', 'captured']);
const name = person => person?.fullName || person?.studentName || person?.name || person?.displayName;
function index(rows) {
  const result = new Map();
  for (const row of rows) {
    for (const key of [row.id, row.uid, row.userId, row.studentId].map(clean).filter(Boolean)) result.set(key, row);
  }
  return result;
}

export function studentEnrollments(enrollments, purchases, courses = [], users = [], learners = []) {
  const catalog = new Map(courses.map(course => [clean(course.id), course]));
  const people = index(users);
  const students = index(learners);
  const rows = new Map();
  function add(row, direct) {
    const studentId = clean(row.userId || row.studentId || row.student_id || row.learnerId || row.uid);
    const courseId = clean(row.courseId || row.course_id);
    if (!studentId || !courseId) return;
    const payment = state(row.paymentStatus || row.payment_status);
    const status = state(row.status || row.enrollmentStatus);
    if (!direct && (row.videoId || row.moduleId || (row.purchaseType && state(row.purchaseType) !== 'course') ||
        !successful.has(payment || status) || (status && !successful.has(status) && status !== 'active'))) return;
    const key = JSON.stringify([studentId, courseId]);
    const previous = rows.get(key);
    const createdAt = row.enrolledAt ?? row.purchasedAt ?? row.purchase_date ?? row.createdAt ?? row.timestamp;
    const time = createdAt?.seconds != null ? createdAt.seconds * 1000 : Date.parse(createdAt) || 0;
    if (previous && previous.direct === direct && previous.time >= time) return;
    const course = catalog.get(courseId);
    const student = students.get(studentId);
    const user = people.get(studentId);
    const trainerId = clean(row.trainerId || row.trainer_id || course?.trainerId);
    const amount = row.amountPaid ?? row.amount ?? row.course_price;
    const progress = row.progressPercentage ?? row.progressPercent ?? row.progress;
    rows.set(key, {
      key, direct, studentId, courseId, trainerId, time, createdAt,
      student: row.studentName || name(student) || name(user) || student?.email || user?.email || studentId,
      course: course?.courseName || course?.title || row.courseTitle || row.courseName || courseId,
      trainer: name(people.get(trainerId)) || course?.trainerName || row.trainerName || trainerId || '—',
      date: displayDate(createdAt),
      amount: clean(amount) && Number.isFinite(Number(amount))
        ? Number(amount) === 0 ? 'Free' : '₹' + Number(amount).toLocaleString('en-IN') : '—',
      payment: payment || (!direct ? status : row.paymentId ? 'paid' : '—'),
      status: direct ? (row.revoked || row.revokedAt || row.isActive === false ? 'Inactive' : status || 'Enrolled') : 'Course purchase',
      progress: clean(progress) && Number(progress) >= 0 && Number(progress) <= 100 ? Number(progress) + '%' : '—'
    });
  }
  purchases.forEach(row => add(row, false));
  enrollments.forEach(row => add(row, true));
  return [...rows.values()].sort((a, b) => b.time - a.time);
}
