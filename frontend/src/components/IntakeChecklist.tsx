import {
  getMissingIntakeFields,
  INTAKE_FIELD_LABELS,
  type IntakeField,
} from '../utils/lead-intake-status';

type Props = {
  lead: {
    companyName: string;
    contactName: string;
    email: string;
    website: string | null;
  };
};

const ALL_FIELDS: IntakeField[] = [
  'companyName',
  'contactName',
  'email',
  'website',
];

export function IntakeChecklist({ lead }: Props) {
  const missing = new Set(getMissingIntakeFields(lead));

  return (
    <ul className="mt-3 space-y-1">
      {ALL_FIELDS.map((field) => {
        const complete = !missing.has(field);
        return (
          <li key={field} className="flex items-center gap-2 text-sm">
            <span
              className={
                complete ? 'text-green-700' : 'text-amber-700'
              }
              aria-hidden
            >
              {complete ? '✓' : '○'}
            </span>
            <span className={complete ? 'text-mm-muted' : 'text-mm-text'}>
              {INTAKE_FIELD_LABELS[field]}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
