import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DocumentSlot, LeadActivityType } from '@prisma/client';
import * as fs from 'fs/promises';
import * as path from 'path';
import { KnowledgeIndexService } from '../knowledge/knowledge-index.service';
import { PrismaService } from '../prisma/prisma.service';
import { TimelineService } from '../timeline/timeline.service';
import { TextExtractionService } from './text-extraction.service';

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? 'uploads';
const MAX_AI_CHARS_PER_FILE = 24_000;

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const ALLOWED_UPLOAD_SLOTS = new Set<DocumentSlot>([
  DocumentSlot.SOURCE,
  DocumentSlot.WORK_DRAFT,
  DocumentSlot.WORK_FINAL,
  DocumentSlot.REPORTING,
  DocumentSlot.ADMIN,
]);

type AttachmentRecord =
  | {
      kind: 'client';
      attachment: Awaited<
        ReturnType<PrismaService['clientAttachment']['findUnique']>
      > &
        object;
    }
  | {
      kind: 'lead';
      attachment: Awaited<
        ReturnType<PrismaService['leadAttachment']['findUnique']>
      > &
        object;
    };

@Injectable()
export class AttachmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly textExtraction: TextExtractionService,
    private readonly timeline: TimelineService,
    private readonly knowledgeIndex: KnowledgeIndexService,
  ) {}

  findByClient(clientId: string, slot?: DocumentSlot) {
    return this.prisma.clientAttachment.findMany({
      where: { clientId, ...(slot ? { slot } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  findByLead(leadId: string, slot?: DocumentSlot) {
    return this.prisma.leadAttachment.findMany({
      where: { leadId, ...(slot ? { slot } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createForClient(
    clientId: string,
    file: Express.Multer.File,
    slot: DocumentSlot = DocumentSlot.SOURCE,
  ) {
    if (!ALLOWED_UPLOAD_SLOTS.has(slot)) {
      throw new BadRequestException(`Uploads not allowed for slot "${slot}"`);
    }

    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
    });
    if (!client) throw new NotFoundException(`Client "${clientId}" not found`);

    const { storagePath, extractedText, extractionStatus, extractionMethod } =
      await this.saveUploadedFile(file);

    const lead = await this.prisma.lead.findFirst({
      where: { clientId },
      select: { id: true },
    });

    const row = await this.prisma.clientAttachment.create({
      data: {
        clientId,
        leadId: lead?.id,
        slot,
        filename: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        storagePath,
        extractedText: extractedText,
        extractionStatus,
        extractionMethod,
        includeInAi: slot === DocumentSlot.SOURCE,
      },
    });

    await this.timeline.recordForClient(
      clientId,
      LeadActivityType.ATTACHMENT_UPLOADED,
      `File uploaded (${slot})`,
      file.originalname,
      {
        clientId,
        attachmentId: row.id,
        slot,
        filename: file.originalname,
        action: 'uploaded',
      },
    );

    this.knowledgeIndex.scheduleClientReindex(clientId);
    return row;
  }

  async createForLead(
    leadId: string,
    file: Express.Multer.File,
    slot: DocumentSlot = DocumentSlot.SOURCE,
  ) {
    if (slot !== DocumentSlot.SOURCE) {
      throw new BadRequestException('Lead uploads only support SOURCE slot');
    }

    const lead = await this.prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead) throw new NotFoundException(`Lead "${leadId}" not found`);

    const { storagePath, extractedText, extractionStatus, extractionMethod } =
      await this.saveUploadedFile(file);

    const row = await this.prisma.leadAttachment.create({
      data: {
        leadId,
        slot,
        filename: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        storagePath,
        extractedText: extractedText,
        extractionStatus,
        extractionMethod,
        includeInAi: true,
      },
    });

    await this.timeline.record(
      leadId,
      LeadActivityType.ATTACHMENT_UPLOADED,
      'Source file uploaded',
      file.originalname,
      {
        attachmentId: row.id,
        slot,
        filename: file.originalname,
        action: 'uploaded',
      },
    );

    await this.knowledgeIndex.scheduleLeadReindex(leadId);
    return row;
  }

  /** @deprecated use createForClient */
  create(clientId: string, file: Express.Multer.File, slot?: DocumentSlot) {
    return this.createForClient(clientId, file, slot);
  }

  async updateIncludeInAi(id: string, includeInAi: boolean) {
    const found = await this.findOneAny(id);
    if (found.kind === 'client') {
      const row = await this.prisma.clientAttachment.update({
        where: { id },
        data: { includeInAi },
      });
      this.knowledgeIndex.scheduleClientReindex(row.clientId);
      return row;
    }
    const row = await this.prisma.leadAttachment.update({
      where: { id },
      data: { includeInAi },
    });
    await this.knowledgeIndex.scheduleLeadReindex(row.leadId);
    return row;
  }

  async remove(id: string) {
    const found = await this.findOneAny(id);
    const { attachment } = found;

    try {
      await fs.unlink(attachment.storagePath);
    } catch {
      // file may already be gone
    }

    if (found.kind === 'client') {
      const deleted = await this.prisma.clientAttachment.delete({
        where: { id },
      });
      await this.timeline.recordForClient(
        deleted.clientId,
        LeadActivityType.ATTACHMENT_DELETED,
        `File deleted (${deleted.slot})`,
        deleted.filename,
        {
          clientId: deleted.clientId,
          attachmentId: deleted.id,
          slot: deleted.slot,
          filename: deleted.filename,
          action: 'deleted',
        },
      );
      await this.knowledgeIndex.removeSource(deleted.clientId, deleted.id);
      return deleted;
    }

    const deleted = await this.prisma.leadAttachment.delete({ where: { id } });
    await this.timeline.record(
      deleted.leadId,
      LeadActivityType.ATTACHMENT_DELETED,
      'Source file deleted',
      deleted.filename,
      {
        attachmentId: deleted.id,
        slot: deleted.slot,
        filename: deleted.filename,
        action: 'deleted',
      },
    );
    await this.knowledgeIndex.scheduleLeadReindex(deleted.leadId);
    return deleted;
  }

  async getFileForDownload(id: string) {
    const found = await this.findOneAny(id);
    const absolutePath = path.resolve(found.attachment.storagePath);
    return { attachment: found.attachment, absolutePath };
  }

  async buildAiContext(clientId: string): Promise<string> {
    const attachments = await this.prisma.clientAttachment.findMany({
      where: {
        clientId,
        slot: DocumentSlot.SOURCE,
        includeInAi: true,
        extractedText: { not: null },
      },
      orderBy: { createdAt: 'asc' },
    });
    return this.formatAiContext(attachments);
  }

  async buildAiContextForLead(leadId: string): Promise<string> {
    const attachments = await this.prisma.leadAttachment.findMany({
      where: {
        leadId,
        slot: DocumentSlot.SOURCE,
        includeInAi: true,
        extractedText: { not: null },
      },
      orderBy: { createdAt: 'asc' },
    });
    return this.formatAiContext(attachments);
  }

  async listSourceAttachmentsForLead(leadId: string) {
    return this.prisma.leadAttachment.findMany({
      where: { leadId, slot: DocumentSlot.SOURCE },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        filename: true,
        extractedText: true,
        extractionStatus: true,
        extractionMethod: true,
        includeInAi: true,
      },
    });
  }

  async listSourceAttachmentsForClient(clientId: string) {
    return this.prisma.clientAttachment.findMany({
      where: { clientId, slot: DocumentSlot.SOURCE },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        filename: true,
        extractedText: true,
        extractionStatus: true,
        extractionMethod: true,
        includeInAi: true,
      },
    });
  }

  async copyLeadAttachmentsToClient(leadId: string, clientId: string) {
    const leadFiles = await this.prisma.leadAttachment.findMany({
      where: { leadId, slot: DocumentSlot.SOURCE },
      orderBy: { createdAt: 'asc' },
    });

    for (const file of leadFiles) {
      const existing = await this.prisma.clientAttachment.findFirst({
        where: {
          clientId,
          filename: file.filename,
          slot: DocumentSlot.SOURCE,
        },
      });
      if (existing) continue;

      const buffer = await fs.readFile(file.storagePath);
      const safeName = file.filename.replace(/[^\w.\-() ]+/g, '_');
      const storagePath = path.join(
        UPLOAD_DIR,
        `${Date.now()}-leadcopy-${safeName}`,
      );
      await fs.mkdir(UPLOAD_DIR, { recursive: true });
      await fs.writeFile(storagePath, buffer);

      await this.prisma.clientAttachment.create({
        data: {
          clientId,
          leadId,
          slot: DocumentSlot.SOURCE,
          filename: file.filename,
          mimeType: file.mimeType,
          sizeBytes: file.sizeBytes,
          storagePath,
          extractedText: file.extractedText,
          extractionStatus: file.extractionStatus,
          extractionMethod: file.extractionMethod,
          includeInAi: file.includeInAi,
        },
      });
    }
  }

  private formatAiContext(
    attachments: { filename: string; extractedText: string | null }[],
  ): string {
    if (!attachments.length) return '';
    return attachments
      .map((a) => {
        const text = (a.extractedText ?? '').slice(0, MAX_AI_CHARS_PER_FILE);
        return `### ${a.filename}\n${text}`;
      })
      .join('\n\n');
  }

  private async saveUploadedFile(file: Express.Multer.File) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('File is required');
    }
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException(
        'Unsupported file type. Allowed: PDF, DOCX, TXT, XLSX',
      );
    }

    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    const safeName = file.originalname.replace(/[^\w.\-() ]+/g, '_');
    const storagePath = path.join(UPLOAD_DIR, `${Date.now()}-${safeName}`);
    await fs.writeFile(storagePath, file.buffer);
    const extraction = await this.textExtraction.extractFromFile(
      file.mimetype,
      storagePath,
    );
    return {
      storagePath,
      extractedText: extraction.text,
      extractionStatus: extraction.status,
      extractionMethod: extraction.method,
    };
  }

  private async findOneAny(id: string): Promise<AttachmentRecord> {
    const clientAttachment = await this.prisma.clientAttachment.findUnique({
      where: { id },
    });
    if (clientAttachment) {
      return { kind: 'client', attachment: clientAttachment };
    }

    const leadAttachment = await this.prisma.leadAttachment.findUnique({
      where: { id },
    });
    if (leadAttachment) {
      return { kind: 'lead', attachment: leadAttachment };
    }

    throw new NotFoundException(`Attachment "${id}" not found`);
  }
}
