import { parseAiJson } from './parse-ai-json';

const ANALYSIS_MARKER = '---ANALYSIS---';
const META_MARKER = '---META---';

export type ParsedSituationalAnalysisMeta = {
  summary: string;
  businessGoals: string;
  painPoints: string;
  currentMarketing: string;
  decisionMakers: string;
  budgetSignals: string;
  missingInformation: string;
};

export type ParsedSituationalAnalysis = ParsedSituationalAnalysisMeta & {
  title: string;
  contentMarkdown: string;
};

function extractSection(markdown: string, heading: string): string {
  const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = markdown.match(
    new RegExp(`## ${escaped}\\s*\\n([\\s\\S]*?)(?=\\n## |$)`, 'i'),
  );
  return match?.[1]?.trim() ?? '';
}

function metaFromMarkdown(markdown: string): ParsedSituationalAnalysisMeta {
  const summary = extractSection(markdown, 'Executive summary');
  return {
    summary: summary || markdown.slice(0, 500),
    businessGoals: extractSection(markdown, 'Business goals & context'),
    painPoints: extractSection(markdown, 'Pain points & constraints'),
    currentMarketing: extractSection(
      markdown,
      'Current marketing / Japan readiness',
    ),
    decisionMakers: extractSection(
      markdown,
      'Decision makers & buying process',
    ),
    budgetSignals: extractSection(markdown, 'Budget & urgency signals'),
    missingInformation: extractSection(markdown, 'Missing information'),
  };
}

function parseDelimiterFormat(text: string): ParsedSituationalAnalysis | null {
  const metaIdx = text.indexOf(META_MARKER);
  if (metaIdx === -1) return null;

  let markdown = text.slice(0, metaIdx).trim();
  if (markdown.startsWith(ANALYSIS_MARKER)) {
    markdown = markdown.slice(ANALYSIS_MARKER.length).trim();
  }

  const metaRaw = text.slice(metaIdx + META_MARKER.length).trim();
  let meta: Partial<ParsedSituationalAnalysisMeta>;
  try {
    meta = parseAiJson<Partial<ParsedSituationalAnalysisMeta>>(metaRaw);
  } catch {
    meta = metaFromMarkdown(markdown);
  }

  const fromMd = metaFromMarkdown(markdown);
  const merged = { ...fromMd, ...meta };

  const titleMatch = markdown.match(/^#\s+(.+)/m);
  return {
    title:
      titleMatch?.[1]?.trim()?.replace(/\s*—\s*Situational analysis$/i, '') ??
      'Situational analysis',
    contentMarkdown: markdown,
    summary: merged.summary?.trim() || fromMd.summary,
    businessGoals: merged.businessGoals?.trim() ?? '',
    painPoints: merged.painPoints?.trim() ?? '',
    currentMarketing: merged.currentMarketing?.trim() ?? '',
    decisionMakers: merged.decisionMakers?.trim() ?? '',
    budgetSignals: merged.budgetSignals?.trim() ?? '',
    missingInformation: merged.missingInformation?.trim() ?? '',
  };
}

function parseMarkdownOnly(text: string): ParsedSituationalAnalysis | null {
  const looksLikeAnalysis =
    text.startsWith('#') || text.includes('## Executive summary');
  if (!looksLikeAnalysis) return null;

  let markdown = text;
  if (markdown.startsWith(ANALYSIS_MARKER)) {
    markdown = markdown.slice(ANALYSIS_MARKER.length).trim();
  }

  const meta = metaFromMarkdown(markdown);
  const titleMatch = markdown.match(/^#\s+(.+)/m);

  return {
    title: titleMatch?.[1]?.trim() ?? 'Situational analysis',
    contentMarkdown: markdown,
    ...meta,
  };
}

export function parseSituationalAnalysisResponse(
  raw: string,
  companyName: string,
): ParsedSituationalAnalysis {
  const text = raw.trim();
  const parsed = parseDelimiterFormat(text) ?? parseMarkdownOnly(text);

  if (!parsed?.contentMarkdown?.trim()) {
    throw new Error(
      `Could not parse situational analysis response (length ${text.length})`,
    );
  }

  if (!parsed.title || parsed.title === 'Situational analysis') {
    parsed.title = `${companyName} — Situational analysis`;
  }

  return parsed;
}
