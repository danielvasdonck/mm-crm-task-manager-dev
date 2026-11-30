import { Link } from 'react-router-dom';
import type { LeadDuplicate } from '../types/lead';

type Props = {
  duplicates: LeadDuplicate[];
  className?: string;
};

export function DuplicateLeadBanner({ duplicates, className = '' }: Props) {
  if (!duplicates.length) return null;

  return (
    <div
      className={`rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 ${className}`}
    >
      <p className="font-medium">Possible duplicate lead</p>
      <p className="mt-1 text-amber-800">
        Another active lead uses this email. Review before continuing.
      </p>
      <ul className="mt-2 list-disc pl-5">
        {duplicates.map((d) => (
          <li key={d.id}>
            <Link to={`/leads/${d.id}`} className="font-medium text-blue-700 hover:underline">
              {d.companyName} — {d.contactName}
            </Link>{' '}
            <span className="text-amber-800">
              ({new Date(d.createdAt).toLocaleDateString()})
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
