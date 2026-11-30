import { ResearchRiskLevel } from '@prisma/client';
import { parseAiJson } from './parse-ai-json';
import {
  inferRiskLevelFromText,
  normalizeRiskLevel,
} from './research-risk.util';

const DOSSIER_MARKER = '---DOSSIER---';
const META_MARKER = '---META---';

export interface ParsedLeadResearch {
  dossierMarkdown: string;
  companySummary: string;
  services: string;
  competitors: string;
  opportunities: string;
  risks: string;
  recommendedQuestions: string;
  riskLevel: ResearchRiskLevel;
  riskSummary: string;
}

type MetaFields = Omit<ParsedLeadResearch, 'dossierMarkdown'>;

function extractSection(markdown: string, heading: string): string {
  const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = markdown.match(
    new RegExp(`## ${escaped}\\s*\\n([\\s\\S]*?)(?=\\n## |$)`, 'i'),
  );
  return match?.[1]?.trim() ?? '';
}

function metaFromDossier(dossierMarkdown: string): Omit<MetaFields, 'riskLevel' | 'riskSummary'> {
  return {
    companySummary: extractSection(dossierMarkdown, 'Executive summary'),
    services: extractSection(dossierMarkdown, 'Company & offering'),
    competitors: extractSection(dossierMarkdown, 'Market & competitive context'),
    opportunities: extractSection(
      dossierMarkdown,
      'Mind Melt fit & opportunities',
    ),
    risks: extractSection(dossierMarkdown, 'Risks & qualification flags'),
    recommendedQuestions: extractSection(
      dossierMarkdown,
      'Recommended discovery questions',
    ),
  };
}

function resolveRiskFields(
  meta: Partial<MetaFields> & { risks?: string },
): Pick<MetaFields, 'riskLevel' | 'riskSummary'> {
  const risks = meta.risks ?? '';
  const level =
    normalizeRiskLevel(meta.riskLevel as string | undefined) ??
    inferRiskLevelFromText(risks);
  const summary =
    meta.riskSummary?.trim() ||
    (level === 'CLEAR'
      ? 'No significant qualification risks identified.'
      : risks.split('\n')[0]?.slice(0, 200) ||
        'Review risks in the research dossier.');
  return { riskLevel: level, riskSummary: summary };
}

function parseDelimiterFormat(text: string): ParsedLeadResearch | null {
  const metaIdx = text.indexOf(META_MARKER);
  if (metaIdx === -1) return null;

  let dossier = text.slice(0, metaIdx).trim();
  if (dossier.startsWith(DOSSIER_MARKER)) {
    dossier = dossier.slice(DOSSIER_MARKER.length).trim();
  }

  const metaRaw = text.slice(metaIdx + META_MARKER.length).trim();
  let meta: Partial<MetaFields>;
  try {
    meta = parseAiJson<Partial<MetaFields>>(metaRaw);
  } catch {
    meta = metaFromDossier(dossier);
  }

  const base = { ...metaFromDossier(dossier), ...meta };
  const risk = resolveRiskFields(base);

  return { dossierMarkdown: dossier, ...base, ...risk };
}

function parseLegacyJsonFormat(text: string): ParsedLeadResearch | null {
  try {
    const parsed = parseAiJson<ParsedLeadResearch>(text);
    if (parsed.dossierMarkdown?.trim()) {
      const risk = resolveRiskFields(parsed);
      return { ...parsed, ...risk };
    }
  } catch {
    // not legacy JSON
  }
  return null;
}

function parseMarkdownOnly(text: string): ParsedLeadResearch | null {
  const looksLikeDossier =
    text.startsWith('#') ||
    text.includes('## Executive summary') ||
    text.includes(DOSSIER_MARKER);

  if (!looksLikeDossier) return null;

  let dossier = text;
  if (dossier.startsWith(DOSSIER_MARKER)) {
    dossier = dossier.slice(DOSSIER_MARKER.length).trim();
  }

  const base = metaFromDossier(dossier);
  const risk = resolveRiskFields(base);
  return { dossierMarkdown: dossier, ...base, ...risk };
}

export function parseLeadResearchResponse(raw: string): ParsedLeadResearch {
  const text = raw.trim();

  const parsed =
    parseDelimiterFormat(text) ??
    parseLegacyJsonFormat(text) ??
    parseMarkdownOnly(text);

  if (!parsed?.dossierMarkdown?.trim()) {
    throw new Error(
      `Could not parse lead research response (length ${text.length})`,
    );
  }

  return parsed;
}
