export type LeadResearchDeterministicChecks = {
  emailDomain: string | null;
  websiteHost: string | null;
  domainsMatch: boolean | null;
  isFreeEmail: boolean;
  flags: string[];
  summaryMarkdown: string;
};

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.jp',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'icloud.com',
  'me.com',
  'proton.me',
  'protonmail.com',
  'aol.com',
  'mail.com',
  'gmx.com',
  'yandex.com',
  '163.com',
  'qq.com',
]);

function normalizeHost(input: string | null | undefined): string | null {
  if (!input?.trim()) return null;
  try {
    const withProto = input.includes('://') ? input : `https://${input}`;
    return new URL(withProto).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return null;
  }
}

function emailDomain(email: string): string | null {
  const parts = email.trim().toLowerCase().split('@');
  if (parts.length !== 2 || !parts[1]) return null;
  return parts[1];
}

/** Same org domain or subdomain (e.g. mail.acme.com vs acme.com) */
function hostsRelated(a: string, b: string): boolean {
  if (a === b) return true;
  return a.endsWith(`.${b}`) || b.endsWith(`.${a}`);
}

export function runLeadResearchDeterministicChecks(input: {
  email: string;
  website?: string | null;
}): LeadResearchDeterministicChecks {
  const emailDom = emailDomain(input.email);
  const websiteHost = normalizeHost(input.website);
  const isFreeEmail = emailDom ? FREE_EMAIL_DOMAINS.has(emailDom) : false;

  const flags: string[] = [];

  if (!emailDom) flags.push('Invalid or missing email domain');
  if (isFreeEmail)
    flags.push('Contact uses a free email provider (B2B qualification flag)');

  let domainsMatch: boolean | null = null;
  if (emailDom && websiteHost) {
    domainsMatch = hostsRelated(emailDom, websiteHost);
    if (!domainsMatch) {
      flags.push(
        `Email domain (${emailDom}) does not match website host (${websiteHost})`,
      );
    }
  } else if (emailDom && !websiteHost) {
    flags.push(
      'No website URL on lead — cannot verify email vs company domain',
    );
  }

  const lines = [
    '## Deterministic checks (computed by CRM — treat as facts)',
    `- Contact email domain: ${emailDom ?? 'unknown'}`,
    `- Website host: ${websiteHost ?? 'unknown'}`,
    `- Email vs website domain match: ${
      domainsMatch === null
        ? 'unknown (missing data)'
        : domainsMatch
          ? 'yes'
          : 'no'
    }`,
    `- Free email provider: ${isFreeEmail ? 'yes' : 'no'}`,
  ];

  if (flags.length) {
    lines.push('', '### Flags', ...flags.map((f) => `- ${f}`));
  } else {
    lines.push('', 'No deterministic flags raised.');
  }

  return {
    emailDomain: emailDom,
    websiteHost,
    domainsMatch,
    isFreeEmail,
    flags,
    summaryMarkdown: lines.join('\n'),
  };
}
