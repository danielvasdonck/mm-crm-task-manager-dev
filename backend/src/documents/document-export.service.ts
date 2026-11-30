import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ZipArchive } from 'archiver';
import { PassThrough } from 'stream';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentsService } from './documents.service';
import { EXPORT_ORDER, ExportableDocument } from './document-export.types';
import {
  buildExportFilename,
  markdownToDocxBuffer,
} from './markdown-to-docx.util';
import { markdownToPdfBuffer } from './markdown-to-pdf.util';

type ExportFormat = 'pdf' | 'docx';
type ExportBundle = 'zip' | 'combined';

@Injectable()
export class DocumentExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documents: DocumentsService,
  ) {}

  async exportClientDocuments(
    clientId: string,
    format: ExportFormat,
    bundle: ExportBundle = 'zip',
  ): Promise<{ buffer: Buffer; filename: string; mimeType: string }> {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      select: { name: true },
    });
    if (!client) throw new NotFoundException(`Client "${clientId}" not found`);

    const items = await this.collectClientExportables(clientId);
    if (items.length === 0) {
      throw new BadRequestException('No generated reports to export');
    }

    const slug = client.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase();

    if (bundle === 'combined') {
      const combinedMarkdown = items
        .map((item) => `# ${item.title}\n\n${item.markdown}`)
        .join('\n\n---\n\n');

      const buffer =
        format === 'docx'
          ? await markdownToDocxBuffer(`${client.name} — Reports`, combinedMarkdown)
          : await markdownToPdfBuffer(`${client.name} — Reports`, combinedMarkdown);

      return {
        buffer,
        filename: buildExportFilename(client.name, 'all-reports', format),
        mimeType: this.mimeType(format),
      };
    }

    const zipBuffer = await this.buildZip(client.name, items, format);
    return {
      buffer: zipBuffer,
      filename: `${slug}_reports.zip`,
      mimeType: 'application/zip',
    };
  }

  async exportSingleDocument(
    documentId: string,
    format: ExportFormat,
  ): Promise<{ buffer: Buffer; filename: string; mimeType: string }> {
    const doc = await this.documents.findOne(documentId);
    if (!doc.contentMarkdown?.trim()) {
      throw new BadRequestException('Document has no content to export');
    }

    const client = await this.prisma.client.findUnique({
      where: { id: doc.clientId },
      select: { name: true },
    });

    const base = doc.mergeKey ?? doc.slot.toLowerCase();
    const buffer =
      format === 'docx'
        ? await markdownToDocxBuffer(doc.title, doc.contentMarkdown)
        : await markdownToPdfBuffer(doc.title, doc.contentMarkdown);

    return {
      buffer,
      filename: buildExportFilename(client?.name ?? 'client', base, format),
      mimeType: this.mimeType(format),
    };
  }

  private mimeType(format: ExportFormat): string {
    return format === 'docx'
      ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      : 'application/pdf';
  }

  private async collectClientExportables(
    clientId: string,
  ): Promise<ExportableDocument[]> {
    const docs = await this.documents.findAllByClient(clientId);
    const items: ExportableDocument[] = [];
    const usedIds = new Set<string>();

    for (const rule of EXPORT_ORDER) {
      const matches = docs.filter((d) => {
        if (!d.contentMarkdown?.trim()) return false;
        if (rule.mergeKey) return d.mergeKey === rule.mergeKey;
        if (rule.slot === 'REPORTING') {
          return d.slot === rule.slot && d.mergeKey !== 'reporting-summary';
        }
        if (rule.slot === 'ADMIN') {
          return d.slot === rule.slot && d.mergeKey !== 'admin-pack';
        }
        return false;
      });

      matches
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .forEach((doc, index) => {
          if (usedIds.has(doc.id)) return;
          usedIds.add(doc.id);
          const suffix = matches.length > 1 ? `-${index + 1}` : '';
          items.push({
            filenameBase: `${rule.prefix}-${rule.label.toLowerCase().replace(/\s+/g, '-')}${suffix}`,
            title: doc.title,
            markdown: doc.contentMarkdown!,
          });
        });
    }

    return items;
  }

  private async buildZip(
    clientName: string,
    items: ExportableDocument[],
    format: ExportFormat,
  ): Promise<Buffer> {
    const archive = new ZipArchive({ zlib: { level: 9 } });
    const stream = new PassThrough();
    const chunks: Buffer[] = [];

    stream.on('data', (chunk: Buffer) => chunks.push(chunk));

    const done = new Promise<Buffer>((resolve, reject) => {
      stream.on('end', () => resolve(Buffer.concat(chunks)));
      archive.on('error', reject);
    });

    archive.pipe(stream);

    for (const item of items) {
      const buffer =
        format === 'docx'
          ? await markdownToDocxBuffer(item.title, item.markdown)
          : await markdownToPdfBuffer(item.title, item.markdown);

      archive.append(buffer, {
        name: buildExportFilename(clientName, item.filenameBase, format),
      });
    }

    await archive.finalize();
    return done;
  }
}
