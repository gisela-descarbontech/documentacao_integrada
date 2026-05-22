import type { DocumentType, ClassificationResult } from '../../../shared/src/types/document';

const VALID_DOCUMENT_TYPES: DocumentType[] = [
  'RELATORIO_SAT',
  'BOLETIM_CONFORMIDADE',
  'NFE',
  'CERTIFICADO_QUALIDADE_BIODIESEL',
];

export interface DocumentRecord {
  id: string;
  document_type: DocumentType | null;
  status: string;
}

export interface DocumentRepository {
  findById(id: string): Promise<DocumentRecord | null>;
  updateDocumentType(id: string, documentType: DocumentType): Promise<DocumentRecord>;
  confirmClassification(id: string): Promise<DocumentRecord>;
}

export class DocumentClassificationService {
  constructor(private readonly repository: DocumentRepository) {}

  /**
   * Returns the list of valid document types.
   */
  getAvailableTypes(): DocumentType[] {
    return [...VALID_DOCUMENT_TYPES];
  }

  /**
   * Validates that a given type is one of the 4 valid document types.
   */
  isValidDocumentType(type: unknown): type is DocumentType {
    return typeof type === 'string' && VALID_DOCUMENT_TYPES.includes(type as DocumentType);
  }

  /**
   * Classifies a document with the given type.
   * - Returns error if documentType is missing or invalid
   * - Returns error if document is already confirmed
   * - Allows changing type while not confirmed
   */
  async classifyDocument(
    documentId: string,
    documentType: unknown
  ): Promise<{ success: true; result: ClassificationResult } | { success: false; error: string; code: number }> {
    if (!documentType) {
      return {
        success: false,
        error: 'O tipo de documento é obrigatório. Selecione um dos tipos disponíveis.',
        code: 400,
      };
    }

    if (!this.isValidDocumentType(documentType)) {
      return {
        success: false,
        error: `Tipo de documento inválido. Tipos aceitos: ${VALID_DOCUMENT_TYPES.join(', ')}`,
        code: 400,
      };
    }

    const document = await this.repository.findById(documentId);

    if (!document) {
      return {
        success: false,
        error: 'Documento não encontrado.',
        code: 404,
      };
    }

    if (document.status === 'CONFIRMED') {
      return {
        success: false,
        error: 'Não é possível alterar a classificação de um documento já confirmado.',
        code: 409,
      };
    }

    const updated = await this.repository.updateDocumentType(documentId, documentType);

    return {
      success: true,
      result: {
        documentId: updated.id,
        documentType: updated.document_type!,
        classifiedAt: new Date(),
        classifiedBy: 'system',
      },
    };
  }

  /**
   * Confirms the classification of a document, locking it from further changes.
   * - Returns error if document has no type assigned
   * - Returns error if document is already confirmed
   */
  async confirmClassification(
    documentId: string
  ): Promise<{ success: true; result: ClassificationResult } | { success: false; error: string; code: number }> {
    const document = await this.repository.findById(documentId);

    if (!document) {
      return {
        success: false,
        error: 'Documento não encontrado.',
        code: 404,
      };
    }

    if (!document.document_type) {
      return {
        success: false,
        error: 'Não é possível confirmar sem um tipo de documento selecionado.',
        code: 400,
      };
    }

    if (document.status === 'CONFIRMED') {
      return {
        success: false,
        error: 'Documento já está confirmado.',
        code: 409,
      };
    }

    const confirmed = await this.repository.confirmClassification(documentId);

    return {
      success: true,
      result: {
        documentId: confirmed.id,
        documentType: confirmed.document_type!,
        classifiedAt: new Date(),
        classifiedBy: 'system',
      },
    };
  }
}
