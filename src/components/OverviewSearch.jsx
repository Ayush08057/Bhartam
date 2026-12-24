import { useRef, useState } from 'react';
import { Search } from 'lucide-react';

export default function OverviewSearch({ items, open }) {
  const [query, setQuery] = useState('');
  const input = useRef(null);
  const term = query.trim().toLowerCase();
  const pages = [
    { id: 'courses', label: 'Approved Courses' },
    { id: 'student_enrollments', label: 'Student Enrollments' },
    ...items.flatMap(item => item.children ?? [item]),
  ];
  const matches = pages.filter(page => page.id !== 'overview' &&
    page.label.toLowerCase().includes(term));

  return (
    <div className="relative flex-1 min-w-0 md:flex-none"
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setQuery('');
      }}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          setQuery('');
          input.current.focus();
        }
        if (event.key === 'Enter' && event.target === input.current && term && matches.length === 1) {
          open(matches[0].id);
        }
      }}>
      <Search aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
      <input ref={input} type="search" aria-label="Find an admin page" placeholder="Find an admin page"
        value={query} onChange={event => setQuery(event.target.value)}
        className="bg-slate-50 pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-orange-300 focus:bg-white outline-none w-full md:w-72 transition-all text-sm font-bold text-slate-900 placeholder:text-slate-400" />
      {term && (
        <div className="absolute top-full mt-2 z-50 w-full min-w-48 max-h-[50vh] overflow-y-auto rounded-xl bg-white border border-slate-200 shadow-lg p-2">
          <p role="status" className="px-3 py-2 text-xs text-slate-500">
            {matches.length ? (matches.length === 1 ? 'Press Enter to open' : 'Choose a page') : 'No matching pages. Try “courses” or “webinars”.'}
          </p>
          {matches.map(page => (
            <button type="button" key={page.id} onMouseDown={event => event.preventDefault()}
              onClick={() => open(page.id)}
              className="block w-full text-left rounded-lg px-3 py-2 text-sm font-semibold text-slate-900 hover:bg-orange-50 focus:bg-orange-50">
              {page.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
