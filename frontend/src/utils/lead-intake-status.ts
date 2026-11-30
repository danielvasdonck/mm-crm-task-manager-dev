export type IntakeField =
  | 'companyName'
  | 'contactName'
  | 'email'
  | 'website';

const WEBSITE_RE = /^https:\/\/.+/i;

export const INTAKE_FIELD_LABELS: Record<IntakeField, string> = {
  companyName: 'Company',
  contactName: 'Contact name',
  email: 'Email',
  website: 'Website (https://…)',
};

export function getMissingIntakeFields(lead: {
  companyName: string;
  contactName: string;
  email: string;
  website: string | null;
}): IntakeField[] {
  const missing: IntakeField[] = [];

  const company = lead.companyName?.trim() ?? '';
  if (!company || company.toLowerCase() === 'unknown') {
    missing.push('companyName');
  }

  const contact = lead.contactName?.trim() ?? '';
  if (contact.length < 2) {
    missing.push('contactName');
  }

  if (!lead.email?.trim()) {
    missing.push('email');
  }

  const website = lead.website?.trim() ?? '';
  if (!website || !WEBSITE_RE.test(website)) {
    missing.push('website');
  }

  return missing;
}

export function isIntakeComplete(
  lead: Parameters<typeof getMissingIntakeFields>[0],
): boolean {
  return getMissingIntakeFields(lead).length === 0;
}
