import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

function markdownToParagraphs(markdown: string): Paragraph[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const paragraphs: Paragraph[] = [];

  for (const line of lines) {
    const trimmed = line.trimEnd();

    if (!trimmed) {
      paragraphs.push(new Paragraph(''));
      continue;
    }

    if (trimmed.startsWith('### ')) {
      paragraphs.push(
        new Paragraph({ text: trimmed.slice(4), heading: HeadingLevel.HEADING_3 }),
      );
      continue;
    }

    if (trimmed.startsWith('## ')) {
      paragraphs.push(
        new Paragraph({ text: trimmed.slice(3), heading: HeadingLevel.HEADING_2 }),
      );
      continue;
    }

    if (trimmed.startsWith('# ')) {
      paragraphs.push(
        new Paragraph({ text: trimmed.slice(2), heading: HeadingLevel.HEADING_1 }),
      );
      continue;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      paragraphs.push(
        new Paragraph({ text: trimmed.slice(2), bullet: { level: 0 } }),
      );
      continue;
    }

    paragraphs.push(new Paragraph({ children: [new TextRun(trimmed)] }));
  }

  return paragraphs;
}

export async function markdownToDocxBuffer(
  title: string,
  markdown: string,
): Promise<Buffer> {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ text: title, heading: HeadingLevel.TITLE }),
          ...markdownToParagraphs(markdown),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

export function buildExportFilename(
  clientName: string,
  base: string,
  ext: string,
): string {
  return `${slugify(clientName)}_${base}.${ext}`;
}
