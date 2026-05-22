-- Migration 004: Create product_groups table
-- Stores product groupings for documents within an operation

CREATE TABLE product_groups (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    operation_id UUID NOT NULL,
    product_name VARCHAR(100) NOT NULL,
    completion_status VARCHAR(20) NOT NULL DEFAULT 'PENDENTE',
    digitized_count INTEGER NOT NULL DEFAULT 0,
    total_required INTEGER NOT NULL DEFAULT 4,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_product_groups_operation FOREIGN KEY (operation_id) REFERENCES operations(id) ON DELETE CASCADE,
    CONSTRAINT chk_product_groups_completion_status CHECK (completion_status IN ('COMPLETO', 'PARCIAL', 'PENDENTE')),
    CONSTRAINT chk_product_groups_digitized_count CHECK (digitized_count >= 0 AND digitized_count <= total_required)
);

-- Index on operation_id for querying groups by operation
CREATE INDEX idx_product_groups_operation_id ON product_groups(operation_id);

-- Index on product_name for lookups and ordering
CREATE INDEX idx_product_groups_product_name ON product_groups(product_name);

-- Unique constraint: one product group per product per operation
CREATE UNIQUE INDEX idx_product_groups_operation_product ON product_groups(operation_id, product_name);
