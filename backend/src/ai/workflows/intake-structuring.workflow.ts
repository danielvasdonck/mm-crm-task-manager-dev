import { Injectable } from '@nestjs/common';
import { AiService } from '../ai.service';
import {
  buildIntakeStructuringUserPrompt,
  INTAKE_STRUCTURING_SYSTEM_PROMPT,
  type IntakeStructuringInput,
  type IntakeStructuringOutput,
} from '../skillpack/intake-structuring.skill';
import { parseIntakeStructureResponse } from '../utils/parse-intake-structure-response';

@Injectable()
export class IntakeStructuringAiWorkflow {
  constructor(private readonly ai: AiService) {}

  async run(input: IntakeStructuringInput): Promise<IntakeStructuringOutput> {
    const raw = await this.ai.generate(
      buildIntakeStructuringUserPrompt(input),
      {
        system: INTAKE_STRUCTURING_SYSTEM_PROMPT,
        maxTokens: 4096,
      },
    );
    return parseIntakeStructureResponse(raw);
  }
}
