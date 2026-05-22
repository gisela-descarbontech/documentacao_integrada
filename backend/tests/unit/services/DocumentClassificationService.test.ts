import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  DocumentClassificationService,
  DocumentRepository,
  DocumentRecord,
} from '../../../src/services/DocumentClassificationService';

function createMockRepository(overrides: Partial<DocumentRepository> = {}): DocumentRepository {
  return {
    findById: vi.fn().mockResolvedValue(null),
    updateDocumentType: vi.fn().mockResolvedValue(null),
    confirmClassification: vi.fn().mockResolvedValue(null),
    ...overrides,
  };
}

describe('DocumentClassificationService', () => {
  let service: DocumentClassificationService;
  let repository: DocumentRepository;

  const mockDocument: DocumentRecord = {
    id: 'doc-123',
    document_type: null,
    status: 'UPLOADED',
  };

  beforeEach(() => {
    repository = createMockRepository({
      findById: vi.fn().mockResolvedValue({ ...mockDocument }),
      updateDocumentType: vi.fn().mockImplementation(async (id, type) => ({
        id,
        document_type: type,
        status: 'UPLOADED',
      })),
      confirmClassification: vi.fn().mockImplementation(async (id) => ({
        id,
        document_type: 'RELATORIO_SAT',
        status: 'CONFIRMED',
      })),
    });
    service = new DocumentClassificationService(repository);
  });

  describe('getAvailableTypes', () => {
    it('should return all 4 valid document types', () => {
      const types = service.getAvailableTypes();
      expect(types).toEqual([
        'RELATORIO_SAT',
        'BOLETIM_CONFORMIDADE',
        'NFE',
        'CERTIFICADO_QUALIDADE_BIODIESEL',
      ]);
    });
  });

  describe('isValidDocumentType', () => {
    it('should return true for valid types', () => {
      expect(service.isValidDocumentType('RELATORIO_SAT')).toBe(true);
      expect(service.isValidDocumentType('BOLETIM_CONFORMIDADE')).toBe(true);
      expect(service.isValidDocumentType('NFE')).toBe(true);
      expect(service.isValidDocumentType('CERTIFICADO_QUALIDADE_BIODIESEL')).toBe(true);
    });

    it('should return false for invalid types', () => {
      expect(service.isValidDocumentType('INVALID')).toBe(false);
      expect(service.isValidDocumentType('')).toBe(false);
      expect(service.isValidDocumentType(null)).toBe(false);
      expect(service.isValidDocumentType(undefined)).toBe(false);
      expect(service.isValidDocumentType(123)).toBe(false);
    });
  });

  describe('classifyDocument', () => {
    it('should return 400 when documentType is not provided', async () => {
      const result = await service.classifyDocument('doc-123', undefined);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.code).toBe(400);
        expect(result.error).toContain('obrigatório');
      }
    });

    it('should return 400 when documentType is empty string', async () => {
      const result = await service.classifyDocument('doc-123', '');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.code).toBe(400);
        expect(result.error).toContain('obrigatório');
      }
    });

    it('should return 400 when documentType is null', async () => {
      const result = await service.classifyDocument('doc-123', null);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.code).toBe(400);
        expect(result.error).toContain('obrigatório');
      }
    });

    it('should return 400 when documentType is invalid', async () => {
      const result = await service.classifyDocument('doc-123', 'INVALID_TYPE');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.code).toBe(400);
        expect(result.error).toContain('inválido');
      }
    });

    it('should return 404 when document is not found', async () => {
      repository.findById = vi.fn().mockResolvedValue(null);
      const result = await service.classifyDocument('nonexistent', 'NFE');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.code).toBe(404);
        expect(result.error).toContain('não encontrado');
      }
    });

    it('should return 409 when document is already confirmed', async () => {
      repository.findById = vi.fn().mockResolvedValue({
        ...mockDocument,
        status: 'CONFIRMED',
        document_type: 'NFE',
      });
      const result = await service.classifyDocument('doc-123', 'RELATORIO_SAT');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.code).toBe(409);
        expect(result.error).toContain('confirmado');
      }
    });

    it('should successfully classify a document with a valid type', async () => {
      const result = await service.classifyDocument('doc-123', 'RELATORIO_SAT');
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.result.documentId).toBe('doc-123');
        expect(result.result.documentType).toBe('RELATORIO_SAT');
        expect(result.result.classifiedAt).toBeInstanceOf(Date);
      }
    });

    it('should allow changing type while not confirmed', async () => {
      repository.findById = vi.fn().mockResolvedValue({
        ...mockDocument,
        document_type: 'NFE',
        status: 'UPLOADED',
      });

      const result = await service.classifyDocument('doc-123', 'BOLETIM_CONFORMIDADE');
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.result.documentType).toBe('BOLETIM_CONFORMIDADE');
      }
      expect(repository.updateDocumentType).toHaveBeenCalledWith('doc-123', 'BOLETIM_CONFORMIDADE');
    });
  });

  describe('confirmClassification', () => {
    it('should return 404 when document is not found', async () => {
      repository.findById = vi.fn().mockResolvedValue(null);
      const result = await service.confirmClassification('nonexistent');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.code).toBe(404);
      }
    });

    it('should return 400 when document has no type assigned', async () => {
      repository.findById = vi.fn().mockResolvedValue({
        ...mockDocument,
        document_type: null,
      });
      const result = await service.confirmClassification('doc-123');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.code).toBe(400);
        expect(result.error).toContain('tipo de documento');
      }
    });

    it('should return 409 when document is already confirmed', async () => {
      repository.findById = vi.fn().mockResolvedValue({
        ...mockDocument,
        document_type: 'NFE',
        status: 'CONFIRMED',
      });
      const result = await service.confirmClassification('doc-123');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.code).toBe(409);
      }
    });

    it('should successfully confirm classification', async () => {
      repository.findById = vi.fn().mockResolvedValue({
        ...mockDocument,
        document_type: 'RELATORIO_SAT',
        status: 'UPLOADED',
      });
      repository.confirmClassification = vi.fn().mockResolvedValue({
        id: 'doc-123',
        document_type: 'RELATORIO_SAT',
        status: 'CONFIRMED',
      });

      const result = await service.confirmClassification('doc-123');
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.result.documentId).toBe('doc-123');
        expect(result.result.documentType).toBe('RELATORIO_SAT');
      }
    });
  });
});
