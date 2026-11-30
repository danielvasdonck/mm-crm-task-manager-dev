import { Injectable } from '@nestjs/common';
import { AiService } from '../ai.service';
import {
  REPORTING_SUMMARY_SYSTEM_PROMPT,
  buildReportingSummaryUserPrompt,
  type ReportingSummaryInput,
} from '../skillpack/reporting-summary.skill';

@Injectable()
export class ReportingSummaryAiWorkflow {
  constructor(private readonly ai: AiService) {}

  async run(
    input: ReportingSummaryInput,
  ): Promise<{ title: string; content: string }> {
    const content = await this.ai.generate(
      buildReportingSummaryUserPrompt(input),
      {
        system: REPORTING_SUMMARY_SYSTEM_PROMPT,
        maxTokens: 16_384,
      },
    );
    const titleMatch = content.match(/^#\s+(.+)/m);
    return {
      title:
        titleMatch?.[1]?.trim() ?? `${input.companyName} — Reporting summary`,
      content,
    };
  }
}
