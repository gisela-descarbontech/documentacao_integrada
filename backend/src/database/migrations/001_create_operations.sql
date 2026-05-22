-- Migration 001: Create operations table
-- Stores operation records for product delivery logistics

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE operations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(50) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_operations_status CHECK (status IN ('ACTIVE', 'COMPLETED', 'ARCHIVED'))
);

-- Index on status for filtering active/completed operations
CREATE INDEX idx_operations_status ON operations(status);

-- Index on code for lookups by operation code
CREATE INDEX idx_operations_code ON operations(code);
