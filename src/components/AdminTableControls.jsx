import { Search } from 'lucide-react';

export function TableSearch({ label, value, onChange }) {
  return (
    <div className="relative min-w-0 flex-1 md:flex-none">
      <Search aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
      <input type="search" aria-label={label} placeholder={label} value={value}
        onChange={event => onChange(event.target.value)}
        className="bg-slate-50 pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 focus:border-orange-300 focus:bg-white outline-none w-full md:w-72 transition-all text-sm font-bold text-slate-900 placeholder:text-slate-400" />
    </div>
  );
}

export function TablePager({ result, onPage }) {
  const { start, total, page, pages, rows } = result;
  if (!total) return null;
  const style = 'px-3 py-2 rounded-lg border border-gray-200 text-xs font-black text-gray-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50';
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 bg-white">
      <p role="status" className="text-xs font-bold text-slate-500">
        Showing {start + 1}–{start + rows.length} of {total}
      </p>
      {pages > 1 && <nav aria-label="Table pages" className="flex flex-wrap items-center gap-2">
        <button type="button" className={style} disabled={page === 1} onClick={() => onPage(page - 1)}>Previous</button>
        <span className="px-3 py-2 rounded-lg bg-orange-50 text-orange-600 text-xs font-black">{page} / {pages}</span>
        <button type="button" className={style} disabled={page === pages} onClick={() => onPage(page + 1)}>Next</button>
      </nav>}
    </div>
  );
}
