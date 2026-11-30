export interface ClientAttachment {
    id: string;
    clientId: string;
    leadId: string | null;
    slot: string;
    filename: string;
    mimeType: string;
    sizeBytes: number;
    extractedText: string | null;
    extractionStatus?: string | null;
    extractionMethod?: string | null;
    includeInAi: boolean;
    createdAt: string;
  }
  
  export interface LeadAttachment {
    id: string;
    leadId: string;
    slot: string;
    filename: string;
    mimeType: string;
    sizeBytes: number;
    extractedText: string | null;
    includeInAi: boolean;
    createdAt: string;
    extractionStatus?: string | null;
    extractionMethod?: string | null;
  }