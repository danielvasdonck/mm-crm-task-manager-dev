import { Injectable } from '@nestjs/common';
import { AiService } from '../ai.service';
import {
  WORK_PLAN_SYSTEM_PROMPT,
  buildWorkPlanUserPrompt,
  type WorkPlanInput,
} from '../skillpack/work-plan.skill';

@Injectable()
export class WorkPlanAiWorkflow {
  constructor(private readonly ai: AiService) {}

  async run(input: WorkPlanInput): Promise<{ title: string; content: string }> {
    const content = await this.ai.generate(buildWorkPlanUserPrompt(input), {
      system: WORK_PLAN_SYSTEM_PROMPT,
      maxTokens: 16_384,
    });
    const titleMatch = content.match(/^#\s+(.+)/m);
    return {
      title: titleMatch?.[1]?.trim() ?? `${input.companyName} — Work plan`,
      content,
    };
  }
}