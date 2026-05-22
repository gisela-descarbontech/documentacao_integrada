import { DocumentType } from './document';

export interface DocumentSummary {
  documentId: string;
  documentType: DocumentType;
  fileName: string;
}

export interface CoverPageData {
  productName: string;
  operationId: string;
  generatedAt: Date;
  documents: DocumentSummary[];
}

export interface PdfGenerationRequest {
  productGroup: string;
  operationId: string;
  documentIds: string[];
}

export interface PdfGenerationResult {
  pdfId: string;
  storageKey: string;
  downloadUrl: string;
  pageCount: number;
  fileSizeBytes: number;
  generatedAt: Date;
  expiresAt: Date;
  documentsIncluded: DocumentSummary[];
  documentsMissing: DocumentType[];
}
