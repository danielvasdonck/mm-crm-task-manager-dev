import { mdToPdf } from 'md-to-pdf';

export async function markdownToPdfBuffer(
  title: string,
  markdown: string,
): Promise<Buffer> {
  const content = `# ${title}\n\n${markdown}`;
  const result = await mdToPdf(
    { content },
    { launch_options: { args: ['--no-sandbox', '--disable-setuid-sandbox'] } },
  );

  if (!result?.content) {
    throw new Error('PDF generation failed');
  }

  return Buffer.from(result.content);
}
