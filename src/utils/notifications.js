function eventTime(value) {
  if (!value) return 0;
  return value.seconds != null ? value.seconds * 1000 + Math.floor((value.nanoseconds || 0) / 1e6)
    : new Date(value).getTime() || 0;
}

export function notificationFeed({ admin, courses = [], sales = [], withdrawals = [], enrollments = [], certificates = [], tickets }) {
  const events = [];
  const titles = new Map(courses.map(c => [c.id, c.title || c.courseName]));
  for (const ticket of tickets || []) {
    const { id, status, updatedAt } = ticket;
    if (!updatedAt) continue;
    const title = status === 'solved' ? 'Ticket solved' : status === 'answered' ? 'Support reply'
      : ticket.answer ? 'Ticket reopened' : admin ? 'New support ticket' : 'Ticket submitted';
    events.push({ key: JSON.stringify(['support', id, status, updatedAt]), title,
      detail: 'Ticket #' + id.slice(0, 10), time: updatedAt, target: 'support', ticketId: id });
  }
  function add(kind, id, status, date, title, detail, target, certificateId) {
    const time = eventTime(date);
    if (!id || !time) return;
    events.push({ key: JSON.stringify([kind, id, status, time]), title, detail, time, target, certificateId });
  }
  for (const c of courses) {
    const pending = ['Pending Review', 'Pending'].includes(c.status);
    if (!pending && !['Approved', 'Rejected'].includes(c.status)) continue;
    const status = pending ? 'Pending review' : c.status;
    const date = c.status === 'Approved' ? c.approvedAt || c.updatedAt : c.updatedAt;
    add('course', c.id, status, date || c.createdAt, status, titles.get(c.id) || 'Course', admin ? 'approvals' : 'courses');
  }
  for (const s of sales || []) {
    if (s.type === 'debit' || s.type === 'payout') continue;
    const status = String(s.status || 'completed').toLowerCase();
    if (!['approved', 'completed', 'paid', 'success', 'successful', 'captured'].includes(status)) continue;
    const amount = Number(s.amount ?? s.price ?? s.totalAmount ?? s.paidAmount ?? s.paymentAmount ?? s.amountPaid);
    if (!(amount > 0)) continue;
    add('sale', s.id, status, s.paidAt || s.createdAt || s.purchasedAt || s.timestamp,
      'Course sale · ₹' + amount.toLocaleString('en-IN'), s.courseTitle || titles.get(s.courseId) || 'Course purchase',
      admin ? 'transactions' : 'revenue');
  }
  for (const w of withdrawals || []) {
    const status = String(w.status || 'pending').toLowerCase();
    const label = { pending: 'Withdrawal requested', approved: 'Withdrawal confirmed', completed: 'Withdrawal confirmed', rejected: 'Withdrawal rejected' }[status];
    if (label) add('withdrawal', w.id, status, w.approvedAt || w.rejectedAt || w.createdAt,
      label, '₹' + Number(w.amount).toLocaleString('en-IN'), admin ? 'withdrawals' : 'revenue');
  }
  for (const e of enrollments) {
    const status = String(e.status || e.enrollmentStatus || 'active').toLowerCase();
    const active = !e.revoked && !e.revokedAt && e.isActive !== false &&
      ['active', 'enrolled', 'approved', 'completed', 'paid', 'success', 'successful'].includes(status);
    const title = active ? (e.paymentId ? 'Payment received · Enrolled' : 'Course enrollment') : 'Enrollment updated';
    add('enrollment', e.id, active ? status : 'changed', e.updatedAt || e.enrolledAt || e.createdAt,
      title, e.courseTitle || titles.get(e.courseId) || 'My enrolled courses', 'learning');
  }
  for (const c of certificates) {
    if (!/^[a-f0-9-]{36}$/.test(c.certificateId)) continue;
    add('certificate', c.id, 'issued', c.issuedAt, 'Certificate issued', c.title, 'certificate', c.certificateId);
  }
  return events.sort((a, b) => b.time - a.time || a.key.localeCompare(b.key)).slice(0, 30);
}
