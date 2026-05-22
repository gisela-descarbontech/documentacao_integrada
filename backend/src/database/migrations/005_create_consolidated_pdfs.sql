-- Migration 005: Create consolidated_pdfs table
-- Stores generated consolidated PDF files for product groups

CREATE TABLE consolidated_pdfs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_group_id UUID NOT NULL,
    storage_key VARCHAR(500) NOT NULL,
    page_count INTEGER NOT NULL DEFAULT 0,
    file_size_bytes INTEGER NOT NULL DEFAULT 0,
    generated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'GENERATING',
    CONSTRAINT fk_consolidated_pdfs_product_group FOREIGN KEY (product_group_id) REFERENCES product_groups(id) ON DELETE CASCADE,
    CONSTRAINT chk_consolidated_pdfs_status CHECK (status IN ('GENERATING', 'COMPLETED', 'FAILED', 'EXPIRED'))
);

-- Index on product_group_id for querying PDFs by group
CREATE INDEX idx_consolidated_pdfs_product_group_id ON consolidated_pdfs(product_group_id);

-- Index on status for filtering by generation status
CREATE INDEX idx_consolidated_pdfs_status ON consolidated_pdfs(status);

-- Index on expires_at for cleanup of expired PDFs
CREATE INDEX idx_consolidated_pdfs_expires_at ON consolidated_pdfs(expires_at);
