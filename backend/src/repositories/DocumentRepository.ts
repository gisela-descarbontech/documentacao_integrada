import { Pool } from 'pg';
import type { DocumentType } from '../../../shared/src/types/document';
import type { DocumentRecord, DocumentRepository } from '../services/DocumentClassificationService';

export class PostgresDocumentRepository implements DocumentRepository {
  constructor(private readonly pool: Pool) {}

  async findById(id: string): Promise<DocumentRecord | null> {
    const result = await this.pool.query(
      'SELECT id, document_type, status FROM documents WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return result.rows[0] as DocumentRecord;
  }

  async updateDocumentType(id: string, documentType: DocumentType): Promise<DocumentRecord> {
    const result = await this.pool.query(
      'UPDATE documents SET document_type = $1, updated_at = NOW() WHERE id = $2 RETURNING id, document_type, status',
      [documentType, id]
    );

    return result.rows[0] as DocumentRecord;
  }

  async confirmClassification(id: string): Promise<DocumentRecord> {
    const result = await this.pool.query(
      "UPDATE documents SET status = 'CONFIRMED', updated_at = NOW() WHERE id = $1 RETURNING id, document_type, status",
      [id]
    );

    return result.rows[0] as DocumentRecord;
  }
}
