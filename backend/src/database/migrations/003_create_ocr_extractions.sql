-- Migration 003: Create ocr_extractions table
-- Stores OCR extraction results with extracted fields and confidence scores

CREATE TABLE ocr_extractions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id UUID NOT NULL,
    extracted_fields JSONB NOT NULL DEFAULT '{}',
    overall_confidence FLOAT NOT NULL DEFAULT 0,
    processing_time_ms INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'PROCESSING',
    processed_at TIMESTAMP WITH TIME ZONE,
    confirmed_at TIMESTAMP WITH TIME ZONE,
    confirmed_by VARCHAR(100),
    CONSTRAINT fk_ocr_extractions_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
    CONSTRAINT chk_ocr_extractions_status CHECK (status IN ('PROCESSING', 'COMPLETED', 'FAILED', 'CONFIRMED')),
    CONSTRAINT chk_ocr_extractions_confidence CHECK (overall_confidence >= 0 AND overall_confidence <= 1)
);

-- Index on document_id for looking up extraction by document
CREATE INDEX idx_ocr_extractions_document_id ON ocr_extractions(document_id);

-- Index on status for filtering by extraction status
CREATE INDEX idx_ocr_extractions_status ON ocr_extractions(status);
