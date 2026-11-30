import { Injectable, NotFoundException } from '@nestjs/common';
import { DocumentKind, DocumentSlot, LeadActivityType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TimelineService } from '../timeline/timeline.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { KnowledgeIndexService } from '../knowledge/knowledge-index.service';

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly timeline: TimelineService,
    private readonly knowledgeIndex: KnowledgeIndexService,
  ) {}

  private async logDocument(
    clientId: string,
    type: LeadActivityType,
    title: string,
    doc: {
      id: string;
      title: string;
      slot: DocumentSlot;
      mergeKey: string | null;
    },
    action: string,
  ) {
    await this.timeline.recordForClient(clientId, type, title, doc.title, {
      clientId,
      documentId: doc.id,
      slot: doc.slot,
      mergeKey: doc.mergeKey,
      action,
    });
  }

  findAllByClient(clientId: string, slot?: DocumentSlot) {
    return this.prisma.clientDocument.findMany({
      where: { clientId, ...(slot ? { slot } : {}) },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const doc = await this.prisma.clientDocument.findUnique({ where: { id } });
    if (!doc) throw new NotFoundException(`Document "${id}" not found`);
    return doc;
  }

  async create(clientId: string, dto: CreateDocumentDto) {
    await this.assertClient(clientId);
    const doc = await this.prisma.clientDocument.create({
      data: {
        clientId,
        slot: dto.slot,
        kind: dto.kind ?? DocumentKind.OTHER,
        title: dto.title,
        contentMarkdown: dto.contentMarkdown,
        mergeKey: dto.mergeKey,
      },
    });

    await this.logDocument(
      clientId,
      LeadActivityType.DOCUMENT_CREATED,
      'Document created',
      doc,
      'created',
    );

    this.knowledgeIndex.scheduleClientReindex(clientId);
    return doc;
  }

  async upsertByMergeKey(
    clientId: string,
    mergeKey: string,
    data: {
      slot: DocumentSlot;
      kind: DocumentKind;
      title: string;
      contentMarkdown?: string | null;
      leadId?: string;
    },
  ) {
    await this.assertClient(clientId);
    const doc = await this.prisma.clientDocument.upsert({
      where: { clientId_mergeKey: { clientId, mergeKey } },
      create: {
        clientId,
        mergeKey,
        slot: data.slot,
        kind: data.kind,
        title: data.title,
        contentMarkdown: data.contentMarkdown ?? undefined,
        leadId: data.leadId,
      },
      update: {
        title: data.title,
        contentMarkdown: data.contentMarkdown ?? undefined,
        leadId: data.leadId,
      },
    });
    this.knowledgeIndex.scheduleClientReindex(clientId);
    return doc;
  }

  async update(id: string, dto: UpdateDocumentDto) {
    const existing = await this.findOne(id);

    const doc = await this.prisma.clientDocument.update({
      where: { id },
      data: dto,
    });

    if (
      dto.slot === DocumentSlot.WORK_FINAL &&
      existing.slot !== DocumentSlot.WORK_FINAL
    ) {
      await this.logDocument(
        existing.clientId,
        LeadActivityType.DOCUMENT_PROMOTED,
        'Deliverable marked final',
        doc,
        'promoted',
      );
    } else {
      await this.logDocument(
        existing.clientId,
        LeadActivityType.DOCUMENT_EDITED,
        'Document updated',
        doc,
        'edited',
      );
    }

    this.knowledgeIndex.scheduleClientReindex(doc.clientId);
    return doc;
  }

  async remove(id: string) {
    const existing = await this.findOne(id);
    const deleted = await this.prisma.clientDocument.delete({ where: { id } });

    await this.logDocument(
      existing.clientId,
      LeadActivityType.DOCUMENT_DELETED,
      'Document deleted',
      existing,
      'deleted',
    );

    await this.knowledgeIndex.removeSource(existing.clientId, existing.id);
    return deleted;
  }

  private async assertClient(clientId: string) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
    });
    if (!client) throw new NotFoundException(`Client "${clientId}" not found`);
  }
}
