import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DocumentUploadService, FileInput } from '../../../src/services/DocumentUploadService';

// Mock pg Pool
const mockQuery = vi.fn();
const mockPool = { query: mockQuery } as any;

describe('DocumentUploadService', () => {
  let service: DocumentUploadService;

  beforeEach(() => {
    service = new DocumentUploadService(mockPool);
    vi.clearAllMocks();
  });

  describe('validateFile', () => {
    it('should accept a valid PDF file', () => {
      const file: FileInput = {
        originalname: 'document.pdf',
        mimetype: 'application/pdf',
        size: 1024,
        buffer: Buffer.alloc(1024),
      };

      const result = service.validateFile(file);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should accept a valid JPEG file', () => {
      const file: FileInput = {
        originalname: 'photo.jpg',
        mimetype: 'image/jpeg',
        size: 5 * 1024 * 1024,
        buffer: Buffer.alloc(100),
      };

      const result = service.validateFile(file);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should accept a valid PNG file', () => {
      const file: FileInput = {
        originalname: 'scan.png',
        mimetype: 'image/png',
        size: 10 * 1024 * 1024,
        buffer: Buffer.alloc(100),
      };

      const result = service.validateFile(file);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject an invalid format (GIF)', () => {
      const file: FileInput = {
        originalname: 'image.gif',
        mimetype: 'image/gif',
        size: 1024,
        buffer: Buffer.alloc(1024),
      };

      const result = service.validateFile(file);
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].code).toBe('INVALID_FORMAT');
    });

    it('should reject a file exceeding 20MB', () => {
      const file: FileInput = {
        originalname: 'large.pdf',
        mimetype: 'application/pdf',
        size: 21 * 1024 * 1024,
        buffer: Buffer.alloc(100),
      };

      const result = service.validateFile(file);
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].code).toBe('FILE_TOO_LARGE');
    });

    it('should accept a file exactly at 20MB', () => {
      const file: FileInput = {
        originalname: 'exact.pdf',
        mimetype: 'application/pdf',
        size: 20 * 1024 * 1024,
        buffer: Buffer.alloc(100),
      };

      const result = service.validateFile(file);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should return multiple errors for invalid format AND size', () => {
      const file: FileInput = {
        originalname: 'bad.bmp',
        mimetype: 'image/bmp',
        size: 25 * 1024 * 1024,
        buffer: Buffer.alloc(100),
      };

      const result = service.validateFile(file);
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(2);
      expect(result.errors.map((e) => e.code)).toContain('INVALID_FORMAT');
      expect(result.errors.map((e) => e.code)).toContain('FILE_TOO_LARGE');
    });
  });

  describe('checkFileLimit', () => {
    it('should allow upload when under the limit', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [{ count: '5' }] });

      const result = await service.checkFileLimit('operation-123');
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject when at the limit (10 files)', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [{ count: '10' }] });

      const result = await service.checkFileLimit('operation-123');
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].code).toBe('MAX_FILES_EXCEEDED');
    });

    it('should reject when over the limit', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [{ count: '12' }] });

      const result = await service.checkFileLimit('operation-123');
      expect(result.valid).toBe(false);
      expect(result.errors[0].code).toBe('MAX_FILES_EXCEEDED');
    });

    it('should allow upload when at 9 files (one below limit)', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [{ count: '9' }] });

      const result = await service.checkFileLimit('operation-123');
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe('uploadDocument', () => {
    it('should generate a UUID and save metadata to the database', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [] });

      const file: FileInput = {
        originalname: 'test.pdf',
        mimetype: 'application/pdf',
        size: 2048,
        buffer: Buffer.alloc(2048),
      };

      const result = await service.uploadDocument(file, 'operation-456');

      expect(result.documentId).toBeDefined();
      expect(result.documentId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      );
      expect(result.fileName).toBe('test.pdf');
      expect(result.fileSize).toBe(2048);
      expect(result.mimeType).toBe('application/pdf');
      expect(result.storageKey).toContain('operation-456');
      expect(result.storageKey).toContain(result.documentId);
      expect(result.previewUrl).toBe(`/api/documents/${result.documentId}/preview`);
      expect(result.uploadedAt).toBeInstanceOf(Date);

      expect(mockQuery).toHaveBeenCalledTimes(1);
      const [query, params] = mockQuery.mock.calls[0];
      expect(query).toContain('INSERT INTO documents');
      expect(params[0]).toBe(result.documentId);
      expect(params[1]).toBe('operation-456');
      expect(params[2]).toBe('test.pdf');
      expect(params[3]).toBe('application/pdf');
      expect(params[4]).toBe(2048);
    });
  });
});
