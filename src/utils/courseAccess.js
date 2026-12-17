import { courseStatus } from './adminOverview.js';

export function lessonProgress(lessons, progress) {
  const done = new Set(progress?.completed || []);
  const remaining = lessons.filter(item => !done.has(item.key));
  return {
    completed: lessons.length - remaining.length,
    resume: remaining.find(item => item.key === progress?.lastOpened) || remaining[0],
    done
  };
}

function time(value) {
  return value?.seconds != null ? value.seconds * 1000 : new Date(value).getTime();
}

export function accessState(row, course, now = Date.now()) {
  const status = String(row.status ?? row.enrollmentStatus ?? 'active').trim().toLowerCase();
  if (row.isActive === false || row.revoked || row.revokedAt || row.isBlocked ||
      !['active', 'enrolled', 'approved', 'completed', 'paid', 'success', 'successful'].includes(status)) {
    return 'Inactive';
  }
  const end = row.expiresAt ?? row.expiryDate ?? row.validUntil ?? row.endDate;
  if (end != null && !(time(end) > now)) return 'Expired';
  if (row.startsAt != null && !(time(row.startsAt) <= now)) return 'Not started';
  if (!course || courseStatus(course) !== 'Approved' || course.isApproved === false) return 'Course unavailable';
  return 'Active';
}

export function materialUrl(item) {
  if (item.isApproved === false || (item.approvalStatus != null
    ? item.approvalStatus !== 'approved' : item.status !== 'active')) return null;
  for (const value of [item.storageUrl, item.url, item.bunnyVideoId]) {
    if (typeof value !== 'string' || !/^https:\/\//i.test(value)) continue;
    try {
      const url = new URL(value);
      if (!url.username && !url.password) return url.href;
    } catch { /* Try the next stored URL. */ }
  }
  return null;
}

export function groupEnrollments(rows, catalog, now) {
  const byCourse = new Map(catalog.map(c => [c.id, c]));
  const groups = new Map();
  for (const row of rows) {
    const id = row.courseId || row.course_id;
    const course = byCourse.get(id);
    const state = accessState(row, course, now);
    const key = id || 'missing:' + row.id;
    const previous = groups.get(key);
    if (previous?.state === 'Active') continue;
    groups.set(key, { id, state, title: course?.title || row.courseTitle || 'Course unavailable', row });
  }
  return [...groups.values()];
}
