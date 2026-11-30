export function questionnaireDocumentMarkdown(q: {
  content: string;
  answers?: string | null;
}): string {
  const questions = q.content.trim();
  const answers = q.answers?.trim();
  if (!answers) return questions;
  return `${questions}\n\n---\n\n## Client responses\n\n${answers}`;
}
