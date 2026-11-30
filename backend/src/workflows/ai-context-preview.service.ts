import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LeadStatus, PipelineStage } from '@prisma/client';
import { DocumentSlot } from '@prisma/client';
import {
  buildLeadResearchUserPrompt,
  type LeadResearchSkillInput,
} from '../ai/skillpack/lead-research.skill';
import {
  buildProposalDraftUserPrompt,
  type ProposalDraftInput,
} from '../ai/skillpack/proposal-draft.skill';
import { WebsiteFetchService } from '../ai/website-fetch.service';
import { AttachmentsService } from '../attachments/attachments.service';
import { getMissingIntakeFields } from '../leads/lead-intake.util';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AiContextPreview,
  AiContextSection,
  AiContextSectionStatus,
} from './ai-context-preview.types';
import { LeadResearchEvidenceService } from '../ai/lead-research-evidence.service';

const PREVIEW_CHARS = 500;
const MAX_AI_CHARS_PER_FILE = 24_000;

@Injectable()
export class AiContextPreviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly attachments: AttachmentsService,
    private readonly websiteFetch: WebsiteFetchService,
    private readonly config: ConfigService,
    private readonly researchEvidence: LeadResearchEvidenceService,
  ) {}

  async previewLeadResearch(
    leadId: string,
    opts?: { additionalContext?: string; fetchWebsite?: boolean },
  ): Promise<AiContextPreview> {
    const { input, blockers, warnings, sections } =
      await this.buildLeadResearchBundle(leadId, opts);
    const assembledUserPrompt = buildLeadResearchUserPrompt(input);
    return this.finalizePreview({
      workflow: 'lead-research',
      systemPromptId: 'lead-research',
      systemPromptLabel: 'Lead Research skillpack',
      sections,
      assembledUserPrompt,
      blockers,
      warnings,
    });
  }

  async buildLeadResearchInput(
    leadId: string,
    opts?: { additionalContext?: string; fetchWebsite?: boolean },
  ): Promise<LeadResearchSkillInput> {
    const { input } = await this.buildLeadResearchBundle(leadId, opts);
    return input;
  }

  async previewClientProposal(
    clientId: string,
    opts?: { additionalContext?: string; scopeNotes?: string },
  ): Promise<AiContextPreview> {
    const { input, blockers, warnings, sections } =
      await this.buildClientProposalBundle(clientId, opts);
    const assembledUserPrompt = buildProposalDraftUserPrompt(input);
    return this.finalizePreview({
      workflow: 'client-proposal',
      systemPromptId: 'proposal-draft',
      systemPromptLabel: 'Proposal Draft skillpack',
      sections,
      assembledUserPrompt,
      blockers,
      warnings,
    });
  }

  async buildClientProposalInput(
    clientId: string,
    opts?: { additionalContext?: string; scopeNotes?: string },
  ): Promise<ProposalDraftInput> {
    const { input } = await this.buildClientProposalBundle(clientId, opts);
    return input;
  }

  private async buildLeadResearchBundle(
    leadId: string,
    opts?: { additionalContext?: string; fetchWebsite?: boolean },
  ) {
    const lead = await this.prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead) throw new NotFoundException(`Lead "${leadId}" not found`);

    const blockers: string[] = [];
    const warnings: string[] = [];
    const sections: AiContextSection[] = [];

    if (lead.pipelineStage === PipelineStage.LEAD) {
      blockers.push('Accept the lead before generating research');
    }
    if (lead.pipelineStage === PipelineStage.ARCHIVED) {
      blockers.push('Archived leads cannot receive research');
    }
    if (
      lead.status !== LeadStatus.RESEARCH_PENDING &&
      lead.status !== LeadStatus.RESEARCH_COMPLETE
    ) {
      blockers.push('Lead must be in research phase');
    }
    const missing = getMissingIntakeFields(lead);
    if (missing.length) {
      blockers.push(
        `Complete intake before generating research (missing: ${missing.join(', ')})`,
      );
    }

    const leadFieldsText = [
      `- Company: ${lead.companyName}`,
      `- Contact: ${lead.contactName}`,
      `- Email: ${lead.email}`,
      `- Website: ${lead.website ?? 'unknown'}`,
      `- Source: ${lead.source ?? 'unknown'}`,
    ].join('\n');
    sections.push(
      this.section('lead-fields', 'Lead data', leadFieldsText, 'ok', 'lead'),
    );

    const intakeNotes = lead.summary?.trim() ?? '';
    sections.push(
      this.section(
        'intake-notes',
        'Intake notes',
        intakeNotes || '(none)',
        intakeNotes ? 'ok' : 'missing',
        'lead.summary',
      ),
    );
    if (!intakeNotes) {
      warnings.push('No intake notes — research may be thin');
    }

    const evidenceBundle = await this.researchEvidence.gather({
      companyName: lead.companyName,
      contactName: lead.contactName,
      email: lead.email,
      website: lead.website,
    });

    sections.push(
      this.section(
        'deterministic-checks',
        'Deterministic checks',
        evidenceBundle.deterministic.summaryMarkdown,
        evidenceBundle.deterministic.flags.length ? 'partial' : 'ok',
        'lead-research-checks',
        {
          domainsMatch: evidenceBundle.deterministic.domainsMatch ?? 'unknown',
          isFreeEmail: evidenceBundle.deterministic.isFreeEmail,
        },
      ),
    );

    const searchPreview = evidenceBundle.webSearch.hits.length
      ? evidenceBundle.webSearch.hits
          .map((h) => `- ${h.title} (${h.url})`)
          .join('\n')
      : (evidenceBundle.webSearch.error ?? '(not run)');

    sections.push(
      this.section(
        'web-search',
        `Web search (${evidenceBundle.webSearch.hits.length} hits)`,
        searchPreview,
        evidenceBundle.webSearch.hits.length ? 'ok' : 'skipped',
        'tavily',
        { queryCount: evidenceBundle.webSearch.queries.length },
      ),
    );

    if (evidenceBundle.deterministic.flags.length) {
      warnings.push(
        `Deterministic flags: ${evidenceBundle.deterministic.flags.join('; ')}`,
      );
    }
    if (
      evidenceBundle.webSearch.enabled &&
      !evidenceBundle.webSearch.hits.length
    ) {
      warnings.push(
        'Web search returned no results — external verification may be thin',
      );
    }

    let websiteContent: string | undefined;
    if (lead.website?.trim()) {
      if (opts?.fetchWebsite) {
        const fetched = await this.websiteFetch.fetchText(lead.website);
        websiteContent = fetched ?? undefined;
        sections.push(
          this.section(
            'website-content',
            'Website (live fetch)',
            websiteContent ?? '(fetch failed or empty)',
            websiteContent ? 'ok' : 'missing',
            lead.website,
            { url: lead.website, fetchedLive: true },
          ),
        );
        if (!websiteContent) {
          warnings.push('Website fetch failed or returned no text');
        }
      } else {
        sections.push(
          this.section(
            'website-content',
            'Website (live fetch)',
            `Will fetch at generate time: ${lead.website}`,
            'skipped',
            lead.website,
            { url: lead.website, fetchedLive: false },
          ),
        );
      }
    } else {
      sections.push(
        this.section(
          'website-content',
          'Website',
          '(no URL on lead)',
          'skipped',
          undefined,
        ),
      );
    }

    const existingBrief = await this.prisma.researchBrief.findUnique({
      where: { leadId },
    });
    const existingDossier = existingBrief?.rawMarkdown?.trim() ?? '';
    sections.push(
      this.section(
        'existing-dossier',
        'Existing dossier (merge)',
        existingDossier || '(none — first run)',
        existingDossier ? 'ok' : 'skipped',
        'researchBrief.rawMarkdown',
      ),
    );

    const attachmentMeta = await this.buildAttachmentSections(
      lead.clientId,
      leadId,
      opts?.additionalContext,
      sections,
      warnings,
    );

    const mergedAttachments = await this.mergeAttachmentContext(
      lead.clientId,
      opts?.additionalContext,
      leadId,
    );

    const input: LeadResearchSkillInput = {
      companyName: lead.companyName,
      contactName: lead.contactName,
      email: lead.email,
      website: lead.website ?? undefined,
      websiteContent,
      source: lead.source ?? undefined,
      summary: lead.summary ?? undefined,
      existingDossier: existingDossier || undefined,
      additionalContext: mergedAttachments,
      evidenceContext: evidenceBundle.evidenceMarkdown,
    };

    return { input, blockers, warnings, sections, attachmentMeta };
  }

  private async buildClientProposalBundle(
    clientId: string,
    opts?: { additionalContext?: string; scopeNotes?: string },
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

    const blockers: string[] = [];
    const warnings: string[] = [];
    const sections: AiContextSection[] = [];

    const dossierDoc = client.documents.find(
      (d) => d.mergeKey === 'research-dossier',
    );
    const brief = client.sourceLead?.researchBrief;
    const dossier =
      dossierDoc?.contentMarkdown ??
      brief?.rawMarkdown ??
      brief?.companySummary ??
      '';
    sections.push(
      this.section(
        'research-dossier',
        'Research dossier',
        dossier.trim() || '(missing)',
        dossier.trim() ? 'ok' : 'missing',
        dossierDoc
          ? 'clientDocument:research-dossier'
          : 'sourceLead.researchBrief',
      ),
    );
    if (!dossier.trim()) {
      blockers.push(
        'Research dossier required — promote from lead or add to Source',
      );
    }

    const meetingNotes = client.documents
      .filter(
        (d) => d.slot === DocumentSlot.MEETINGS && d.contentMarkdown?.trim(),
      )
      .map((d) => `## ${d.title}\n${d.contentMarkdown}`)
      .join('\n\n');
    sections.push(
      this.section(
        'meeting-notes',
        'Meeting notes',
        meetingNotes || '(none)',
        meetingNotes ? 'ok' : 'skipped',
        'clientDocument:MEETINGS',
        {
          count: client.documents.filter(
            (d) => d.slot === DocumentSlot.MEETINGS,
          ).length,
        },
      ),
    );
    if (!meetingNotes) {
      warnings.push('No meeting notes on client record');
    }

    const followUpDoc = client.documents.find(
      (d) => d.mergeKey === 'follow-up-questions',
    );
    const followUp = followUpDoc?.contentMarkdown?.trim() ?? '';
    sections.push(
      this.section(
        'follow-up-questions',
        'Follow-up / scoping questions',
        followUp || '(none)',
        followUp ? 'ok' : 'skipped',
        'clientDocument:follow-up-questions',
      ),
    );

    const scopingDoc = client.documents.find(
      (d) => d.mergeKey === 'scoping-brief',
    );
    const scoping = scopingDoc?.contentMarkdown?.trim() ?? '';
    sections.push(
      this.section(
        'scoping-brief',
        'Scoping brief',
        scoping || '(none)',
        scoping ? 'ok' : 'skipped',
        'clientDocument:scoping-brief',
      ),
    );
    if (!scoping) {
      warnings.push('No scoping brief in Strategy folder');
    }

    const existingProposal =
      client.documents
        .find((d) => d.mergeKey === 'proposal-draft')
        ?.contentMarkdown?.trim() ?? '';
    sections.push(
      this.section(
        'existing-proposal',
        'Existing proposal draft (merge)',
        existingProposal || '(none — first run)',
        existingProposal ? 'ok' : 'skipped',
        'clientDocument:proposal-draft',
      ),
    );

    const scopeNotes = opts?.scopeNotes?.trim() ?? '';
    sections.push(
      this.section(
        'scope-notes',
        'Team scope notes',
        scopeNotes || '(none)',
        scopeNotes ? 'ok' : 'skipped',
        'request.scopeNotes',
      ),
    );

    const additionalContext = opts?.additionalContext?.trim() ?? '';
    if (additionalContext) {
      sections.push(
        this.section(
          'regenerate-context',
          'Regenerate / additional context',
          additionalContext,
          'ok',
          'request.additionalContext',
        ),
      );
    }

    await this.buildAttachmentSections(
      client.id,
      null,
      undefined,
      sections,
      warnings,
      false,
    );

    const primaryContact =
      client.contacts.find((c) => c.isPrimary) ?? client.contacts[0];
    const contactName = primaryContact
      ? `${primaryContact.firstName} ${primaryContact.lastName}`.trim()
      : client.sourceLead?.contactName;

    const mergedAttachments = await this.mergeAttachmentContext(
      client.id,
      opts?.additionalContext,
    );

    const input: ProposalDraftInput = {
      companyName: client.name,
      contactName,
      researchDossier: dossier,
      followUpQuestions: followUp || undefined,
      meetingNotes: meetingNotes || undefined,
      scopeNotes: scopeNotes || undefined,
      existingProposal: existingProposal || undefined,
      scopingBrief: scoping || undefined,
      additionalContext: mergedAttachments,
    };

    return { input, blockers, warnings, sections };
  }

  private async buildAttachmentSections(
    clientId: string | null,
    leadId: string | null,
    teamNotes: string | undefined,
    sections: AiContextSection[],
    warnings: string[],
    includeTeamNotesInMerge = true,
  ) {
    const files: {
      filename: string;
      charCount: number;
      status: AiContextSectionStatus;
      included: boolean;
      method?: string | null;
    }[] = [];

    if (leadId) {
      const leadFiles =
        await this.attachments.listSourceAttachmentsForLead(leadId);
      for (const f of leadFiles) {
        const included = f.includeInAi && !!f.extractedText?.trim();
        const charCount = included
          ? Math.min(f.extractedText!.length, MAX_AI_CHARS_PER_FILE)
          : 0;
        const status = this.attachmentStatus(f);
        files.push({
          filename: f.filename,
          charCount,
          status,
          included,
          method: f.extractionMethod,
        });
        if (f.includeInAi && status === 'partial') {
          warnings.push(`Lead file "${f.filename}" has partial extraction`);
        }
        if (f.includeInAi && status === 'missing') {
          warnings.push(`Lead file "${f.filename}" has no extracted text`);
        }
      }
    }

    if (clientId) {
      const clientFiles =
        await this.attachments.listSourceAttachmentsForClient(clientId);
      for (const f of clientFiles) {
        const included = f.includeInAi && !!f.extractedText?.trim();
        const charCount = included
          ? Math.min(f.extractedText!.length, MAX_AI_CHARS_PER_FILE)
          : 0;
        const status = this.attachmentStatus(f);
        files.push({
          filename: f.filename,
          charCount,
          status,
          included,
          method: f.extractionMethod,
        });
        if (f.includeInAi && status === 'partial') {
          warnings.push(`Client file "${f.filename}" has partial extraction`);
        }
        if (f.includeInAi && status === 'missing') {
          warnings.push(`Client file "${f.filename}" has no extracted text`);
        }
      }
    }

    const includedFiles = files.filter((f) => f.included);
    const attachmentText = includedFiles.length
      ? includedFiles
          .map(
            (f) => `### ${f.filename}\n(${f.charCount.toLocaleString()} chars)`,
          )
          .join('\n')
      : '(no source files included for AI)';

    const overallStatus: AiContextSectionStatus =
      includedFiles.length === 0
        ? 'missing'
        : files.some((f) => f.included && f.status === 'partial')
          ? 'partial'
          : 'ok';

    if (includedFiles.length === 0 && (leadId || clientId)) {
      warnings.push(
        'No source attachments included for AI (check Include in AI toggles)',
      );
    }

    sections.push(
      this.section(
        'attachments',
        `Source file attachments (${includedFiles.length} included)`,
        attachmentText,
        overallStatus,
        'attachments:SOURCE',
        {
          fileCount: files.length,
          includedCount: includedFiles.length,
        },
      ),
    );

    if (includeTeamNotesInMerge && teamNotes?.trim()) {
      // shown separately in proposal flow
    }

    return files;
  }

  private attachmentStatus(file: {
    includeInAi: boolean;
    extractedText: string | null;
    extractionStatus?: string | null;
  }): AiContextSectionStatus {
    if (!file.includeInAi) return 'skipped';
    const text = file.extractedText?.trim() ?? '';
    if (!text) return 'missing';
    if (file.extractionStatus === 'partial' || text.length < 200)
      return 'partial';
    return 'ok';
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

  private section(
    id: string,
    label: string,
    text: string,
    status: AiContextSectionStatus,
    source?: string,
    meta?: Record<string, string | number | boolean>,
  ): AiContextSection {
    const trimmed = text.trim();
    return {
      id,
      label,
      status,
      charCount: trimmed.length,
      preview:
        trimmed.slice(0, PREVIEW_CHARS) +
        (trimmed.length > PREVIEW_CHARS ? '…' : ''),
      fullAvailable: trimmed.length > PREVIEW_CHARS,
      source,
      meta,
    };
  }

  private finalizePreview(args: {
    workflow: AiContextPreview['workflow'];
    systemPromptId: string;
    systemPromptLabel: string;
    sections: AiContextSection[];
    assembledUserPrompt: string;
    blockers: string[];
    warnings: string[];
  }): AiContextPreview {
    const model =
      this.config.get<string>('AI_MODEL') ?? 'claude-sonnet-4-20250514';
    const totalUserChars = args.assembledUserPrompt.length;
    return {
      workflow: args.workflow,
      model,
      systemPromptId: args.systemPromptId,
      systemPromptLabel: args.systemPromptLabel,
      sections: args.sections,
      assembledUserPrompt: args.assembledUserPrompt,
      totalUserChars,
      estimatedTokens: Math.ceil(totalUserChars / 4),
      warnings: args.warnings,
      blockers: args.blockers,
      canGenerate: args.blockers.length === 0,
    };
  }
}