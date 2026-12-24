const labels = new Map([
  ['PENDING_REVIEW', 'Pending'],
  ['RESUBMITTED', 'Pending'],
  ['MODIFICATION_REQUIRED', 'Needs Modification'],
  ['VERIFIED', 'Verified'],
  ['NEEDS_MODIFICATION', 'Needs Modification']
]);

export const careerTabs = ['All', 'Verified', 'Pending', 'Needs Modification'];
const text = value => typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
const list = value => Array.isArray(value) ? value : [];

export function careerApplication(row) {
  const status = labels.get(row.status) || 'Unknown';
  const studentName = text(row.studentName) || text(row.email) || text(row.studentId) || row.id;
  const date = row.submittedAt?.toDate?.() ?? new Date(row.submittedAt ?? NaN);
  const url = text(row.currentResumeUrl);
  const ids = list(row.completedCourseIds).map(text);
  const completed = list(row.completedCourses).map((course, i) => {
    const id = text(course?.courseId || course?.id) || ids[i];
    const title = text(course?.courseName || course?.title || course?.name || course);
    return { id, title };
  });
  for (const id of ids) {
    if (id && !completed.some(course => course.id === id)) completed.push({ id });
  }
  const courseId = text(row.courseId);
  const title = text(row.courseName) || completed.find(c => courseId && c.id === courseId)?.title;
  const courseLabels = completed.map(c => [...new Set([c.title || (c.id === courseId && title), c.id].filter(Boolean))].join(' · ')).filter(Boolean);
  return {
    id: row.id, studentId: text(row.studentId) || row.id, studentName,
    initial: studentName.charAt(0).toUpperCase(), status,
    reviewState: text(row.status), resubmitted: row.status === 'RESUBMITTED',
    revision: row.updatedAt?.toMillis ? [row.updatedAt.seconds, row.updatedAt.nanoseconds].join('.') : text(row.updatedAt),
    appliedCompany: text(row.appliedCompany), appliedJobTitle: text(row.appliedJobTitle),
    qualification: text(row.qualification), percentage: text(row.percentage),
    placementStatus: text(row.placementStatus),
    phone: text(row.contactNumber), email: text(row.email), feedback: text(row.adminFeedback),
    submittedOn: Number.isFinite(date.getTime()) ? date.toLocaleDateString('en-IN') : '—',
    completedCourse: { id: courseId || '—', title: title || courseId || '—' },
    courseLabels: [...new Set(courseLabels)],
    resume: {
      fileName: text(row.currentResumeName) || (url ? 'Resume' : 'No resume attached'),
      fileUrl: url.startsWith('data:') || (/^https?:\/\//i.test(url) && URL.canParse(url)) ? url : '', status
    },
    notepadUpdates: list(row.notepadUpdates), emailHistory: list(row.emailHistory)
  };
}

export function matchesCareerTab(student, tab, search = '') {
  if (tab !== 'All' && student.status !== tab) return false;
  const query = search.trim().toLowerCase();
  return !query || [student.studentName, student.studentId, student.email, student.phone,
    student.completedCourse.id, student.completedCourse.title, ...student.courseLabels,
    student.resume?.fileName, student.appliedCompany, student.appliedJobTitle, student.placementStatus,
    student.resubmitted ? 'resubmitted' : '']
    .some(value => text(value).toLowerCase().includes(query));
}

export function sameSubmission(before, after) {
  return before.id === after.id && before.studentId === after.studentId &&
    before.reviewState === after.reviewState && before.revision === after.revision &&
    before.feedback === after.feedback && before.resume.fileName === after.resume.fileName &&
    before.resume.fileUrl === after.resume.fileUrl;
}

export function reviewHint(student) {
  if (student.status === 'Needs Modification') return 'Waiting for a revised resume from the student.';
  if (!student.resume.fileUrl) return 'Request a replacement resume from the student.';
  if (student.resubmitted) return 'Resubmitted. Review the new resume against the previous feedback.';
  if (student.status === 'Verified') return 'Resume verified. No further review needed.';
  return 'Open the resume, then verify it or request changes.';
}
