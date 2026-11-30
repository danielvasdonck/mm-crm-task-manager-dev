import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ClientEngagementStage,
  DealStage,
  DocumentKind,
  DocumentSlot,
  LeadActivityType,
  LeadStatus,
  PipelineStage,
} from '@prisma/client';
import { KnowledgeIndexService } from '../knowledge/knowledge-index.service';
import { PrismaService } from '../prisma/prisma.service';
import { TimelineService } from '../timeline/timeline.service';
import { DocumentsService } from '../documents/documents.service';
import { splitContactName } from './utils/split-contact-name';
import { AttachmentsService } from '../attachments/attachments.service';
import { questionnaireDocumentMarkdown } from './questionnaire-document.util';

@Injectable()
export class LeadPromotionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly timeline: TimelineService,
    private readonly documents: DocumentsService,
    private readonly attachments: AttachmentsService,
    private readonly knowledgeIndex: KnowledgeIndexService,
  ) {}

  async promoteToClient(leadId: string) {
    const lead = await this.prisma.lead.findUnique({
      where: { id: leadId },
      include: {
        researchBrief: true,
        meetings: {
          include: { analysis: true },
          orderBy: { createdAt: 'asc' },
        },
        questionnaires: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!lead) throw new NotFoundException(`Lead "${leadId}" not found`);

    if (lead.pipelineStage === PipelineStage.ARCHIVED) {
      throw new BadRequestException('Archived leads cannot be promoted');
    }
    if (lead.pipelineStage === PipelineStage.LEAD) {
      throw new BadRequestException(
        'Accept the lead before starting proposal work',
      );
    }
    if (lead.status === LeadStatus.DISQUALIFIED) {
      throw new BadRequestException('Disqualified leads cannot be promoted');
    }

    if (lead.clientId) {
      const client = await this.prisma.client.findUnique({
        where: { id: lead.clientId },
        include: { contacts: true, deals: true },
      });
      if (!client) {
        throw new NotFoundException(
          `Linked client "${lead.clientId}" not found`,
        );
      }

      if (lead.pipelineStage !== PipelineStage.CLIENT) {
        await this.prisma.lead.update({
          where: { id: leadId },
          data: { pipelineStage: PipelineStage.CLIENT },
        });
      }

      await this.copyDossierToClient(lead, client.id);
      await this.copyAttachmentsToClient(lead.id, client.id);
      await this.copyMeetingsAndQuestionnairesToClient(lead, client.id);
      await this.copyAnalysisToClient(lead, client.id);

      this.knowledgeIndex.scheduleClientReindex(client.id);

      const syncedLead = await this.prisma.lead.findUniqueOrThrow({
        where: { id: leadId },
      });
      return { lead: syncedLead, client };
    }

    const promotableStatuses: LeadStatus[] = [
      LeadStatus.RESEARCH_COMPLETE,
      LeadStatus.DISCOVERY_SCHEDULED,
      LeadStatus.DISCOVERY_COMPLETE,
      LeadStatus.QUESTIONNAIRE_GENERATED,
      LeadStatus.QUESTIONNAIRE_SENT,
      LeadStatus.QUALIFIED,
    ];

    if (
      lead.pipelineStage === PipelineStage.CONTACT &&
      !promotableStatuses.includes(lead.status)
    ) {
      throw new BadRequestException(
        'Approve the research dossier before promoting to client',
      );
    }

    const { firstName, lastName } = splitContactName(lead.contactName);

    const result = await this.prisma.$transaction(async (tx) => {
      const client = await tx.client.create({
        data: {
          name: lead.companyName,
          website: lead.website ?? undefined,
          engagementStage: ClientEngagementStage.PROPOSAL,
        },
      });

      await tx.contact.create({
        data: {
          clientId: client.id,
          firstName,
          lastName: lastName || '—',
          email: lead.email,
          phone: lead.phone ?? undefined,
          isPrimary: true,
        },
      });

      await tx.deal.create({
        data: {
          clientId: client.id,
          title: `${lead.companyName} — Proposal`,
          value: 0,
          stage: DealStage.PROPOSAL,
        },
      });

      const updatedLead = await tx.lead.update({
        where: { id: lead.id },
        data: {
          clientId: client.id,
          promotedAt: new Date(),
          pipelineStage: PipelineStage.CLIENT,
        },
      });

      return { lead: updatedLead, client };
    });

    await this.copyDossierToClient(lead, result.client.id);
    await this.copyMeetingsAndQuestionnairesToClient(lead, result.client.id);
    await this.copyAnalysisToClient(lead, result.client.id);

    await this.timeline.record(
      lead.id,
      LeadActivityType.CLIENT_PROMOTED,
      'Promoted to client',
      'Proposal development started — client record, deal, and dossier copied',
      { clientId: result.client.id },
    );

    this.knowledgeIndex.scheduleClientReindex(result.client.id);

    const clientWithContacts = await this.prisma.client.findUnique({
      where: { id: result.client.id },
      include: { contacts: true, deals: true },
    });

    return {
      lead: result.lead,
      client: clientWithContacts!,
    };
  }

  private async copyAttachmentsToClient(leadId: string, clientId: string) {
    await this.attachments.copyLeadAttachmentsToClient(leadId, clientId);
  }

  private async copyMeetingsAndQuestionnairesToClient(
    lead: {
      id: string;
      meetings: { title: string; transcript: string | null }[];
      questionnaires: { title: string; content: string; answers: string | null }[];
    },
    clientId: string,
  ) {
    for (const meeting of lead.meetings) {
      if (!meeting.transcript?.trim()) continue;
      await this.documents.create(clientId, {
        slot: DocumentSlot.MEETINGS,
        kind: DocumentKind.MEETING_NOTES,
        title: meeting.title,
        contentMarkdown: meeting.transcript,
      });
    }

    const latest = lead.questionnaires[0];
    if (latest) {
      await this.documents.upsertByMergeKey(clientId, 'follow-up-questions', {
        slot: DocumentSlot.STRATEGY,
        kind: DocumentKind.FOLLOW_UP_QUESTIONS,
        title: latest.title,
        contentMarkdown: questionnaireDocumentMarkdown(latest),
        leadId: lead.id,
      });
    }
  }

  private async copyAnalysisToClient(
    lead: {
      id: string;
      companyName: string;
      meetings: { analysis: { rawAnalysis: string | null } | null }[];
    },
    clientId: string,
  ) {
    const latest = [...lead.meetings]
      .reverse()
      .find((m) => m.analysis?.rawAnalysis?.trim());
  
    if (!latest?.analysis?.rawAnalysis) return;
  
    await this.documents.upsertByMergeKey(clientId, 'discovery-analysis', {
      slot: DocumentSlot.ANALYSIS,
      kind: DocumentKind.SITUATIONAL_ANALYSIS,
      title: `${lead.companyName} — Situational analysis`,
      contentMarkdown: latest.analysis.rawAnalysis,
      leadId: lead.id,
    });
  }

  private async copyDossierToClient(
    lead: {
      id: string;
      companyName: string;
      researchBrief: {
        rawMarkdown: string | null;
        companySummary: string | null;
      } | null;
    },
    clientId: string,
  ) {
    if (!lead.researchBrief) return;

    const content =
      lead.researchBrief.rawMarkdown ?? lead.researchBrief.companySummary ?? '';

    if (!content.trim()) return;

    await this.documents.upsertByMergeKey(clientId, 'research-dossier', {
      slot: DocumentSlot.SOURCE,
      kind: DocumentKind.RESEARCH_DOSSIER,
      title: `${lead.companyName} — Research dossier`,
      contentMarkdown: content,
      leadId: lead.id,
    });
  }
}
