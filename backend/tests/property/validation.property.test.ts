import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { DocumentUploadService, FileInput } from '../../src/services/DocumentUploadService';

/**
 * Feature: document-management-pdf, Property 1: Validação de arquivo (formato, tamanho e quantidade)
 *
 * Para qualquer conjunto de arquivos submetidos a uma operação, o sistema SHALL aceitar apenas
 * arquivos com formato PDF, JPEG ou PNG, com tamanho máximo de 20MB cada, e no máximo 10 arquivos
 * por operação. Arquivos que violem qualquer uma dessas restrições devem ser rejeitados com a
 * mensagem de erro apropriada.
 *
 * **Validates: Requirements 1.1, 1.3, 1.4, 1.5**
 */

const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20MB
const MAX_FILES_PER_OPERATION = 10;

// Arbitrary MIME types including valid and invalid ones
const allMimeTypes = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/bmp',
  'image/webp',
  'application/msword',
  'application/zip',
  'text/plain',
  'video/mp4',
  'audio/mpeg',
  'application/octet-stream',
];

const arbitraryMimeType = fc.oneof(
  fc.constantFrom(...allMimeTypes),
  fc.string().map((s) => `application/${s}`),
);

// Arbitrary file size from 0 to 30MB
const arbitraryFileSize = fc.integer({ min: 0, max: 30 * 1024 * 1024 });

// Arbitrary file input generator
const arbitraryFileInput = fc.record({
  originalname: fc.string({ minLength: 1, maxLength: 50 }).map((s) => `${s}.file`),
  mimetype: arbitraryMimeType,
  size: arbitraryFileSize,
  buffer: fc.constant(Buffer.alloc(0)), // Buffer content is not relevant for validation
});

// Create a mock pool that returns a configurable document count
function createMockPool(documentCount: number) {
  return {
    query: async () => ({
      rows: [{ count: String(documentCount) }],
    }),
  } as any;
}

describe('Feature: document-management-pdf, Property 1: Validação de arquivo (formato, tamanho e quantidade)', () => {
  it('should accept a file if and only if its MIME type is valid AND size ≤ 20MB', () => {
    const service = new DocumentUploadService(createMockPool(0));

    fc.assert(
      fc.property(arbitraryFileInput, (file: FileInput) => {
        const result = service.validateFile(file);

        const isValidMimeType = ALLOWED_MIME_TYPES.includes(file.mimetype);
        const isValidSize = file.size <= MAX_FILE_SIZE_BYTES;
        const shouldBeValid = isValidMimeType && isValidSize;

        // Property: file is valid if and only if MIME type is allowed AND size ≤ 20MB
        expect(result.valid).toBe(shouldBeValid);

        // Verify correct error codes are returned
        if (!isValidMimeType) {
          expect(result.errors.some((e) => e.code === 'INVALID_FORMAT')).toBe(true);
        }
        if (!isValidSize) {
          expect(result.errors.some((e) => e.code === 'FILE_TOO_LARGE')).toBe(true);
        }
        if (shouldBeValid) {
          expect(result.errors).toHaveLength(0);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('should enforce maximum of 10 files per operation', () => {
    fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 20 }),
        async (currentCount: number) => {
          const service = new DocumentUploadService(createMockPool(currentCount));
          const result = await service.checkFileLimit('test-operation-id');

          const shouldBeValid = currentCount < MAX_FILES_PER_OPERATION;

          // Property: operation accepts new files only if current count < 10
          expect(result.valid).toBe(shouldBeValid);

          if (!shouldBeValid) {
            expect(result.errors.some((e) => e.code === 'MAX_FILES_EXCEEDED')).toBe(true);
          } else {
            expect(result.errors).toHaveLength(0);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
