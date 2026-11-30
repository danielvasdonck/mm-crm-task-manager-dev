import { Injectable } from '@nestjs/common';
import { AiService } from '../ai.service';
import {
  SCOPING_BRIEF_SYSTEM_PROMPT,
  buildScopingBriefUserPrompt,
  type ScopingBriefInput,
} from '../skillpack/scoping-brief.skill';

@Injectable()
export class ScopingBriefAiWorkflow {
  constructor(private readonly ai: AiService) {}

  async run(
    input: ScopingBriefInput,
  ): Promise<{ title: string; content: string }> {
    const content = await this.ai.generate(buildScopingBriefUserPrompt(input), {
      system: SCOPING_BRIEF_SYSTEM_PROMPT,
      maxTokens: 16_384,
    });
    const titleMatch = content.match(/^#\s+(.+)/m);
    return {
      title: titleMatch?.[1]?.trim() ?? `${input.companyName} — Scoping brief`,
      content,
    };
  }
}
