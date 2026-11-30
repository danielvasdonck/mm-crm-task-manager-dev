import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DocumentKind,
  DocumentSlot,
  LeadArchiveOutcome,
  LeadActivityType,
  LeadStatus,
  PipelineStage,
  QuestionnaireStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TimelineService } from '../timeline/timeline.service';
import { ResearchAiWorkflow } from '../ai/workflows/research.workflow';
import { DiscoveryAnalysisAiWorkflow } from '../ai/workflows/discovery-analysis.workflow';
import { QuestionnaireAiWorkflow } from '../ai/workflows/questionnaire.workflow';
import { MeetingFollowupAiWorkflow } from '../ai/workflows/meeting-followup.workflow';
import { DocumentsService } from '../documents/documents.service';
import { CreateMeetingDto } from '../meetings/dto/create-meetings.dto';
import { UpdateMeetingDto } from '../meetings/dto/update-meetings.dto';
import { DisqualifyLeadDto } from '../leads/dto/disqualify-lead.dto';
import { UpdateResearchBriefDto } from '../leads/dto/update-research-brief.dto';
import { UpdateQuestionnaireDto } from '../leads/dto/update-questionnaire.dto';
import { questionnaireDocumentMarkdown } from '../leads/questionnaire-document.util';
import { LeadPromotionService } from '../leads/lead-promotion.service';
import { ProposalAiWorkflow } from '../ai/workflows/proposal.workflow';
import { AttachmentsService } from '../attachments/attachments.service';
import { getMissingIntakeFields } from '../leads/lead-intake.util';
import { ScopingBriefAiWorkflow } from '../ai/workflows/scoping-brief.workflow';
import { WorkPlanAiWorkflow } from '../ai/workflows/work-plan.workflow';
import { ReportingSummaryAiWorkflow } from '../ai/workflows/reporting-summary.workflow';
import { WebsiteFetchService } from '../ai/website-fetch.service';
import { AiContextPreviewService } from './ai-context-preview.service';
import type { AiContextPreview } from './ai-context-preview.types';
import { AdminPackAiWorkflow } from '../ai/workflows/admin-pack.workflow';
import { IntakeStructuringAiWorkflow } from '../ai/workflows/intake-structuring.workflow';
import { KnowledgeIndexService } from '../knowledge/knowledge-index.service';

@Injectable()
export class DiscoveryWorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly timeline: TimelineService,
    private readonly researchAi: ResearchAiWorkflow,
    private readonly analysisAi: DiscoveryAnalysisAiWorkflow,
    private readonly questionnaireAi: QuestionnaireAiWorkflow,
    private readonly meetingFollowupAi: MeetingFollowupAiWorkflow,
    private readonly documents: DocumentsService,
    private readonly leadPromotion: LeadPromotionService,
    private readonly proposalAi: ProposalAiWorkflow,
    private readonly attachments: AttachmentsService,
    private readonly scopingBriefAi: ScopingBriefAiWorkflow,
    private readonly workPlanAi: WorkPlanAiWorkflow,
    private readonly reportingSummaryAi: ReportingSummaryAiWorkflow,
    private readonly websiteFetch: WebsiteFetchService,
    private readonly aiContextPreview: AiContextPreviewService,
    private readonly adminPackAi: AdminPackAiWorkflow,
    private readonly intakeStructuringAi: IntakeStructuringAiWorkflow,
    private readonly knowledgeIndex: KnowledgeIndexService,
  ) {}

  private async getLead(id: string) {
    const lead = await this.prisma.lead.findUnique({ where: { id } });
    if (!lead) throw new NotFoundException(`Lead "${id}" not found`);
    return lead;
  }

  private truncateForAi(text: string, maxChars = 8000): string {
    const trimmed = text.trim();
    if (!trimmed) return '';
    if (trimmed.length <= maxChars) return trimmed;
    return `${trimmed.slice(0, maxChars)}\n\n[… truncated for AI context]`;
  }

  private async mergeAttachmentContext(
    clientId: string | null | undefined,
    additionalContext?: string,
    leadId?: string | null,
  ): Promise<string | undefined> {
    const parts: string[] = [];
    if (additionalContext?.trim()) {
      parts.push(additionalContext.trim());
    }
    if (leadId) {
      const fromLead = await this.attachments.buildAiContextForLead(leadId);
      if (fromLead) {
        parts.push(`--- LEAD SOURCE FILES ---\n${fromLead}`);
      }
    }
    if (clientId) {
      const fromClient = await this.attachments.buildAiContext(clientId);
      if (fromClient) {
        parts.push(`--- CLIENT SOURCE FILES ---\n${fromClient}`);
      }
    }
    return parts.length ? parts.join('\n\n') : undefined;
  }

  private async setStatus(
    leadId: string,
    status: LeadStatus,
    activity: { type: LeadActivityType; title: string; description?: string },
  ) {
    const lead = await this.prisma.lead.update({
      where: { id: leadId },
      data: { status },
    });
    await this.timeline.record(
      leadId,
      activity.type,
      activity.title,
      activity.description,
    );
    return lead;
  }

  private async setLeadFields(
    leadId: string,
    data: {
      status?: LeadStatus;
      pipelineStage?: PipelineStage;
      archiveOutcome?: LeadArchiveOutcome | null;
      acceptedAt?: Date;
    },
    activity: { type: LeadActivityType; title: string; description?: string },
  ) {
    const lead = await this.prisma.lead.update({
      where: { id: leadId },
      data,
    });
    await this.timeline.record(
      leadId,
      activity.type,
      activity.title,
      activity.description,
    );
    return lead;
  }

  async approveLead(leadId: string) {
    const lead = await this.getLead(leadId);
    if (
      lead.status !== LeadStatus.NEW ||
      lead.pipelineStage !== PipelineStage.LEAD
    ) {
      throw new BadRequestException('Only new leads can be accepted');
    }
    const missing = getMissingIntakeFields(lead);
    if (missing.length) {
      throw new BadRequestException(
        `Complete intake before accepting (missing: ${missing.join(', ')})`,
      );
    }
    return this.setLeadFields(
      leadId,
      {
        status: LeadStatus.RESEARCH_PENDING,
        pipelineStage: PipelineStage.CONTACT,
        acceptedAt: new Date(),
      },
      {
        type: LeadActivityType.LEAD_ACCEPTED,
        title: 'Lead accepted',
        description:
          'Moved to Contact — research can begin (no client record yet)',
      },
    );
  }
  async disqualifyLead(leadId: string, dto: DisqualifyLeadDto) {
    const lead = await this.getLead(leadId);
    if (lead.pipelineStage === PipelineStage.CLIENT) {
      throw new BadRequestException(
        'Promoted leads cannot be disqualified from the lead screen — archive the client instead',
      );
    }
    const outcome =
      dto.outcome === 'spam'
        ? LeadArchiveOutcome.SPAM
        : LeadArchiveOutcome.LOST;
    return this.setLeadFields(
      leadId,
      {
        status: LeadStatus.DISQUALIFIED,
        pipelineStage: PipelineStage.ARCHIVED,
        archiveOutcome: outcome,
      },
      {
        type: LeadActivityType.LEAD_ARCHIVED,
        title:
          outcome === LeadArchiveOutcome.SPAM
            ? 'Marked as spam'
            : 'Lead archived (lost)',
        description: dto.reason,
      },
    );
  }

  async previewLeadResearchContext(
    leadId: string,
    query?: { additionalContext?: string; fetchWebsite?: boolean },
  ): Promise<AiContextPreview> {
    return this.aiContextPreview.previewLeadResearch(leadId, query);
  }

  async previewClientProposalContext(
    clientId: string,
    query?: { additionalContext?: string; scopeNotes?: string },
  ): Promise<AiContextPreview> {
    return this.aiContextPreview.previewClientProposal(clientId, query);
  }

  async generateResearch(
    leadId: string,
    body?: { additionalContext?: string },
  ) {
    const preview = await this.aiContextPreview.previewLeadResearch(leadId, {
      additionalContext: body?.additionalContext,
      fetchWebsite: false,
    });
    if (!preview.canGenerate) {
      throw new BadRequestException(preview.blockers[0]);
    }

    const lead = await this.getLead(leadId);
    const input = await this.aiContextPreview.buildLeadResearchInput(leadId, {
      additionalContext: body?.additionalContext,
      fetchWebsite: true,
    });

    if (input.websiteContent && lead.website) {
      await this.timeline.record(
        leadId,
        LeadActivityType.STATUS_CHANGED,
        'Website fetched for research',
        lead.website ?? undefined,
      );
    }

    const output = await this.researchAi.run(input);
    const brief = await this.prisma.researchBrief.upsert({
      where: { leadId },
      create: { leadId, ...output },
      update: output,
    });
    await this.timeline.record(
      leadId,
      LeadActivityType.RESEARCH_GENERATED,
      'Research generated',
      'AI research brief created — awaiting human review',
    );
    await this.knowledgeIndex.scheduleLeadReindex(leadId);
    return brief;
  }

  async approveResearch(leadId: string) {
    const lead = await this.getLead(leadId);
    const brief = await this.prisma.researchBrief.findUnique({
      where: { leadId },
    });
    if (!brief) throw new BadRequestException('Generate research first');

    if (lead.status === LeadStatus.RESEARCH_PENDING) {
      await this.setStatus(leadId, LeadStatus.RESEARCH_COMPLETE, {
        type: LeadActivityType.RESEARCH_APPROVED,
        title: 'Research approved',
      });
    } else {
      await this.timeline.record(
        leadId,
        LeadActivityType.RESEARCH_APPROVED,
        'Research approved',
      );
    }

    return brief;
  }

  async scheduleMeeting(leadId: string, dto: CreateMeetingDto) {
    await this.getLead(leadId);

    const meeting = await this.prisma.meeting.create({
      data: {
        leadId,
        title: dto.title,
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : undefined,
      },
    });

    await this.setStatus(leadId, LeadStatus.DISCOVERY_SCHEDULED, {
      type: LeadActivityType.MEETING_SCHEDULED,
      title: 'Meeting scheduled',
      description: meeting.title,
    });

    return meeting;
  }
  async promoteLead(leadId: string) {
    const lead = await this.getLead(leadId);
    if (lead.pipelineStage === PipelineStage.ARCHIVED) {
      throw new BadRequestException('Archived leads cannot be promoted');
    }
    if (lead.pipelineStage === PipelineStage.LEAD) {
      throw new BadRequestException(
        'Accept the lead before promoting to client',
      );
    }
    if (lead.pipelineStage === PipelineStage.CLIENT) {
      return this.leadPromotion.promoteToClient(leadId);
    }
    return this.leadPromotion.promoteToClient(leadId);
  }

  async updateMeeting(meetingId: string, dto: UpdateMeetingDto) {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id: meetingId },
    });
    if (!meeting)
      throw new NotFoundException(`Meeting "${meetingId}" not found`);

    const updated = await this.prisma.meeting.update({
      where: { id: meetingId },
      data: {
        ...dto,
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : undefined,
        completedAt: dto.completedAt ? new Date(dto.completedAt) : undefined,
      },
    });

    if (dto.transcript !== undefined) {
      await this.knowledgeIndex.scheduleLeadReindex(meeting.leadId);
    }

    return updated;
  }

  async completeMeeting(meetingId: string, transcript?: string) {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id: meetingId },
    });
    if (!meeting)
      throw new NotFoundException(`Meeting "${meetingId}" not found`);

    const updated = await this.prisma.meeting.update({
      where: { id: meetingId },
      data: {
        completedAt: new Date(),
        transcript: transcript ?? meeting.transcript,
      },
    });

    await this.setStatus(meeting.leadId, LeadStatus.DISCOVERY_COMPLETE, {
      type: LeadActivityType.MEETING_COMPLETED,
      title: 'Meeting completed',
      description: meeting.title,
    });

    await this.knowledgeIndex.scheduleLeadReindex(meeting.leadId);
    return updated;
  }

  async generateFollowUpQuestionsForLead(
    leadId: string,
    body: {
      meetingSummary?: string;
      meetingTitle?: string;
      additionalContext?: string;
    },
  ) {
    const lead = await this.prisma.lead.findUnique({
      where: { id: leadId },
      include: {
        researchBrief: true,
        meetings: { orderBy: { createdAt: 'desc' } },
        questionnaires: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!lead) throw new NotFoundException(`Lead "${leadId}" not found`);
    if (!lead.researchBrief) {
      throw new BadRequestException(
        'Generate and approve research dossier first',
      );
    }

    let meetingSummary = body.meetingSummary?.trim();
    let meetingTitle = body.meetingTitle;

    if (!meetingSummary) {
      const latestMeeting = lead.meetings.find((m) => m.transcript?.trim());
      if (latestMeeting) {
        meetingSummary = latestMeeting.transcript!.trim();
        meetingTitle = meetingTitle ?? latestMeeting.title;
      }
    }

    if (!meetingSummary) {
      throw new BadRequestException('Meeting summary is required');
    }

    const dossier =
      lead.researchBrief.rawMarkdown ?? lead.researchBrief.companySummary ?? '';

    const existingFollowUp = lead.clientId
      ? ((
          await this.prisma.clientDocument.findUnique({
            where: {
              clientId_mergeKey: {
                clientId: lead.clientId,
                mergeKey: 'follow-up-questions',
              },
            },
          })
        )?.contentMarkdown ?? undefined)
      : lead.questionnaires[0]?.content;

    const output = await this.meetingFollowupAi.run({
      companyName: lead.companyName,
      contactName: lead.contactName,
      researchDossier: dossier,
      meetingSummary,
      meetingTitle,
      existingFollowUp: existingFollowUp ?? undefined,
      additionalContext: await this.mergeAttachmentContext(
        lead.clientId,
        body.additionalContext,
        leadId,
      ),
    });

    const resolvedTitle = meetingTitle ?? 'Discovery call';
    const isNewMeetingPaste = !!body.meetingSummary?.trim();

    let questionnaireId: string | undefined;
    let documentId: string | undefined;

    if (lead.clientId) {
      if (isNewMeetingPaste) {
        await this.documents.create(lead.clientId, {
          slot: DocumentSlot.MEETINGS,
          kind: DocumentKind.MEETING_NOTES,
          title: resolvedTitle,
          contentMarkdown: meetingSummary,
        });
      }
      const doc = await this.documents.upsertByMergeKey(
        lead.clientId,
        'follow-up-questions',
        {
          slot: DocumentSlot.STRATEGY,
          kind: DocumentKind.FOLLOW_UP_QUESTIONS,
          title: output.title,
          contentMarkdown: output.content,
          leadId: lead.id,
        },
      );
      documentId = doc.id;
    } else {
      if (isNewMeetingPaste) {
        await this.prisma.meeting.create({
          data: {
            leadId,
            title: resolvedTitle,
            transcript: meetingSummary,
            completedAt: new Date(),
          },
        });
      }
      const latestQ = lead.questionnaires[0];
      if (latestQ) {
        const updated = await this.prisma.questionnaire.update({
          where: { id: latestQ.id },
          data: { title: output.title, content: output.content },
        });
        questionnaireId = updated.id;
      } else {
        const created = await this.prisma.questionnaire.create({
          data: {
            leadId,
            title: output.title,
            content: output.content,
            status: QuestionnaireStatus.DRAFT,
          },
        });
        questionnaireId = created.id;
      }
    }

    await this.timeline.record(
      leadId,
      LeadActivityType.QUESTIONNAIRE_GENERATED,
      'Follow-up questions generated',
      output.title,
    );

    return { ...output, questionnaireId, documentId };
  }

  async structureLeadIntake(leadId: string, apply = true) {
    const lead = await this.getLead(leadId);
    const rawIntake =
      lead.summary?.trim() ||
      [lead.companyName, lead.contactName, lead.email, lead.website]
        .filter(Boolean)
        .join(' — ');

    if (!rawIntake.trim()) {
      throw new BadRequestException('No intake text to structure');
    }

    const output = await this.intakeStructuringAi.run({
      companyName: lead.companyName,
      contactName: lead.contactName,
      email: lead.email,
      phone: lead.phone,
      website: lead.website ?? undefined,
      source: lead.source ?? undefined,
      rawIntake,
    });

    let updatedLead = lead;
    if (apply) {
      updatedLead = await this.prisma.lead.update({
        where: { id: leadId },
        data: {
          companyName: output.companyName,
          contactName: output.contactName,
          email: output.email || lead.email,
          phone: output.phone ?? undefined,
          website: output.website ?? undefined,
          summary: output.summary,
          leadScore: output.suggestedLeadScore,
        },
      });

      await this.timeline.record(
        leadId,
        LeadActivityType.STATUS_CHANGED,
        'Intake structured',
        output.preliminaryRiskSummary,
        {
          preliminaryRisk: output.preliminaryRisk,
          intakeFlags: output.intakeFlags,
          suggestedLeadScore: output.suggestedLeadScore,
        },
      );
    }

    return { lead: updatedLead, structure: output };
  }

  async generateFollowUpQuestionsForClient(
    clientId: string,
    body: {
      meetingDocumentId?: string;
      meetingSummary?: string;
      meetingTitle?: string;
      additionalContext?: string;
    },
  ) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      include: {
        sourceLead: { include: { researchBrief: true } },
        documents: true,
      },
    });
    if (!client) throw new NotFoundException(`Client "${clientId}" not found`);

    const dossierDoc = client.documents.find(
      (d) => d.mergeKey === 'research-dossier',
    );
    const brief = client.sourceLead?.researchBrief;
    const dossier =
      dossierDoc?.contentMarkdown ??
      brief?.rawMarkdown ??
      brief?.companySummary ??
      '';
    if (!dossier.trim()) {
      throw new BadRequestException(
        'Research dossier required — promote from lead or add to Source',
      );
    }

    let meetingSummary = body.meetingSummary?.trim();
    let meetingTitle = body.meetingTitle;

    if (body.meetingDocumentId) {
      const meetingDoc = client.documents.find(
        (d) => d.id === body.meetingDocumentId,
      );
      if (!meetingDoc) {
        throw new NotFoundException(
          `Meeting document "${body.meetingDocumentId}" not found`,
        );
      }
      if (meetingDoc.slot !== DocumentSlot.MEETINGS) {
        throw new BadRequestException('Document is not meeting notes');
      }
      meetingSummary = meetingDoc.contentMarkdown?.trim();
      meetingTitle = meetingTitle ?? meetingDoc.title;
    }

    if (!meetingSummary) {
      const latestMeeting = client.documents
        .filter(
          (d) => d.slot === DocumentSlot.MEETINGS && d.contentMarkdown?.trim(),
        )
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )[0];
      if (latestMeeting) {
        meetingSummary = latestMeeting.contentMarkdown!.trim();
        meetingTitle = meetingTitle ?? latestMeeting.title;
      }
    }

    if (!meetingSummary) {
      throw new BadRequestException('Meeting summary is required');
    }

    const existingFollowUp = client.documents.find(
      (d) => d.mergeKey === 'follow-up-questions',
    )?.contentMarkdown;

    const output = await this.meetingFollowupAi.run({
      companyName: client.name,
      contactName: client.sourceLead?.contactName,
      researchDossier: dossier,
      meetingSummary,
      meetingTitle,
      existingFollowUp: existingFollowUp ?? undefined,
      additionalContext: await this.mergeAttachmentContext(
        client.id,
        body.additionalContext,
      ),
    });

    const doc = await this.documents.upsertByMergeKey(
      clientId,
      'follow-up-questions',
      {
        slot: DocumentSlot.STRATEGY,
        kind: DocumentKind.FOLLOW_UP_QUESTIONS,
        title: output.title,
        contentMarkdown: output.content,
        leadId: client.sourceLead?.id,
      },
    );

    if (client.sourceLead?.id) {
      await this.timeline.record(
        client.sourceLead.id,
        LeadActivityType.QUESTIONNAIRE_GENERATED,
        'Follow-up questions generated',
        output.title,
      );
    }

    return { ...output, documentId: doc.id };
  }

  async generateScopingBriefForClient(
    clientId: string,
    body?: { teamNotes?: string; additionalContext?: string },
  ) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      include: {
        sourceLead: { include: { researchBrief: true } },
        documents: true,
        contacts: true,
      },
    });
    if (!client) throw new NotFoundException(`Client "${clientId}" not found`);

    const dossierDoc = client.documents.find(
      (d) => d.mergeKey === 'research-dossier',
    );
    const brief = client.sourceLead?.researchBrief;
    const dossier =
      dossierDoc?.contentMarkdown ??
      brief?.rawMarkdown ??
      brief?.companySummary ??
      '';
    if (!dossier.trim()) {
      throw new BadRequestException('Research dossier required');
    }

    const followUpDoc = client.documents.find(
      (d) => d.mergeKey === 'follow-up-questions',
    );
    const existingScoping = client.documents.find(
      (d) => d.mergeKey === 'scoping-brief',
    )?.contentMarkdown;

    const meetingNotes = client.documents
      .filter(
        (d) => d.slot === DocumentSlot.MEETINGS && d.contentMarkdown?.trim(),
      )
      .map((d) => `## ${d.title}\n${d.contentMarkdown}`)
      .join('\n\n');

    const primaryContact =
      client.contacts.find((c) => c.isPrimary) ?? client.contacts[0];
    const contactName = primaryContact
      ? `${primaryContact.firstName} ${primaryContact.lastName}`.trim()
      : client.sourceLead?.contactName;

    const output = await this.scopingBriefAi.run({
      companyName: client.name,
      contactName,
      researchDossier: dossier,
      followUpQuestions: followUpDoc?.contentMarkdown ?? undefined,
      meetingNotes: meetingNotes || undefined,
      teamNotes: body?.teamNotes?.trim() || undefined,
      existingScopingBrief: existingScoping ?? undefined,
      additionalContext: await this.mergeAttachmentContext(
        client.id,
        body?.additionalContext,
      ),
    });

    const doc = await this.documents.upsertByMergeKey(
      clientId,
      'scoping-brief',
      {
        slot: DocumentSlot.STRATEGY,
        kind: DocumentKind.SCOPING_BRIEF,
        title: output.title,
        contentMarkdown: output.content,
        leadId: client.sourceLead?.id,
      },
    );

    if (client.sourceLead?.id) {
      await this.timeline.record(
        client.sourceLead.id,
        LeadActivityType.DOCUMENT_GENERATED,
        'Scoping brief generated',
        output.title,
      );
    }

    return { ...output, documentId: doc.id };
  }

  async generateProposalForClient(
    clientId: string,
    body?: { scopeNotes?: string; additionalContext?: string },
  ) {
    const preview = await this.aiContextPreview.previewClientProposal(
      clientId,
      body,
    );
    if (!preview.canGenerate) {
      throw new BadRequestException(preview.blockers[0]);
    }

    const input = await this.aiContextPreview.buildClientProposalInput(
      clientId,
      body,
    );
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      select: { sourceLead: { select: { id: true } } },
    });
    if (!client) throw new NotFoundException(`Client "${clientId}" not found`);

    const output = await this.proposalAi.run(input);

    const doc = await this.documents.upsertByMergeKey(
      clientId,
      'proposal-draft',
      {
        slot: DocumentSlot.PROPOSAL,
        kind: DocumentKind.PROPOSAL,
        title: output.title,
        contentMarkdown: output.content,
        leadId: client.sourceLead?.id,
      },
    );

    if (client.sourceLead?.id) {
      await this.timeline.record(
        client.sourceLead.id,
        LeadActivityType.DOCUMENT_GENERATED,
        'Proposal draft generated',
        output.title,
      );
    }

    return { ...output, documentId: doc.id };
  }

  async updateResearchBrief(leadId: string, dto: UpdateResearchBriefDto) {
    const brief = await this.prisma.researchBrief.findUnique({
      where: { leadId },
    });
    if (!brief) throw new NotFoundException('Generate research first');

    const updated = await this.prisma.researchBrief.update({
      where: { leadId },
      data: dto,
    });

    // If lead already promoted, keep client dossier in sync
    const lead = await this.prisma.lead.findUnique({ where: { id: leadId } });
    if (lead?.clientId && dto.rawMarkdown !== undefined) {
      await this.documents.upsertByMergeKey(lead.clientId, 'research-dossier', {
        slot: DocumentSlot.SOURCE,
        kind: DocumentKind.RESEARCH_DOSSIER,
        title: `${lead.companyName} — Research dossier`,
        contentMarkdown: dto.rawMarkdown,
        leadId,
      });
    }

    return updated;
  }

  async updateQuestionnaire(id: string, dto: UpdateQuestionnaireDto) {
    const q = await this.prisma.questionnaire.findUnique({ where: { id } });
    if (!q) throw new NotFoundException(`Questionnaire "${id}" not found`);

    const nextAnswers =
      dto.answers !== undefined ? dto.answers : (q.answers ?? '');
    const shouldComplete = dto.markComplete === true;

    if (shouldComplete && !nextAnswers.trim()) {
      throw new BadRequestException(
        'Add questionnaire responses before marking complete',
      );
    }

    const updated = await this.prisma.questionnaire.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.content !== undefined ? { content: dto.content } : {}),
        ...(dto.answers !== undefined ? { answers: dto.answers || null } : {}),
        ...(shouldComplete
          ? {
              status: QuestionnaireStatus.COMPLETED,
              completedAt: q.completedAt ?? new Date(),
            }
          : {}),
      },
    });

    if (shouldComplete) {
      await this.timeline.record(
        q.leadId,
        LeadActivityType.STATUS_CHANGED,
        'Questionnaire responses recorded',
        updated.title,
      );
    }

    const lead = await this.prisma.lead.findUnique({ where: { id: q.leadId } });
    if (lead?.clientId) {
      await this.documents.upsertByMergeKey(
        lead.clientId,
        'follow-up-questions',
        {
          slot: DocumentSlot.STRATEGY,
          kind: DocumentKind.FOLLOW_UP_QUESTIONS,
          title: updated.title,
          contentMarkdown: questionnaireDocumentMarkdown(updated),
          leadId: lead.id,
        },
      );
    }

    return updated;
  }

  private async persistLeadAnalysis(
    leadId: string,
    clientId: string | null | undefined,
    meeting: { id: string; title: string },
    output: {
      title: string;
      content: string;
      summary: string;
      businessGoals: string;
      painPoints: string;
      currentMarketing: string;
      decisionMakers: string;
      budgetSignals: string;
      missingInformation: string;
    },
  ) {
    await this.prisma.discoveryAnalysis.upsert({
      where: { meetingId: meeting.id },
      create: {
        meetingId: meeting.id,
        summary: output.summary.slice(0, 500),
        rawAnalysis: output.content,
        businessGoals: output.businessGoals || null,
        painPoints: output.painPoints || null,
        currentMarketing: output.currentMarketing || null,
        decisionMakers: output.decisionMakers || null,
        budgetSignals: output.budgetSignals || null,
        missingInformation: output.missingInformation || null,
      },
      update: {
        summary: output.summary.slice(0, 500),
        rawAnalysis: output.content,
        businessGoals: output.businessGoals || null,
        painPoints: output.painPoints || null,
        currentMarketing: output.currentMarketing || null,
        decisionMakers: output.decisionMakers || null,
        budgetSignals: output.budgetSignals || null,
        missingInformation: output.missingInformation || null,
      },
    });

    if (clientId) {
      const doc = await this.documents.upsertByMergeKey(
        clientId,
        'discovery-analysis',
        {
          slot: DocumentSlot.ANALYSIS,
          kind: DocumentKind.SITUATIONAL_ANALYSIS,
          title: output.title,
          contentMarkdown: output.content,
          leadId,
        },
      );
      await this.knowledgeIndex.scheduleLeadReindex(leadId);
      return { ...output, documentId: doc.id, meetingId: meeting.id };
    }

    await this.knowledgeIndex.scheduleLeadReindex(leadId);
    return { ...output, meetingId: meeting.id };
  }

  async generateAnalysisForLead(
    leadId: string,
    body?: {
      meetingSummary?: string;
      meetingTitle?: string;
      additionalContext?: string;
    },
  ) {
    const lead = await this.prisma.lead.findUnique({
      where: { id: leadId },
      include: {
        researchBrief: true,
        meetings: {
          include: { analysis: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!lead) throw new NotFoundException(`Lead "${leadId}" not found`);
    if (!lead.researchBrief) {
      throw new BadRequestException('Research dossier required');
    }

    let meetingSummary = body?.meetingSummary?.trim();
    let meetingTitle = body?.meetingTitle;
    const targetMeeting = lead.meetings.find((m) => m.transcript?.trim());

    if (!meetingSummary && targetMeeting?.transcript) {
      meetingSummary = targetMeeting.transcript.trim();
      meetingTitle = meetingTitle ?? targetMeeting.title;
    }
    if (!meetingSummary) {
      throw new BadRequestException('Meeting notes or transcript required');
    }

    const dossier =
      lead.researchBrief.rawMarkdown ?? lead.researchBrief.companySummary ?? '';

    const existingFromClient = lead.clientId
      ? (
          await this.prisma.clientDocument.findUnique({
            where: {
              clientId_mergeKey: {
                clientId: lead.clientId,
                mergeKey: 'discovery-analysis',
              },
            },
          })
        )?.contentMarkdown
      : undefined;

    const existingFromMeeting = lead.meetings.find(
      (m) => m.analysis?.rawAnalysis,
    )?.analysis?.rawAnalysis;

    const output = await this.analysisAi.run({
      companyName: lead.companyName,
      contactName: lead.contactName,
      researchDossier: dossier,
      meetingNotes: meetingSummary,
      meetingTitle,
      existingAnalysis: existingFromClient ?? existingFromMeeting ?? undefined,
      additionalContext: await this.mergeAttachmentContext(
        lead.clientId,
        body?.additionalContext,
        leadId,
      ),
    });

    const resolvedTitle = meetingTitle ?? 'Discovery call';
    let meetingRecord: { id: string; title: string };

    if (body?.meetingSummary?.trim()) {
      const created = await this.prisma.meeting.create({
        data: {
          leadId,
          title: resolvedTitle,
          transcript: meetingSummary,
          completedAt: new Date(),
        },
      });
      meetingRecord = { id: created.id, title: created.title };
    } else if (targetMeeting) {
      meetingRecord = { id: targetMeeting.id, title: targetMeeting.title };
    } else {
      throw new BadRequestException('No meeting record found');
    }

    const result = await this.persistLeadAnalysis(
      leadId,
      lead.clientId,
      meetingRecord,
      output,
    );

    await this.timeline.record(
      leadId,
      LeadActivityType.ANALYSIS_GENERATED,
      'Situational analysis generated',
      output.title,
    );

    return result;
  }

  async generateAnalysisForClient(
    clientId: string,
    body?: {
      meetingDocumentId?: string;
      meetingSummary?: string;
      meetingTitle?: string;
      additionalContext?: string;
    },
  ) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      include: {
        sourceLead: { include: { researchBrief: true } },
        documents: true,
        contacts: true,
      },
    });
    if (!client) throw new NotFoundException(`Client "${clientId}" not found`);

    const dossierDoc = client.documents.find(
      (d) => d.mergeKey === 'research-dossier',
    );
    const brief = client.sourceLead?.researchBrief;
    const dossier =
      dossierDoc?.contentMarkdown ??
      brief?.rawMarkdown ??
      brief?.companySummary ??
      '';
    if (!dossier.trim()) {
      throw new BadRequestException('Research dossier required');
    }

    let meetingSummary = body?.meetingSummary?.trim();
    let meetingTitle = body?.meetingTitle;

    if (body?.meetingDocumentId) {
      const meetingDoc = client.documents.find(
        (d) => d.id === body.meetingDocumentId,
      );
      if (!meetingDoc)
        throw new NotFoundException('Meeting document not found');
      if (meetingDoc.slot !== DocumentSlot.MEETINGS) {
        throw new BadRequestException('Document is not meeting notes');
      }
      meetingSummary = meetingDoc.contentMarkdown?.trim();
      meetingTitle = meetingTitle ?? meetingDoc.title;
    }

    if (!meetingSummary) {
      const latestMeeting = client.documents
        .filter(
          (d) => d.slot === DocumentSlot.MEETINGS && d.contentMarkdown?.trim(),
        )
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )[0];
      if (latestMeeting) {
        meetingSummary = latestMeeting.contentMarkdown!.trim();
        meetingTitle = meetingTitle ?? latestMeeting.title;
      }
    }

    if (!meetingSummary) {
      throw new BadRequestException('Meeting notes required');
    }

    const existingAnalysis = client.documents.find(
      (d) => d.mergeKey === 'discovery-analysis',
    )?.contentMarkdown;

    const primaryContact =
      client.contacts.find((c) => c.isPrimary) ?? client.contacts[0];
    const contactName = primaryContact
      ? `${primaryContact.firstName} ${primaryContact.lastName}`.trim()
      : client.sourceLead?.contactName;

    const output = await this.analysisAi.run({
      companyName: client.name,
      contactName,
      researchDossier: dossier,
      meetingNotes: meetingSummary,
      meetingTitle,
      existingAnalysis: existingAnalysis ?? undefined,
      additionalContext: await this.mergeAttachmentContext(
        client.id,
        body?.additionalContext,
      ),
    });

    const doc = await this.documents.upsertByMergeKey(
      clientId,
      'discovery-analysis',
      {
        slot: DocumentSlot.ANALYSIS,
        kind: DocumentKind.SITUATIONAL_ANALYSIS,
        title: output.title,
        contentMarkdown: output.content,
        leadId: client.sourceLead?.id,
      },
    );

    if (client.sourceLead?.id) {
      await this.timeline.record(
        client.sourceLead.id,
        LeadActivityType.ANALYSIS_GENERATED,
        'Situational analysis generated',
        output.title,
      );
    }

    return { ...output, documentId: doc.id };
  }

  async updateDiscoveryAnalysis(
    analysisId: string,
    dto: { contentMarkdown: string },
  ) {
    const analysis = await this.prisma.discoveryAnalysis.findUnique({
      where: { id: analysisId },
      include: { meeting: { include: { lead: true } } },
    });
    if (!analysis) throw new NotFoundException('Analysis not found');

    const updated = await this.prisma.discoveryAnalysis.update({
      where: { id: analysisId },
      data: {
        rawAnalysis: dto.contentMarkdown,
        summary: dto.contentMarkdown.slice(0, 500),
      },
    });

    const lead = analysis.meeting.lead;
    if (lead.clientId) {
      await this.documents.upsertByMergeKey(
        lead.clientId,
        'discovery-analysis',
        {
          slot: DocumentSlot.ANALYSIS,
          kind: DocumentKind.SITUATIONAL_ANALYSIS,
          title: `${lead.companyName} — Situational analysis`,
          contentMarkdown: dto.contentMarkdown,
          leadId: lead.id,
        },
      );
    }

    await this.knowledgeIndex.scheduleLeadReindex(lead.id);
    return updated;
  }

  async generateAnalysis(meetingId: string) {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id: meetingId },
      include: { lead: { include: { researchBrief: true } } },
    });
    if (!meeting)
      throw new NotFoundException(`Meeting "${meetingId}" not found`);
    if (!meeting.transcript?.trim()) {
      throw new BadRequestException('Meeting transcript required');
    }
    return this.generateAnalysisForLead(meeting.leadId, {
      meetingSummary: meeting.transcript,
      meetingTitle: meeting.title,
    });
  }

  async generateQuestionnaire(leadId: string) {
    const lead = await this.prisma.lead.findUnique({
      where: { id: leadId },
      include: {
        researchBrief: true,
        questionnaires: { orderBy: { createdAt: 'desc' }, take: 1 },
        meetings: {
          include: { analysis: true },
          orderBy: { completedAt: 'desc' },
        },
      },
    });
    if (!lead) throw new NotFoundException(`Lead "${leadId}" not found`);
    if (!lead.researchBrief)
      throw new BadRequestException('Research brief required');

    const meetingWithAnalysis = lead.meetings.find((m) => m.analysis);
    if (!meetingWithAnalysis?.analysis) {
      throw new BadRequestException('Discovery analysis required');
    }

    const analysis = meetingWithAnalysis.analysis;
    const researchDossier =
      lead.researchBrief.rawMarkdown ?? lead.researchBrief.companySummary ?? '';
    const situationalAnalysis = analysis.rawAnalysis ?? analysis.summary ?? '';

    if (!researchDossier.trim()) {
      throw new BadRequestException('Research dossier content required');
    }
    if (!situationalAnalysis.trim()) {
      throw new BadRequestException('Situational analysis content required');
    }

    const output = await this.questionnaireAi.run({
      companyName: lead.companyName,
      contactName: lead.contactName,
      researchDossier,
      situationalAnalysis,
      recommendedQuestionsFromResearch:
        lead.researchBrief.recommendedQuestions ?? undefined,
      existingQuestionnaire: lead.questionnaires[0]?.content ?? undefined,
    });

    const questionnaire = await this.prisma.questionnaire.create({
      data: {
        leadId,
        title: output.title,
        content: output.content,
        status: QuestionnaireStatus.DRAFT,
      },
    });

    await this.setStatus(leadId, LeadStatus.QUESTIONNAIRE_GENERATED, {
      type: LeadActivityType.QUESTIONNAIRE_GENERATED,
      title: 'Questionnaire generated',
      description: questionnaire.title,
    });

    return questionnaire;
  }

  async approveQuestionnaire(questionnaireId: string) {
    const q = await this.prisma.questionnaire.findUnique({
      where: { id: questionnaireId },
    });
    if (!q)
      throw new NotFoundException(
        `Questionnaire "${questionnaireId}" not found`,
      );
    if (q.status !== QuestionnaireStatus.DRAFT) {
      throw new BadRequestException(
        'Only DRAFT questionnaires can be approved',
      );
    }

    const updated = await this.prisma.questionnaire.update({
      where: { id: questionnaireId },
      data: { status: QuestionnaireStatus.APPROVED },
    });

    await this.timeline.record(
      q.leadId,
      LeadActivityType.QUESTIONNAIRE_APPROVED,
      'Questionnaire approved',
      updated.title,
    );

    return updated;
  }

  async generateWorkPlanForClient(
    clientId: string,
    body?: { teamNotes?: string; additionalContext?: string },
  ) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      include: {
        sourceLead: { include: { researchBrief: true } },
        documents: true,
        contacts: true,
      },
    });
    if (!client) throw new NotFoundException(`Client "${clientId}" not found`);

    const proposalDoc = client.documents.find(
      (d) => d.mergeKey === 'proposal-draft',
    );
    const proposal = proposalDoc?.contentMarkdown?.trim();
    if (!proposal) {
      throw new BadRequestException(
        'Proposal draft required — generate on the Proposal tab first',
      );
    }

    const dossierDoc = client.documents.find(
      (d) => d.mergeKey === 'research-dossier',
    );
    const brief = client.sourceLead?.researchBrief;
    const dossier =
      dossierDoc?.contentMarkdown ??
      brief?.rawMarkdown ??
      brief?.companySummary ??
      '';

    const scopingDoc = client.documents.find(
      (d) => d.mergeKey === 'scoping-brief',
    );
    const analysisDoc = client.documents.find(
      (d) => d.mergeKey === 'discovery-analysis',
    );
    const existingWorkPlan = client.documents.find(
      (d) => d.mergeKey === 'work-plan',
    )?.contentMarkdown;

    const primaryContact =
      client.contacts.find((c) => c.isPrimary) ?? client.contacts[0];
    const contactName = primaryContact
      ? `${primaryContact.firstName} ${primaryContact.lastName}`.trim()
      : client.sourceLead?.contactName;

    const output = await this.workPlanAi.run({
      companyName: client.name,
      contactName,
      proposal,
      scopingBrief: scopingDoc?.contentMarkdown ?? undefined,
      situationalAnalysis: analysisDoc?.contentMarkdown ?? undefined,
      researchDossier: dossier.trim() || undefined,
      teamNotes: body?.teamNotes?.trim() || undefined,
      existingWorkPlan: existingWorkPlan ?? undefined,
      additionalContext: await this.mergeAttachmentContext(
        client.id,
        body?.additionalContext,
      ),
    });

    const doc = await this.documents.upsertByMergeKey(clientId, 'work-plan', {
      slot: DocumentSlot.WORK_DRAFT,
      kind: DocumentKind.OTHER,
      title: output.title,
      contentMarkdown: output.content,
      leadId: client.sourceLead?.id,
    });

    if (client.sourceLead?.id) {
      await this.timeline.record(
        client.sourceLead.id,
        LeadActivityType.DOCUMENT_GENERATED,
        'Work plan generated',
        output.title,
      );
    }

    return { ...output, documentId: doc.id };
  }

  async generateReportingSummaryForClient(
    clientId: string,
    body?: { teamNotes?: string; additionalContext?: string },
  ) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      include: {
        sourceLead: { include: { researchBrief: true } },
        documents: true,
        contacts: true,
      },
    });
    if (!client) throw new NotFoundException(`Client "${clientId}" not found`);

    const proposal = client.documents
      .find((d) => d.mergeKey === 'proposal-draft')
      ?.contentMarkdown?.trim();

    const workPlan = client.documents
      .find((d) => d.mergeKey === 'work-plan')
      ?.contentMarkdown?.trim();

    const workFinalDocs = client.documents.filter(
      (d) => d.slot === DocumentSlot.WORK_FINAL && d.contentMarkdown?.trim(),
    );
    const workFinals =
      workFinalDocs.length > 0
        ? workFinalDocs
            .map((d) => `### ${d.title}\n${d.contentMarkdown}`)
            .join('\n\n')
        : undefined;

    if (!proposal && !workPlan && !workFinals) {
      throw new BadRequestException(
        'Need at least a proposal, work plan, or final deliverable before generating reporting',
      );
    }

    const scopingDoc = client.documents.find(
      (d) => d.mergeKey === 'scoping-brief',
    );

    const meetingNotes = client.documents
      .filter(
        (d) => d.slot === DocumentSlot.MEETINGS && d.contentMarkdown?.trim(),
      )
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      )
      .map((d) => `## ${d.title}\n${d.contentMarkdown}`)
      .join('\n\n');

    const dossierDoc = client.documents.find(
      (d) => d.mergeKey === 'research-dossier',
    );
    const brief = client.sourceLead?.researchBrief;
    const dossierRaw =
      dossierDoc?.contentMarkdown ??
      brief?.rawMarkdown ??
      brief?.companySummary ??
      '';
    const researchDossier = dossierRaw.trim()
      ? this.truncateForAi(dossierRaw, 8000)
      : undefined;

    const existingSummary = client.documents.find(
      (d) => d.mergeKey === 'reporting-summary',
    )?.contentMarkdown;

    const primaryContact =
      client.contacts.find((c) => c.isPrimary) ?? client.contacts[0];
    const contactName = primaryContact
      ? `${primaryContact.firstName} ${primaryContact.lastName}`.trim()
      : client.sourceLead?.contactName;

    const output = await this.reportingSummaryAi.run({
      companyName: client.name,
      contactName,
      proposal: proposal ?? undefined,
      scopingBrief: scopingDoc?.contentMarkdown ?? undefined,
      workPlan: workPlan ?? undefined,
      workFinals,
      meetingNotes: meetingNotes || undefined,
      researchDossier,
      teamNotes: body?.teamNotes?.trim() || undefined,
      existingSummary: existingSummary ?? undefined,
      additionalContext: await this.mergeAttachmentContext(
        client.id,
        body?.additionalContext,
      ),
    });

    const doc = await this.documents.upsertByMergeKey(
      clientId,
      'reporting-summary',
      {
        slot: DocumentSlot.REPORTING,
        kind: DocumentKind.OTHER,
        title: output.title,
        contentMarkdown: output.content,
        leadId: client.sourceLead?.id,
      },
    );

    if (client.sourceLead?.id) {
      await this.timeline.record(
        client.sourceLead.id,
        LeadActivityType.DOCUMENT_GENERATED,
        'Reporting summary generated',
        output.title,
      );
    }

    return { ...output, documentId: doc.id };
  }

  async generateAdminPackForClient(
    clientId: string,
    body?: { teamNotes?: string; additionalContext?: string },
  ) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      include: {
        documents: true,
        contacts: true,
        sourceLead: true,
        deals: { orderBy: { updatedAt: 'desc' }, take: 1 },
      },
    });
    if (!client) throw new NotFoundException(`Client "${clientId}" not found`);

    const proposal = client.documents
      .find((d) => d.mergeKey === 'proposal-draft')
      ?.contentMarkdown?.trim();

    const workPlan = client.documents
      .find((d) => d.mergeKey === 'work-plan')
      ?.contentMarkdown?.trim();

    const reportingSummary = client.documents
      .find((d) => d.mergeKey === 'reporting-summary')
      ?.contentMarkdown?.trim();

    if (!proposal) {
      throw new BadRequestException(
        'Proposal required — generate on the Proposal tab first',
      );
    }

    const existingPack = client.documents.find(
      (d) => d.mergeKey === 'admin-pack',
    )?.contentMarkdown;

    const primaryContact =
      client.contacts.find((c) => c.isPrimary) ?? client.contacts[0];
    const contactName = primaryContact
      ? `${primaryContact.firstName} ${primaryContact.lastName}`.trim()
      : undefined;

    const deal = client.deals[0];

    const output = await this.adminPackAi.run({
      companyName: client.name,
      contactName,
      dealTitle: deal?.title,
      dealValue: deal?.value != null ? String(deal.value) : undefined,
      dealStage: deal?.stage,
      proposal,
      workPlan: workPlan ?? undefined,
      reportingSummary: reportingSummary ?? undefined,
      teamNotes: body?.teamNotes?.trim() || undefined,
      existingPack: existingPack ?? undefined,
      additionalContext: await this.mergeAttachmentContext(
        client.id,
        body?.additionalContext,
      ),
    });

    const doc = await this.documents.upsertByMergeKey(clientId, 'admin-pack', {
      slot: DocumentSlot.ADMIN,
      kind: DocumentKind.OTHER,
      title: output.title,
      contentMarkdown: output.content,
      leadId: client.sourceLead?.id ?? undefined,
    });

    if (client.sourceLead?.id) {
      await this.timeline.record(
        client.sourceLead.id,
        LeadActivityType.DOCUMENT_GENERATED,
        'Admin pack generated',
        output.title,
      );
    }

    return { ...output, documentId: doc.id };
  }

  async seedWorkOnWon(
    clientId: string,
  ): Promise<{ seeded: boolean; documentId?: string }> {
    const existing = await this.prisma.clientDocument.findFirst({
      where: { clientId, mergeKey: 'work-plan' },
    });
    if (existing) return { seeded: false };

    const proposal = await this.prisma.clientDocument.findFirst({
      where: { clientId, mergeKey: 'proposal-draft' },
    });
    if (!proposal?.contentMarkdown?.trim()) return { seeded: false };

    const result = await this.generateWorkPlanForClient(clientId);
    return { seeded: true, documentId: result.documentId };
  }

  async sendQuestionnaire(questionnaireId: string) {
    const q = await this.prisma.questionnaire.findUnique({
      where: { id: questionnaireId },
    });
    if (!q)
      throw new NotFoundException(
        `Questionnaire "${questionnaireId}" not found`,
      );
    if (q.status !== QuestionnaireStatus.APPROVED) {
      throw new BadRequestException(
        'Questionnaire must be approved before sending',
      );
    }

    const updated = await this.prisma.questionnaire.update({
      where: { id: questionnaireId },
      data: { status: QuestionnaireStatus.SENT },
    });

    await this.setStatus(q.leadId, LeadStatus.QUESTIONNAIRE_SENT, {
      type: LeadActivityType.QUESTIONNAIRE_SENT,
      title: 'Questionnaire sent',
      description: updated.title,
    });

    return updated;
  }
}
