import { dbNodes } from './firestoreSchema.js';
function timestamp(value) {
  if (value == null) return null;
  const ms = value.seconds != null ? value.seconds * 1000 : new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

export function trainerTransaction(data, source, id) {
  const request = source === dbNodes.withdrawals;
  const payout = source === dbNodes.payouts;
  const debit = request || payout || ['payout', 'debit'].includes(data.type);
  const createdAt = timestamp(data.createdAt ?? data.purchasedAt ?? data.timestamp ?? data.date);
  const raw = String(data.status || (request ? 'pending' : 'completed')).toLowerCase();
  const status = ['approved', 'completed', 'paid', 'success', 'successful', 'captured'].includes(raw)
    ? 'Completed' : ['rejected', 'failed', 'cancelled', 'canceled', 'refunded'].includes(raw) ? 'Rejected' : 'Pending';
  const amount = Number(data.amount ?? data.price ?? data.totalAmount ?? data.paymentAmount ?? data.paidAmount ?? data.amountPaid);
  return {
    id: request ? 'wr-' + id : payout ? 'payout-' + id : id,
    type: debit ? 'debit' : 'credit',
    title: request ? 'Withdrawal Request' + (data.bankAccount ? ' — A/C ****' + String(data.bankAccount).slice(-4) : '')
      : data.title || data.courseTitle || (payout ? 'Payout Transferred to Bank' : 'Course Purchase'),
    createdAt,
    date: createdAt == null ? '—' : new Date(createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    amount: Number.isFinite(amount) ? amount : 0,
    status,
    approvedAt: data.approvedAt,
    rejectedAt: data.rejectedAt,
    method: data.method === 'upi' || (data.upiId && !data.bankAccount) ? 'UPI' : 'Bank Transfer',
    utrId: data.utrId || '',
    userId: data.userId || data.studentId || data.learnerId,
    studentName: data.studentName || data.userName || data.name || 'Learner',
    studentEmail: data.studentEmail || data.email || '',
    courseId: data.courseId || data.course_id || '',
    courseTitle: data.courseTitle,
    commission: data.commission,
    withdrawalRequestId: data.withdrawalRequestId || data.requestId
  };
}

export function trainerHistory(sales, payouts, requests) {
  const settled = new Set(payouts.filter(t => t.status === 'Completed' && t.withdrawalRequestId)
    .map(t => 'wr-' + t.withdrawalRequestId));
  return [...sales, ...payouts, ...requests.filter(t => !settled.has(t.id))]
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function trainerOverview(transactions, courses, globalCommission, enrollments = []) {
  const byCourse = new Map(courses.map(c => [c.id, c]));
  const students = new Map();
  const members = new Map();
  const credits = [];
  let earnings = 0, totalCommissionCut = 0, withdrawnAmount = 0, pendingPayout = 0;

  function addStudent(t, share, enrollmentOnly) {
    const key = t.userId || t.studentEmail?.trim().toLowerCase() || 'record:' + t.id;
    if (!members.has(t.courseId)) members.set(t.courseId, new Set());
    const group = members.get(t.courseId);
    const student = students.get(key) || {
      id: key, name: t.studentName, email: t.studentEmail || '—', purchasedCourses: [],
      totalPaid: 0, totalTrainerEarnings: 0, lastPurchaseDate: t.date, createdAt: t.createdAt
    };
    if (t.createdAt != null && (student.createdAt == null || t.createdAt < student.createdAt)) student.createdAt = t.createdAt;
    if (enrollmentOnly && group.has(key)) return;
    group.add(key);
    const amount = enrollmentOnly ? 0 : t.amount;
    student.totalPaid += amount;
    student.totalTrainerEarnings += Math.round(share);
    student.purchasedCourses.push({
      courseId: t.courseId, title: t.courseTitle || byCourse.get(t.courseId)?.title || 'Course Package',
      amount, trainerShare: Math.round(share), date: t.date
    });
    students.set(key, student);
  }

  for (const t of transactions) {
    if (t.type === 'debit') {
      if (t.status === 'Completed') withdrawnAmount += t.amount;
      if (t.status === 'Pending') pendingPayout += t.amount;
    } else if (t.status === 'Completed') {
      const courseRate = byCourse.get(t.courseId)?.commission;
      const rate = typeof t.commission === 'number' ? t.commission
        : typeof courseRate === 'number' ? courseRate : globalCommission;
      const share = t.amount * (100 - rate) / 100;
      earnings += share;
      totalCommissionCut += Math.round(t.amount * rate / 100);
      credits.push({ ...t, share });
      addStudent(t, share, false);
    }
  }
  for (const t of enrollments) {
    if (byCourse.has(t.courseId) && t.status !== 'Rejected' && (t.userId || t.studentEmail)) addStudent(t, 0, true);
  }
  const totalEarnings = Math.round(earnings);
  return {
    totalEarnings, totalCommissionCut, withdrawnAmount, pendingPayout,
    availableBalance: totalEarnings - withdrawnAmount - pendingPayout,
    students: [...students.values()], members, credits
  };
}
