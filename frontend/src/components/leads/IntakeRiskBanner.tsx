type Props = {
    risk: 'clear' | 'review' | 'spam';
    summary: string;
    flags?: string[];
  };
  
  export function IntakeRiskBanner({ risk, summary, flags = [] }: Props) {
    const styles =
      risk === 'clear'
        ? 'border-green-200 bg-green-50 text-green-900'
        : risk === 'spam'
          ? 'border-red-300 bg-red-50 text-red-950'
          : 'border-amber-200 bg-amber-50 text-amber-950';
  
    const title =
      risk === 'clear'
        ? 'Intake looks clear'
        : risk === 'spam'
          ? 'Possible spam — review before accepting'
          : 'Review intake flags';
  
    return (
      <div className={`rounded-xl border p-4 text-sm ${styles}`}>
        <p className="font-semibold">{title}</p>
        <p className="mt-1">{summary}</p>
        {flags.length > 0 && (
          <ul className="mt-2 list-inside list-disc">
            {flags.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }