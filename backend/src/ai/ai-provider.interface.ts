export type AiTokenUsage = {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
};

export type AiGenerateResult = {
  text: string;
  model: string;
  usage: AiTokenUsage;
};

export interface AiGenerateOptions {
  system?: string;
  maxTokens?: number;
  skill?: string;
  jsonSchema?: object;
}

export interface AIProvider {
  generate(prompt: string, options?: AiGenerateOptions): Promise<AiGenerateResult>;
}

export const AI_PROVIDER = Symbol('AI_PROVIDER');
