export function Section({
  title,
  children,
  className = '',
  action,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <section className={`rounded-xl border border-mm-border bg-mm-surface p-6 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-mm-text">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function ActionButton({
  onClick,
  disabled,
  children,
  variant = 'primary',
  type = 'button',
}: {
  onClick?: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  variant?: 'primary' | 'danger' | 'secondary';
  type?: 'button' | 'submit';
}) {
  const cls =
    variant === 'danger'
      ? 'bg-red-600 hover:bg-red-700 text-white'
      : variant === 'secondary'
        ? 'border border-mm-border bg-mm-surface text-mm-text hover:bg-mm-bg'
        : 'bg-mm-text hover:bg-neutral-800 text-white';
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 ${cls}`}
    >
      {children}
    </button>
  );
}
