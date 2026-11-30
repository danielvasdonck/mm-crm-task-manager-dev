export interface ParsedIntake {
    subject?: string;
    scheduled?: string;
    meetingAbout?: string;
    description?: string;
    additionalNotes?: string;
    rawSummary?: string;
  }
  
  function extractAfterLabel(text: string, label: string): string | undefined {
    const re = new RegExp(
      `(?:^|\\n)${label}\\s*\\n+([\\s\\S]*?)(?=\\n(?:Subject:|Scheduled:|Meeting about:|Description:|Additional notes:|$))`,
      'i',
    );
    return text.match(re)?.[1]?.trim();
  }
  
  function extractInline(text: string, label: string): string | undefined {
    const re = new RegExp(`(?:^|\\n)${label}:\\s*(.+)$`, 'im');
    return text.match(re)?.[1]?.trim();
  }
  
  export function parseLeadIntake(summary: string | null): ParsedIntake {
    if (!summary?.trim()) return {};
  
    const subject = extractInline(summary, 'Subject');
    const scheduled = extractInline(summary, 'Scheduled');
    const meetingAbout = extractInline(summary, 'Meeting about');
    const description = extractAfterLabel(summary, 'Description:');
    const additionalNotes = extractAfterLabel(summary, 'Additional notes:');
  
    const hasStructured =
      subject || scheduled || meetingAbout || description || additionalNotes;
  
    if (hasStructured) {
      return { subject, scheduled, meetingAbout, description, additionalNotes };
    }
  
    return { rawSummary: summary };
  }