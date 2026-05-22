-- Migration 002: Create documents table
-- Stores metadata for digitized documents associated with operations

CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    operation_id UUID NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(50) NOT NULL,
    file_size_bytes INTEGER NOT NULL,
    storage_key VARCHAR(500) NOT NULL,
    document_type VARCHAR(50),
    product_name VARCHAR(100),
    status VARCHAR(20) NOT NULL DEFAULT 'UPLOADED',
    digitalized_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_documents_operation FOREIGN KEY (operation_id) REFERENCES operations(id) ON DELETE CASCADE,
    CONSTRAINT chk_documents_mime_type CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png')),
    CONSTRAINT chk_documents_document_type CHECK (document_type IN ('RELATORIO_SAT', 'BOLETIM_CONFORMIDADE', 'NFE', 'CERTIFICADO_QUALIDADE_BIODIESEL')),
    CONSTRAINT chk_documents_status CHECK (status IN ('UPLOADED', 'PROCESSING', 'EXTRACTED', 'CONFIRMED'))
);

-- Index on operation_id for querying documents by operation
CREATE INDEX idx_documents_operation_id ON documents(operation_id);

-- Index on document_type for filtering by type
CREATE INDEX idx_documents_document_type ON documents(document_type);

-- Index on product_name for grouping by product
CREATE INDEX idx_documents_product_name ON documents(product_name);

-- Index on status for filtering by processing status
CREATE INDEX idx_documents_status ON documents(status);

-- Index on digitalized_at for ordering history (most recent first)
CREATE INDEX idx_documents_digitalized_at ON documents(digitalized_at DESC);
