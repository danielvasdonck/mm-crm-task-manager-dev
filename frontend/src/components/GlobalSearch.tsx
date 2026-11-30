import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { globalSearch } from '../api/search';

const KIND_LABELS: Record<string, string> = {
  lead: 'Lead',
  client: 'Client',
  deal: 'Deal',
  contact: 'Contact',
};

type Props = {
  variant?: 'sidebar' | 'header';
  className?: string;
};

export function GlobalSearch({ variant = 'header', className = '' }: Props) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: results = [], isFetching } = useQuery({
    queryKey: ['global-search', q],
    queryFn: () => globalSearch(q),
    enabled: q.trim().length >= 2,
  });

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const showDropdown = open && q.trim().length >= 2;

  const inputClass =
    variant === 'header'
      ? 'w-full rounded-lg border border-mm-border bg-mm-bg px-4 py-2.5 text-sm text-mm-text shadow-sm placeholder:text-mm-muted focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100'
      : 'w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:border-white/20 focus:outline-none';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative">
        <span
          className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${
            variant === 'header' ? 'text-mm-muted' : 'text-neutral-500'
          }`}
          aria-hidden
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </span>
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search company, contact, deal, email…"
          className={`${inputClass} pl-10`}
        />
      </div>
      {showDropdown && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-mm-border bg-mm-surface shadow-xl">
          {isFetching && (
            <p className="px-4 py-3 text-sm text-mm-muted">Searching…</p>
          )}
          {!isFetching && results.length === 0 && (
            <p className="px-4 py-3 text-sm text-mm-muted">No results for “{q}”</p>
          )}
          {results.map((item) => (
            <button
              key={`${item.kind}-${item.id}`}
              type="button"
              onClick={() => {
                navigate(item.href);
                setQ('');
                setOpen(false);
              }}
              className="flex w-full items-start gap-3 border-b border-mm-border px-4 py-3 text-left last:border-0 hover:bg-mm-bg"
            >
              <span className="mt-0.5 shrink-0 rounded-md bg-stone-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-neutral-600">
                {KIND_LABELS[item.kind] ?? item.kind}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-mm-text">{item.title}</span>
                <span className="block truncate text-xs text-mm-muted">{item.subtitle}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
