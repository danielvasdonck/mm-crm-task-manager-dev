export type AttachmentLike = {
    extractedText: string | null;
    extractionStatus?: string | null;
    extractionMethod?: string | null;
  };
  
  export function attachmentExtractionLabel(a: AttachmentLike): {
    label: string;
    tone: 'ok' | 'warn' | 'bad';
  } {
    const chars = a.extractedText?.length ?? 0;
    const status = a.extractionStatus;
  
    if (status === 'ok' || chars >= 500) {
      return { label: `Ready for AI · ${chars.toLocaleString()} chars`, tone: 'ok' };
    }
    if (status === 'partial' || (chars > 0 && chars < 500)) {
      return {
        label: `Partial text · ${chars.toLocaleString()} chars`,
        tone: 'warn',
      };
    }
    return { label: 'No text extracted', tone: 'bad' };
  }
  
  const TONE_CLASS = {
    ok: 'text-green-700',
    warn: 'text-amber-700',
    bad: 'text-red-600',
  } as const;
  
  export function attachmentExtractionClass(tone: 'ok' | 'warn' | 'bad') {
    return TONE_CLASS[tone];
  }