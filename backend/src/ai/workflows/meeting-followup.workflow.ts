import { Injectable } from '@nestjs/common';
import { AiService } from '../ai.service';
import {
  MEETING_FOLLOWUP_SYSTEM_PROMPT,
  buildMeetingFollowupUserPrompt,
  type MeetingFollowupInput,
} from '../skillpack/meeting-followup-questions.skill';

@Injectable()
export class MeetingFollowupAiWorkflow {
  constructor(private readonly ai: AiService) {}

  async run(
    input: MeetingFollowupInput,
  ): Promise<{ title: string; content: string }> {
    const content = await this.ai.generate(
      buildMeetingFollowupUserPrompt(input),
      {
        system: MEETING_FOLLOWUP_SYSTEM_PROMPT,
        maxTokens: 8192,
      },
    );
    const titleMatch = content.match(/^#\s+(.+)/m);
    return {
      title:
        titleMatch?.[1]?.trim() ?? `${input.companyName} — Follow-up questions`,
      content,
    };
  }
}
