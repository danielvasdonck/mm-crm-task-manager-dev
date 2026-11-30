import { Injectable } from '@nestjs/common';
import { AiService } from '../ai.service';
import {
  ADMIN_PACK_SYSTEM_PROMPT,
  buildAdminPackUserPrompt,
  type AdminPackInput,
} from '../skillpack/admin-pack.skill';

@Injectable()
export class AdminPackAiWorkflow {
  constructor(private readonly ai: AiService) {}

  async run(
    input: AdminPackInput,
  ): Promise<{ title: string; content: string }> {
    const content = await this.ai.generate(buildAdminPackUserPrompt(input), {
      system: ADMIN_PACK_SYSTEM_PROMPT,
      maxTokens: 12_288,
    });
    const titleMatch = content.match(/^#\s+(.+)/m);
    return {
      title: titleMatch?.[1]?.trim() ?? `${input.companyName} — Admin pack`,
      content,
    };
  }
}
