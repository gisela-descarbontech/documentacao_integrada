import { describe, it, expect, vi } from 'vitest';
import * as fc from 'fast-check';
import {
  DocumentClassificationService,
  DocumentRepository,
} from '../../src/services/DocumentClassificationService';

/**
 * Feature: document-management-pdf, Property 2: Classificação obrigatória para submissão
 *
 * Para qualquer documento submetido sem um tipo de documento selecionado
 * (dentre RELATORIO_SAT, BOLETIM_CONFORMIDADE, NFE, CERTIFICADO_QUALIDADE_BIODIESEL),
 * o sistema SHALL rejeitar a submissão e retornar erro indicando que a classificação é obrigatória.
 *
 * **Validates: Requirements 2.2**
 */

const VALID_DOCUMENT_TYPES = [
  'RELATORIO_SAT',
  'BOLETIM_CONFORMIDADE',
  'NFE',
  'CERTIFICADO_QUALIDADE_BIODIESEL',
] as const;

function createMockRepository(): DocumentRepository {
  return {
    findById: vi.fn().mockResolvedValue({ id: 'doc-1', document_type: null, status: 'UPLOADED' }),
    updateDocumentType: vi.fn().mockImplementation(async (id, type) => ({
      id,
      document_type: type,
      status: 'UPLOADED',
    })),
    confirmClassification: vi.fn().mockResolvedValue({
      id: 'doc-1',
      document_type: 'RELATORIO_SAT',
      status: 'CONFIRMED',
    }),
  };
}

describe('Feature: document-management-pdf, Property 2: Classificação obrigatória para submissão', () => {
  /**
   * **Validates: Requirements 2.2**
   *
   * Property: classifyDocument ALWAYS rejects when documentType is falsy
   * (null, undefined, empty string, 0, false, NaN).
   */
  it('should always reject submission when documentType is falsy', () => {
    const repository = createMockRepository();
    const service = new DocumentClassificationService(repository);

    const falsyArbitrary = fc.oneof(
      fc.constant(null),
      fc.constant(undefined),
      fc.constant(''),
      fc.constant(0),
      fc.constant(false),
      fc.constant(NaN)
    );

    fc.assert(
      fc.asyncProperty(falsyArbitrary, async (falsyType) => {
        const result = await service.classifyDocument('doc-1', falsyType);

        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.code).toBe(400);
          expect(result.error).toContain('obrigatório');
        }
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Validates: Requirements 2.2**
   *
   * Property: classifyDocument ALWAYS rejects when documentType is a random string
   * that is NOT one of the 4 valid types.
   */
  it('should always reject submission when documentType is an invalid string', () => {
    const repository = createMockRepository();
    const service = new DocumentClassificationService(repository);

    const invalidStringArbitrary = fc
      .string({ minLength: 1 })
      .filter((s) => !VALID_DOCUMENT_TYPES.includes(s as any));

    fc.assert(
      fc.asyncProperty(invalidStringArbitrary, async (invalidType) => {
        const result = await service.classifyDocument('doc-1', invalidType);

        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.code).toBe(400);
          expect(result.error).toContain('inválido');
        }
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Validates: Requirements 2.2**
   *
   * Property: classifyDocument ALWAYS succeeds when documentType is one of the
   * 4 valid types and the document exists and is not confirmed.
   */
  it('should always accept submission when documentType is a valid type', () => {
    const repository = createMockRepository();
    const service = new DocumentClassificationService(repository);

    const validTypeArbitrary = fc.constantFrom(...VALID_DOCUMENT_TYPES);

    fc.assert(
      fc.asyncProperty(validTypeArbitrary, async (validType) => {
        const result = await service.classifyDocument('doc-1', validType);

        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.result.documentType).toBe(validType);
        }
      }),
      { numRuns: 100 }
    );
  });
});
