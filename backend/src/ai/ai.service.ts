import { Inject, Injectable } from '@nestjs/common';
import { AI_PROVIDER } from './ai-provider.interface';
import type { AIProvider, AiGenerateOptions } from './ai-provider.interface';
import { AiUsageService } from '../ai-usage/ai-usage.service';

@Injectable()
export class AiService {
  constructor(
    @Inject(AI_PROVIDER) private readonly provider: AIProvider,
    private readonly usage: AiUsageService,
  ) {}

  async generate(prompt: string, options?: AiGenerateOptions): Promise<string> {
    const result = await this.provider.generate(prompt, options);
    await this.usage.logGeneration(result);
    return result.text;
  }
}
