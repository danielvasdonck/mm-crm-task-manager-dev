import { Injectable } from '@nestjs/common';
import { ResearchRiskLevel } from '@prisma/client';
import { AiService } from '../ai.service';
import {
  buildLeadResearchUserPrompt,
  LEAD_RESEARCH_SYSTEM_PROMPT,
  type LeadResearchSkillInput,
} from '../skillpack/lead-research.skill';
import { parseLeadResearchResponse } from '../utils/parse-lead-research-response';

export type ResearchInput = LeadResearchSkillInput;

export interface ResearchOutput {
  companySummary: string;
  services: string;
  competitors: string;
  opportunities: string;
  risks: string;
  recommendedQuestions: string;
  riskLevel: ResearchRiskLevel;
  riskSummary: string;
  rawMarkdown: string;
}

@Injectable()
export class ResearchAiWorkflow {
  constructor(private readonly ai: AiService) {}

  async run(input: ResearchInput): Promise<ResearchOutput> {
    const raw = await this.ai.generate(buildLeadResearchUserPrompt(input), {
      system: LEAD_RESEARCH_SYSTEM_PROMPT,
      maxTokens: 16_384,
    });

    const parsed = parseLeadResearchResponse(raw);

    return {
      companySummary: parsed.companySummary,
      services: parsed.services,
      competitors: parsed.competitors,
      opportunities: parsed.opportunities,
      risks: parsed.risks,
      recommendedQuestions: parsed.recommendedQuestions,
      riskLevel: parsed.riskLevel,
      riskSummary: parsed.riskSummary,
      rawMarkdown: parsed.dossierMarkdown,
    };
  }
}
