import { Injectable } from '@nestjs/common';
import { AiService } from '../ai.service';
import {
  QUESTIONNAIRE_SYSTEM_PROMPT,
  buildQuestionnaireUserPrompt,
  type QuestionnaireSkillInput,
} from '../skillpack/questionnaire.skill';

export interface QuestionnaireOutput {
  title: string;
  content: string;
}

@Injectable()
export class QuestionnaireAiWorkflow {
  constructor(private readonly ai: AiService) {}

  async run(input: QuestionnaireSkillInput): Promise<QuestionnaireOutput> {
    const content = await this.ai.generate(
      buildQuestionnaireUserPrompt(input),
      {
        system: QUESTIONNAIRE_SYSTEM_PROMPT,
        maxTokens: 8192,
      },
    );

    const titleMatch = content.match(/^#\s+(.+)/m);
    return {
      title:
        titleMatch?.[1]?.trim() ??
        `${input.companyName} Discovery Questionnaire`,
      content,
    };
  }
}