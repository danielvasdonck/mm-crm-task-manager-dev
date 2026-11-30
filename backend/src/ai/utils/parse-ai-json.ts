export function parseAiJson<T>(text: string): T {
  const match = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const json = match ? match[1].trim() : text.trim();
  return JSON.parse(json) as T;
}
