-- Migration 006: Create pdf_documents table
-- Stores the relationship between consolidated PDFs and their included documents with ordering

CREATE TABLE pdf_documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    consolidated_pdf_id UUID NOT NULL,
    document_id UUID NOT NULL,
    page_order INTEGER NOT NULL,
    document_type VARCHAR(50) NOT NULL,
    CONSTRAINT fk_pdf_documents_consolidated_pdf FOREIGN KEY (consolidated_pdf_id) REFERENCES consolidated_pdfs(id) ON DELETE CASCADE,
    CONSTRAINT fk_pdf_documents_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
    CONSTRAINT chk_pdf_documents_document_type CHECK (document_type IN ('RELATORIO_SAT', 'BOLETIM_CONFORMIDADE', 'NFE', 'CERTIFICADO_QUALIDADE_BIODIESEL')),
    CONSTRAINT chk_pdf_documents_page_order CHECK (page_order >= 0)
);

-- Index on consolidated_pdf_id for querying documents in a PDF
CREATE INDEX idx_pdf_documents_consolidated_pdf_id ON pdf_documents(consolidated_pdf_id);

-- Index on document_id for reverse lookups
CREATE INDEX idx_pdf_documents_document_id ON pdf_documents(document_id);

-- Unique constraint: a document can only appear once in a consolidated PDF
CREATE UNIQUE INDEX idx_pdf_documents_pdf_document ON pdf_documents(consolidated_pdf_id, document_id);
