import type { gmail_v1 } from 'googleapis';

export interface ParsedEmailLead {
  contactName: string;
  email: string;
  companyName: string;
  website?: string;
  summary: string;
  source: string;
  gmailMessageId: string;
  gmailThreadId?: string;
}

const NOREPLY_PATTERNS = [
  /^no[-_.]?reply@/i,
  /^mailer-daemon@/i,
  /^noreply@/i,
  /^notifications@cal\.com$/i,
];

const CALCOM_SIGNALS = [
  /cal\.com/i,
  /Strategy Session between/i,
  /Meeting URL:/i,
  /Company name/i,
];

export function parseFromHeader(from: string): { name: string; email: string } {
  const match = from.match(/^(?:"?([^"]*)"?\s)?<?([^>]+@[^>]+)>?$/);
  const email = (match?.[2] ?? from).trim().toLowerCase();
  const name = (match?.[1] ?? email.split('@')[0] ?? 'Unknown').trim();
  return { name, email };
}

function decodeBody(data?: string | null): string {
  if (!data) return '';
  const normalized = data.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(normalized, 'base64').toString('utf8');
}

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .trim();
}

export function extractPlainText(message: gmail_v1.Schema$Message): string {
  const payload = message.payload;
  if (!payload) return message.snippet ?? '';

  const parts: string[] = [];

  function walk(part: gmail_v1.Schema$MessagePart | undefined) {
    if (!part) return;
    if (part.mimeType === 'text/plain' && part.body?.data) {
      parts.push(decodeBody(part.body.data));
    }
    if (
      part.mimeType === 'text/html' &&
      part.body?.data &&
      parts.length === 0
    ) {
      parts.push(stripHtml(decodeBody(part.body.data)));
    }
    part.parts?.forEach(walk);
  }

  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    parts.push(decodeBody(payload.body.data));
  } else if (payload.mimeType === 'text/html' && payload.body?.data) {
    parts.push(stripHtml(decodeBody(payload.body.data)));
  }
  walk(payload);

  return parts.join('\n').trim() || message.snippet || '';
}

function isCalComBooking(from: string, subject: string, body: string): boolean {
  return CALCOM_SIGNALS.some(
    (p) => p.test(from) || p.test(subject) || p.test(body),
  );
}

/** "SCHAPIRO HELOISE - Guest heloise@..." or "Guest heloise@..." */
function extractCalComGuest(
  body: string,
): { name: string; email: string } | null {
  const lineMatch = body.match(
    /^(.+?)\s*[-–—]\s*Guest\s+([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/im,
  );
  if (lineMatch) {
    return {
      name: lineMatch[1].trim(),
      email: lineMatch[2].trim().toLowerCase(),
    };
  }

  const guestMatch = body.match(
    /Guest\s+([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/i,
  );
  if (guestMatch) {
    const email = guestMatch[1].toLowerCase();
    return { name: email.split('@')[0], email };
  }

  const betweenMatch = body.match(
    /between\s+.+\s+and\s+([^(]+?)\s*\(([a-z0-9._%+-]+@[^)]+)\)/i,
  );
  if (betweenMatch) {
    return {
      name: betweenMatch[1].trim(),
      email: betweenMatch[2].trim().toLowerCase(),
    };
  }

  return null;
}

function extractLabeledBlock(body: string, label: string): string | undefined {
  const re = new RegExp(
    `(?:^|\\n)${label}\\s*\\n+([\\s\\S]*?)(?=\\n(?:What |When\\n|Who\\n|Where\\n|Company name|Additional notes|Apps status|Meeting URL|Description\\n|$))`,
    'i',
  );
  return body.match(re)?.[1]?.trim();
}

function extractSingleLine(body: string, label: string): string | undefined {
  const re = new RegExp(`(?:^|\\n)${label}\\s*\\n([^\\n]+)`, 'i');
  return body.match(re)?.[1]?.trim();
}

function titleCaseCompany(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function guessWebsiteFromEmail(email: string): string | undefined {
  const domain = email.split('@')[1]?.toLowerCase();
  if (!domain) return undefined;
  const skip = [
    'gmail.com',
    'yahoo.com',
    'hotmail.com',
    'outlook.com',
    'icloud.com',
  ];
  if (skip.includes(domain)) return undefined;
  return `https://${domain}`;
}

function buildCalComSummary(body: string, subject: string): string {
  const when = extractSingleLine(body, 'When');
  const about = extractSingleLine(body, 'What is this meeting about?');
  const description = extractLabeledBlock(body, 'Description');
  const notes = extractLabeledBlock(body, 'Additional notes');

  return [
    `Subject: ${subject}`,
    when ? `Scheduled: ${when}` : null,
    about ? `Meeting about: ${about}` : null,
    description ? `\nDescription:\n${description}` : null,
    notes ? `\nAdditional notes:\n${notes}` : null,
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, 8000);
}

function parseGenericLead(
  from: string,
  subject: string,
  body: string,
  messageId: string,
  threadId?: string,
): ParsedEmailLead | null {
  const { name, email } = parseFromHeader(from);
  if (!email || NOREPLY_PATTERNS.some((p) => p.test(email))) return null;

  return {
    contactName: name,
    email,
    companyName:
      subject
        .replace(/^(re:|fwd:|fw:)\s*/gi, '')
        .trim()
        .slice(0, 200) || 'Unknown',
    summary: [`Subject: ${subject}`, '', body].join('\n').slice(0, 4000),
    source: 'gmail',
    gmailMessageId: messageId,
    gmailThreadId: threadId,
  };
}

export function parseMessageToLead(
  message: gmail_v1.Schema$Message,
): ParsedEmailLead | null {
  if (!message.id) return null;

  const headers = message.payload?.headers ?? [];
  const get = (name: string) =>
    headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ??
    '';

  const from = get('From');
  const subject = get('Subject');
  const body = extractPlainText(message);

  if (isCalComBooking(from, subject, body)) {
    const guest = extractCalComGuest(body);
    if (!guest) return null;

    const companyRaw = extractSingleLine(body, 'Company name') ?? guest.name;

    return {
      contactName: guest.name,
      email: guest.email,
      companyName: titleCaseCompany(companyRaw),
      website: guessWebsiteFromEmail(guest.email),
      summary: buildCalComSummary(body, subject),
      source: 'gmail-calcom',
      gmailMessageId: message.id,
      gmailThreadId: message.threadId ?? undefined,
    };
  }

  return parseGenericLead(
    from,
    subject,
    body,
    message.id,
    message.threadId ?? undefined,
  );
}
