export function matchesFields(query, ...fields) {
  const term = query.trim().toLowerCase();
  return !term || fields.some(value => value != null && String(value).toLowerCase().includes(term));
}

export function tablePage(rows, requested, size = 10) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.max(1, Math.min(requested, pages));
  const start = (page - 1) * size;
  return { page, pages, start, total: rows.length, rows: rows.slice(start, start + size) };
}

export function transactionDetails(p, students, courses) {
  const studentId = p.userId || p.studentId || p.learnerId || p.uid;
  const student = studentId && students.get(studentId);
  const courseId = p.courseId || p.course_id;
  const course = courseId && courses.get(courseId);
  return {
    studentName: p.studentName || p.userName || p.name || student?.fullName || student?.name || student?.displayName || '—',
    studentEmail: p.studentEmail || p.email || student?.email || '',
    courseName: p.courseName || p.courseTitle || p.course_title || course?.title || course?.courseName || '—',
  };
}
