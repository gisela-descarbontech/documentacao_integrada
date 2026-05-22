import { v4 as uuidv4 } from 'uuid';
import { Pool } from 'pg';
import { ValidationError, ValidationResult, UploadResult } from '../../../shared/src/types/document';

const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20MB
const MAX_FILES_PER_OPERATION = 10;

export interface FileInput {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export class DocumentUploadService {
  constructor(private pool: Pool) {}

  validateFile(file: FileInput): ValidationResult {
    const errors: ValidationError[] = [];

    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      errors.push({
        code: 'INVALID_FORMAT',
        message: 'Formato não suportado. Formatos aceitos: PDF, JPEG, PNG',
        details: { mimeType: file.mimetype, allowedTypes: ALLOWED_MIME_TYPES },
      });
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      errors.push({
        code: 'FILE_TOO_LARGE',
        message: 'Arquivo excede o limite de 20MB',
        details: { fileSize: file.size, maxSize: MAX_FILE_SIZE_BYTES },
      });
    }

    return { valid: errors.length === 0, errors };
  }

  async checkFileLimit(operationId: string): Promise<ValidationResult> {
    const errors: ValidationError[] = [];

    const result = await this.pool.query(
      'SELECT COUNT(*) as count FROM documents WHERE operation_id = $1',
      [operationId]
    );

    const currentCount = parseInt(result.rows[0].count, 10);

    if (currentCount >= MAX_FILES_PER_OPERATION) {
      errors.push({
        code: 'MAX_FILES_EXCEEDED',
        message: 'Limite de 10 arquivos por operação atingido',
        details: { currentCount, maxFiles: MAX_FILES_PER_OPERATION },
      });
    }

    return { valid: errors.length === 0, errors };
  }

  async uploadDocument(file: FileInput, operationId: string): Promise<UploadResult> {
    const documentId = uuidv4();
    const storageKey = `operations/${operationId}/documents/${documentId}/${file.originalname}`;
    const now = new Date();

    await this.pool.query(
      `INSERT INTO documents (id, operation_id, file_name, mime_type, file_size_bytes, storage_key, status, digitalized_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        documentId,
        operationId,
        file.originalname,
        file.mimetype,
        file.size,
        storageKey,
        'UPLOADED',
        now,
        now,
        now,
      ]
    );

    return {
      documentId,
      fileName: file.originalname,
      fileSize: file.size,
      mimeType: file.mimetype,
      storageKey,
      previewUrl: `/api/documents/${documentId}/preview`,
      uploadedAt: now,
    };
  }
}
