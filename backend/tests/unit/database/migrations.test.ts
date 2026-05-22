import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const migrationsDir = join(__dirname, '../../../src/database/migrations');

function getMigrationFiles(): string[] {
  return readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();
}

function readMigration(fileName: string): string {
  return readFileSync(join(migrationsDir, fileName), 'utf-8');
}

describe('Database Migrations', () => {
  it('should have 6 migration files with sequential numbering', () => {
    const files = getMigrationFiles();
    expect(files).toHaveLength(6);
    expect(files[0]).toMatch(/^001_/);
    expect(files[1]).toMatch(/^002_/);
    expect(files[2]).toMatch(/^003_/);
    expect(files[3]).toMatch(/^004_/);
    expect(files[4]).toMatch(/^005_/);
    expect(files[5]).toMatch(/^006_/);
  });

  describe('001_create_operations', () => {
    it('should create operations table with correct columns', () => {
      const sql = readMigration('001_create_operations.sql');
      expect(sql).toContain('CREATE TABLE operations');
      expect(sql).toContain('id UUID PRIMARY KEY');
      expect(sql).toContain('code VARCHAR(50)');
      expect(sql).toContain('status VARCHAR(20)');
      expect(sql).toContain('created_at TIMESTAMP WITH TIME ZONE');
      expect(sql).toContain('updated_at TIMESTAMP WITH TIME ZONE');
    });

    it('should have status check constraint', () => {
      const sql = readMigration('001_create_operations.sql');
      expect(sql).toContain("status IN ('ACTIVE', 'COMPLETED', 'ARCHIVED')");
    });

    it('should create indexes on status and code', () => {
      const sql = readMigration('001_create_operations.sql');
      expect(sql).toContain('idx_operations_status');
      expect(sql).toContain('idx_operations_code');
    });
  });

  describe('002_create_documents', () => {
    it('should create documents table with correct columns', () => {
      const sql = readMigration('002_create_documents.sql');
      expect(sql).toContain('CREATE TABLE documents');
      expect(sql).toContain('id UUID PRIMARY KEY');
      expect(sql).toContain('operation_id UUID NOT NULL');
      expect(sql).toContain('file_name VARCHAR(255)');
      expect(sql).toContain('mime_type VARCHAR(50)');
      expect(sql).toContain('file_size_bytes INTEGER');
      expect(sql).toContain('storage_key VARCHAR(500)');
      expect(sql).toContain('document_type VARCHAR(50)');
      expect(sql).toContain('product_name VARCHAR(100)');
      expect(sql).toContain('status VARCHAR(20)');
      expect(sql).toContain('digitalized_at TIMESTAMP WITH TIME ZONE');
      expect(sql).toContain('created_at TIMESTAMP WITH TIME ZONE');
      expect(sql).toContain('updated_at TIMESTAMP WITH TIME ZONE');
    });

    it('should have foreign key to operations', () => {
      const sql = readMigration('002_create_documents.sql');
      expect(sql).toContain('REFERENCES operations(id)');
    });

    it('should have indexes on frequently queried columns', () => {
      const sql = readMigration('002_create_documents.sql');
      expect(sql).toContain('idx_documents_operation_id');
      expect(sql).toContain('idx_documents_document_type');
      expect(sql).toContain('idx_documents_product_name');
      expect(sql).toContain('idx_documents_status');
    });

    it('should have check constraints for mime_type, document_type, and status', () => {
      const sql = readMigration('002_create_documents.sql');
      expect(sql).toContain("mime_type IN ('application/pdf', 'image/jpeg', 'image/png')");
      expect(sql).toContain("'RELATORIO_SAT', 'BOLETIM_CONFORMIDADE', 'NFE', 'CERTIFICADO_QUALIDADE_BIODIESEL'");
      expect(sql).toContain("status IN ('UPLOADED', 'PROCESSING', 'EXTRACTED', 'CONFIRMED')");
    });
  });

  describe('003_create_ocr_extractions', () => {
    it('should create ocr_extractions table with correct columns', () => {
      const sql = readMigration('003_create_ocr_extractions.sql');
      expect(sql).toContain('CREATE TABLE ocr_extractions');
      expect(sql).toContain('id UUID PRIMARY KEY');
      expect(sql).toContain('document_id UUID NOT NULL');
      expect(sql).toContain('extracted_fields JSONB');
      expect(sql).toContain('overall_confidence FLOAT');
      expect(sql).toContain('processing_time_ms INTEGER');
      expect(sql).toContain('status VARCHAR(20)');
      expect(sql).toContain('processed_at TIMESTAMP WITH TIME ZONE');
      expect(sql).toContain('confirmed_at TIMESTAMP WITH TIME ZONE');
      expect(sql).toContain('confirmed_by VARCHAR(100)');
    });

    it('should have foreign key to documents', () => {
      const sql = readMigration('003_create_ocr_extractions.sql');
      expect(sql).toContain('REFERENCES documents(id)');
    });

    it('should have confidence range constraint', () => {
      const sql = readMigration('003_create_ocr_extractions.sql');
      expect(sql).toContain('overall_confidence >= 0 AND overall_confidence <= 1');
    });
  });

  describe('004_create_product_groups', () => {
    it('should create product_groups table with correct columns', () => {
      const sql = readMigration('004_create_product_groups.sql');
      expect(sql).toContain('CREATE TABLE product_groups');
      expect(sql).toContain('id UUID PRIMARY KEY');
      expect(sql).toContain('operation_id UUID NOT NULL');
      expect(sql).toContain('product_name VARCHAR(100)');
      expect(sql).toContain('completion_status VARCHAR(20)');
      expect(sql).toContain('digitized_count INTEGER');
      expect(sql).toContain('total_required INTEGER');
      expect(sql).toContain('created_at TIMESTAMP WITH TIME ZONE');
      expect(sql).toContain('updated_at TIMESTAMP WITH TIME ZONE');
    });

    it('should have foreign key to operations', () => {
      const sql = readMigration('004_create_product_groups.sql');
      expect(sql).toContain('REFERENCES operations(id)');
    });

    it('should have completion_status check constraint', () => {
      const sql = readMigration('004_create_product_groups.sql');
      expect(sql).toContain("completion_status IN ('COMPLETO', 'PARCIAL', 'PENDENTE')");
    });

    it('should have unique constraint on operation_id + product_name', () => {
      const sql = readMigration('004_create_product_groups.sql');
      expect(sql).toContain('idx_product_groups_operation_product');
    });
  });

  describe('005_create_consolidated_pdfs', () => {
    it('should create consolidated_pdfs table with correct columns', () => {
      const sql = readMigration('005_create_consolidated_pdfs.sql');
      expect(sql).toContain('CREATE TABLE consolidated_pdfs');
      expect(sql).toContain('id UUID PRIMARY KEY');
      expect(sql).toContain('product_group_id UUID NOT NULL');
      expect(sql).toContain('storage_key VARCHAR(500)');
      expect(sql).toContain('page_count INTEGER');
      expect(sql).toContain('file_size_bytes INTEGER');
      expect(sql).toContain('generated_at TIMESTAMP WITH TIME ZONE');
      expect(sql).toContain('expires_at TIMESTAMP WITH TIME ZONE');
      expect(sql).toContain('status VARCHAR(20)');
    });

    it('should have foreign key to product_groups', () => {
      const sql = readMigration('005_create_consolidated_pdfs.sql');
      expect(sql).toContain('REFERENCES product_groups(id)');
    });

    it('should have status check constraint', () => {
      const sql = readMigration('005_create_consolidated_pdfs.sql');
      expect(sql).toContain("status IN ('GENERATING', 'COMPLETED', 'FAILED', 'EXPIRED')");
    });
  });

  describe('006_create_pdf_documents', () => {
    it('should create pdf_documents table with correct columns', () => {
      const sql = readMigration('006_create_pdf_documents.sql');
      expect(sql).toContain('CREATE TABLE pdf_documents');
      expect(sql).toContain('id UUID PRIMARY KEY');
      expect(sql).toContain('consolidated_pdf_id UUID NOT NULL');
      expect(sql).toContain('document_id UUID NOT NULL');
      expect(sql).toContain('page_order INTEGER');
      expect(sql).toContain('document_type VARCHAR(50)');
    });

    it('should have foreign keys to consolidated_pdfs and documents', () => {
      const sql = readMigration('006_create_pdf_documents.sql');
      expect(sql).toContain('REFERENCES consolidated_pdfs(id)');
      expect(sql).toContain('REFERENCES documents(id)');
    });

    it('should have unique constraint preventing duplicate documents in a PDF', () => {
      const sql = readMigration('006_create_pdf_documents.sql');
      expect(sql).toContain('idx_pdf_documents_pdf_document');
    });
  });
});
