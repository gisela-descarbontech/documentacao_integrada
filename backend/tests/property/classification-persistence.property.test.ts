import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  DocumentClassificationService,
  DocumentRepository,
  DocumentRecord,
} from '../../src/services/DocumentClassificationService';
import type { DocumentType } from '../../../shared/src/types/document';

/**
 * Feature: document-management-pdf, Property 3: Persistência da classificação
 *
 * Para qualquer documento e qualquer sequência de alterações de tipo antes da confirmação,
 * o tipo final selecionado no momento da confirmação SHALL ser o tipo persistido e associado
 * ao documento. Alterações anteriores não devem afetar o resultado final.
 *
 * **Validates: Requirements 2.3, 2.4**
 */

const VALID_DOCUMENT_TYPES: DocumentType[] = [
  'RELATORIO_SAT',
  'BOLETIM_CONFORMIDADE',
  'NFE',
  'CERTIFICADO_QUALIDADE_BIODIESEL',
];

// Generator for a non-empty sequence of valid document types (1 to 20 changes)
const arbitraryTypeSequence = fc.array(fc.constantFrom(...VALID_DOCUMENT_TYPES), {
  minLength: 1,
  maxLength: 20,
});

/**
 * Creates a mock repository that tracks the current document state in memory.
 * This allows us to verify that the final persisted type matches the last type
 * in the sequence at the moment of confirmation.
 */
function createStatefulMockRepository(documentId: string): DocumentRepository & { getState: () => DocumentRecord } {
  const state: DocumentRecord = {
    id: documentId,
    document_type: null,
    status: 'UPLOADED',
  };

  return {
    findById: async (id: string) => {
      if (id !== documentId) return null;
      return { ...state };
    },
    updateDocumentType: async (id: string, documentType: DocumentType) => {
      state.document_type = documentType;
      return { ...state };
    },
    confirmClassification: async (id: string) => {
      state.status = 'CONFIRMED';
      return { ...state };
    },
    getState: () => ({ ...state }),
  };
}

describe('Feature: document-management-pdf, Property 3: Persistência da classificação', () => {
  it('should persist only the final type at the moment of confirmation, regardless of prior changes', () => {
    fc.assert(
      fc.asyncProperty(arbitraryTypeSequence, async (typeSequence: DocumentType[]) => {
        const documentId = 'doc-test-001';
        const repository = createStatefulMockRepository(documentId);
        const service = new DocumentClassificationService(repository);

        // Apply each type change in the sequence
        for (const type of typeSequence) {
          const result = await service.classifyDocument(documentId, type);
          expect(result.success).toBe(true);
        }

        // The last type in the sequence is the one that should be persisted
        const expectedFinalType = typeSequence[typeSequence.length - 1];

        // Confirm the classification
        const confirmResult = await service.confirmClassification(documentId);
        expect(confirmResult.success).toBe(true);

        // Property: the persisted type after confirmation is always the last type in the sequence
        if (confirmResult.success) {
          expect(confirmResult.result.documentType).toBe(expectedFinalType);
        }

        // Verify the repository state reflects the final type
        const finalState = repository.getState();
        expect(finalState.document_type).toBe(expectedFinalType);
        expect(finalState.status).toBe('CONFIRMED');
      }),
      { numRuns: 100 },
    );
  });
});
