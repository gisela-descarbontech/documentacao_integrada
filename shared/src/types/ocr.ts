import { DocumentType } from './document';

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ExtractedField {
  name: string;
  value: string | null;
  confidence: number;
  boundingBox?: BoundingBox;
  status: 'EXTRACTED' | 'LOW_CONFIDENCE' | 'NOT_FOUND';
}

export interface FieldDefinition {
  name: string;
  label: string;
  required: boolean;
  type: 'string' | 'number' | 'date';
}

export interface OcrExtractionResult {
  documentId: string;
  documentType: DocumentType;
  fields: ExtractedField[];
  overallConfidence: number;
  processedAt: Date;
  processingTimeMs: number;
}
