import { Injectable, Logger } from '@nestjs/common';
import { AiService } from '../ai.service';
import {
  OPPORTUNITY_INSIGHT_SYSTEM_PROMPT,
  buildOpportunityInsightUserPrompt,
  type OpportunityInsightAiOutput,
  type OpportunityInsightInput,
} from '../skillpack/opportunity-insight.skill';
import { parseAiJson } from '../utils/parse-ai-json';

@Injectable()
export class OpportunityInsightWorkflow {
  private readonly logger = new Logger(OpportunityInsightWorkflow.name);

  constructor(private readonly ai: AiService) {}

  async run(
    input: OpportunityInsightInput,
  ): Promise<Partial<OpportunityInsightAiOutput>> {
    const evidenceExcerpt =
      typeof input.evidenceExcerpt === 'string'
        ? input.evidenceExcerpt
        : undefined;

    const raw = await this.ai.generate(
      buildOpportunityInsightUserPrompt({ ...input, evidenceExcerpt }),
      {
        system: OPPORTUNITY_INSIGHT_SYSTEM_PROMPT,
        maxTokens: 2048,
      },
    );

    try {
      return parseAiJson<Partial<OpportunityInsightAiOutput>>(raw);
    } catch (err) {
      this.logger.warn(`Failed to parse opportunity insight: ${err}`);
      return {};
    }
  }
}
