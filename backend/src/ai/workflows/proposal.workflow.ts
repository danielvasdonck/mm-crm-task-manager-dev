import { Injectable } from '@nestjs/common';
import { AiService } from '../ai.service';
import {
  PROPOSAL_DRAFT_SYSTEM_PROMPT,
  buildProposalDraftUserPrompt,
  type ProposalDraftInput,
} from '../skillpack/proposal-draft.skill';

@Injectable()
export class ProposalAiWorkflow {
  constructor(private readonly ai: AiService) {}

  async run(
    input: ProposalDraftInput,
  ): Promise<{ title: string; content: string }> {
    const content = await this.ai.generate(
      buildProposalDraftUserPrompt(input),
      {
        system: PROPOSAL_DRAFT_SYSTEM_PROMPT,
        maxTokens: 16_384,
      },
    );
    const titleMatch = content.match(/^#\s+(.+)/m);
    return {
      title:
        titleMatch?.[1]?.trim() ?? `${input.companyName} — Proposal (draft)`,
      content,
    };
  }
}
