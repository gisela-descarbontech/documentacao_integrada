export type DocumentType =
  | 'RELATORIO_SAT'
  | 'BOLETIM_CONFORMIDADE'
  | 'NFE'
  | 'CERTIFICADO_QUALIDADE_BIODIESEL';

export interface ValidationError {
  code: 'INVALID_FORMAT' | 'FILE_TOO_LARGE' | 'FILE_EMPTY' | 'MAX_FILES_EXCEEDED';
  message: string;
  details?: Record<string, unknown>;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export interface UploadResult {
  documentId: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  storageKey: string;
  previewUrl: string;
  uploadedAt: Date;
}

export interface ClassificationResult {
  documentId: string;
  documentType: DocumentType;
  classifiedAt: Date;
  classifiedBy: string;
}
