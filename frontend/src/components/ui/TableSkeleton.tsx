type Props = {
  rows?: number;
  cols?: number;
};

export function TableSkeleton({ rows = 5, cols = 6 }: Props) {
  return (
    <div className="overflow-hidden rounded-xl border border-mm-border bg-mm-surface">
      <div className="border-b border-mm-border bg-mm-bg px-4 py-3">
        <div className="flex gap-4">
          {Array.from({ length: cols }).map((_, i) => (
            <div
              key={i}
              className="h-3 flex-1 animate-pulse rounded bg-stone-200"
            />
          ))}
        </div>
      </div>
      <div className="divide-y divide-mm-border">
        {Array.from({ length: rows }).map((_, row) => (
          <div key={row} className="flex gap-4 px-4 py-4">
            {Array.from({ length: cols }).map((_, col) => (
              <div
                key={col}
                className={`h-4 flex-1 animate-pulse rounded bg-stone-100 ${col === 0 ? 'max-w-[40%]' : ''}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
