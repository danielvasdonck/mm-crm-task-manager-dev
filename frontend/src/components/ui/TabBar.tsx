type TabItem<T extends string> = {
  id: T;
  label: string;
  count?: number;
  suffix?: string;
};

type Props<T extends string> = {
  tabs: TabItem<T>[];
  active: T;
  onChange: (id: T) => void;
  className?: string;
};

export function TabBar<T extends string>({
  tabs,
  active,
  onChange,
  className = '',
}: Props<T>) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {tabs.map((t) => {
        const isActive = active === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-mm-text text-white'
                : 'bg-mm-surface text-neutral-700 ring-1 ring-mm-border hover:bg-mm-bg'
            }`}
          >
            <span>{t.label}</span>
            {t.count !== undefined && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-xs tabular-nums ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-stone-100 text-neutral-600'
                }`}
              >
                {t.count}
              </span>
            )}
            {t.suffix && (
              <span className={isActive ? 'text-white/80' : 'text-mm-muted'}>
                {t.suffix}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
