import { DocumentType } from './document';

export interface GroupedDocument {
  documentId: string;
  documentType: DocumentType;
  fileName: string;
  status: 'DIGITALIZADO' | 'PENDENTE';
  digitalizedAt?: Date;
}

export interface ProductGroup {
  productName: string;
  documents: GroupedDocument[];
  completionStatus: 'COMPLETO' | 'PARCIAL' | 'PENDENTE';
  digitizedCount: number;
  totalRequired: number;
}
