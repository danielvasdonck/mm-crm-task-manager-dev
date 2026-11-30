import { Injectable } from '@nestjs/common';
import { AiService } from '../ai.service';
import {
  SITUATIONAL_ANALYSIS_SYSTEM_PROMPT,
  buildSituationalAnalysisUserPrompt,
  type SituationalAnalysisInput,
  type SituationalAnalysisOutput,
} from '../skillpack/situational-analysis.skill';
import { parseSituationalAnalysisResponse } from '../utils/parse-situational-analysis-response';

@Injectable()
export class DiscoveryAnalysisAiWorkflow {
  constructor(private readonly ai: AiService) {}

  async run(input: SituationalAnalysisInput): Promise<SituationalAnalysisOutput> {
    const raw = await this.ai.generate(
      buildSituationalAnalysisUserPrompt(input),
      {
        system: SITUATIONAL_ANALYSIS_SYSTEM_PROMPT,
        maxTokens: 16_384,
      },
    );

    const parsed = parseSituationalAnalysisResponse(raw, input.companyName);

    return {
      title: parsed.title,
      content: parsed.contentMarkdown,
      summary: parsed.summary,
      businessGoals: parsed.businessGoals,
      painPoints: parsed.painPoints,
      currentMarketing: parsed.currentMarketing,
      decisionMakers: parsed.decisionMakers,
      budgetSignals: parsed.budgetSignals,
      missingInformation: parsed.missingInformation,
    };
  }
}