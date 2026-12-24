import { Fragment, useState } from 'react';
import { ArrowLeft, GraduationCap } from 'lucide-react';
import { TablePager } from './AdminTableControls';
import { matchesFields, tablePage } from '../utils/adminTable';

export default function StudentEnrollments({ rows, search, loading, error, back }) {
  const [expanded, setExpanded] = useState(null);
  const [status, setStatus] = useState('');
  const [position, setPosition] = useState({ page: 1 });
  const query = search.trim().toLowerCase();
  const statuses = [...new Set(rows.map(row => row.status).filter(Boolean))].sort();
  const visible = rows.filter(row => (!status || status === row.status) &&
    matchesFields(query, row.student, row.course, row.trainer, row.studentId,
      row.courseId, row.trainerId, row.status, row.payment));
  const result = tablePage(visible, position.query === query && position.status === status ? position.page : 1);
  return (
    <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:p-7">
      <button onClick={back} className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-orange-600">
        <ArrowLeft size={16} /> Back to Overview
      </button>
      <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex flex-wrap items-center gap-2 text-xl font-black text-slate-900">
        <GraduationCap className="text-orange-500" /> Student Enrollments
        {!loading && !error && <span>({visible.length})</span>}
      </h2>
      {!loading && !error && (statuses.length > 0 || status) && (
        <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
          Status
          <select className="rounded-xl border border-slate-100 bg-white p-2" value={status}
            onChange={event => { setStatus(event.target.value); setPosition({ page: 1 }); }}>
            <option value="">All statuses</option>
            {status && !statuses.includes(status) && <option>{status}</option>}
            {statuses.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
      )}
      </div>
      {error ? <p role="alert" className="py-8">Unable to load enrollments. Check your connection and permissions.</p>
        : loading ? <p role="status" className="py-8">Loading enrollments…</p>
        : !visible.length ? <p role="status" className="py-8">{query || status ? 'No matching enrollments. Clear the search or choose All statuses.' : 'No enrollments found.'}</p>
        : <>
          <p className="my-3 text-sm text-slate-500">Each student is counted once per course. Course purchase indicates a successful purchase with no separate enrollment record.</p>
          <div className="overflow-x-auto rounded-2xl border border-slate-100">
            <table className="w-full min-w-[960px] text-left text-sm text-slate-700 [&_td]:align-middle [&_td]:[overflow-wrap:anywhere]">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>{['Student', 'Course', 'Trainer', 'Enrollment / purchase date', 'Amount', 'Payment', 'Progress', 'Status', 'Details'].map(label =>
                  <th className="px-4 py-4" key={label}>{label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.rows.map(row => (
                  <Fragment key={row.key}>
                    <tr className="hover:bg-slate-50">
                      {[row.student, row.course, row.trainer, row.date, row.amount, row.payment, row.progress, row.status].map((value, i) =>
                        <td className="px-4 py-5 font-medium first:font-bold" key={i}>{value}</td>)}
                      <td className="px-4">
                        <button className="font-bold text-orange-600" aria-expanded={expanded === row.key}
                          onClick={() => setExpanded(expanded === row.key ? null : row.key)}>
                          {expanded === row.key ? 'Hide' : 'View'}
                        </button>
                      </td>
                    </tr>
                    {expanded === row.key && <tr><td colSpan={9} className="bg-orange-50 p-4">
                      <div className="flex flex-wrap gap-5 break-all">
                        <span>Student ID · {row.studentId}</span>
                        <span>Course ID · {row.courseId}</span>
                        <span>Trainer ID · {row.trainerId || '—'}</span>
                        <span>Source · {row.direct ? 'Enrollment' : 'Course purchase'}</span>
                      </div>
                    </td></tr>}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <TablePager result={result} onPage={page => setPosition({ page, query, status })} />
        </>}
    </section>
  );
}
