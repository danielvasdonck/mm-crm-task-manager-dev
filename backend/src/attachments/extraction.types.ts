export type ExtractionStatus = 'ok' | 'partial' | 'failed';
export type ExtractionMethod =
  | 'opendataloader'
  | 'markitdown'
  | 'mammoth'
  | 'pdf-parse'
  | 'text'
  | 'none';

export interface ExtractionResult {
  text: string | null;
  status: ExtractionStatus;
  method: ExtractionMethod;
}

export function classifyExtraction(
  text: string | null,
  method: ExtractionMethod,
): ExtractionResult {
  const trimmed = text?.trim() ?? '';
  if (!trimmed) {
    return { text: null, status: 'failed', method: 'none' };
  }
  if (trimmed.length < 200) {
    return { text: trimmed, status: 'partial', method };
  }
  return { text: trimmed, status: 'ok', method };
}
