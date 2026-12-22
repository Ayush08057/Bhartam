import { saleSources } from './firestoreSchema.js';
export function courseStatus({ approvalStatus, status }) {
  if (approvalStatus === 'approved') return 'Approved';
  if (approvalStatus === 'pending') return 'Pending Review';
  if (approvalStatus === 'rejected') return 'Rejected';
  if (!approvalStatus && ['Approved', 'Pending', 'Pending Review', 'Rejected'].includes(status)) return status;
  return 'Draft';
}

// Only one source contributes at a time. Keep watching higher priorities
// so the first new purchase immediately supersedes legacy records.
export function watchPurchases(listen, publish) {
  const sources = saleSources;
  function watch(index) {
    let closed = false;
    let stopFallback;
    const stop = listen(sources[index], rows => {
      if (closed) return;
      if (rows.length || index === sources.length - 1) {
        stopFallback?.();
        stopFallback = undefined;
        publish(rows);
      } else if (!stopFallback) {
        publish([]);
        stopFallback = watch(index + 1);
      }
    });
    return () => {
      closed = true;
      stop();
      stopFallback?.();
    };
  }
  return watch(0);
}

export function enrollmentTotal(courses, purchases) {
  const count = courses.reduce((sum, course) => {
    const raw = course.enrollmentCount ?? course.studentsEnrolled;
    const value = Array.isArray(raw) ? raw.length : Number(raw);
    return sum + (Number.isSafeInteger(value) && value > 0 ? value : 0);
  }, 0);
  return count || purchases.length;
}

export function revenueBreakdown(courses, purchases, amountOf) {
  const categories = new Map(courses.map(c => [c.id, c.subject || c.category]));
  const amounts = new Map();
  let total = 0;
  for (const purchase of purchases) {
    const amount = amountOf(purchase);
    if (!amount) continue;
    const category = categories.get(purchase.courseId || purchase.course_id)
      || purchase.category || purchase.subject || 'General';
    amounts.set(category, (amounts.get(category) || 0) + amount);
    total += amount;
  }
  const entries = [...amounts].sort((a, b) => b[1] - a[1]);
  if (entries.length > 4) {
    const rest = entries.splice(3);
    entries.push(['Other categories', rest.reduce((sum, [, amount]) => sum + amount, 0)]);
  }
  return { entries, total };
}

export function recentUploads(courses) {
  const time = value => new Date(value?.seconds != null ? value.seconds * 1000 : value).getTime() || 0;
  return [...courses].sort((a, b) => time(b.createdAt) - time(a.createdAt)).slice(0, 5);
}
