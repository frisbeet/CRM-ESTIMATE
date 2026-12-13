CREATE TABLE IF NOT EXISTS acts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    act_number VARCHAR(50) NOT NULL,
    act_date DATE NOT NULL DEFAULT CURRENT_DATE,
    period_from DATE NOT NULL,
    period_to DATE NOT NULL,
    target_type VARCHAR(20) NOT NULL, -- 'client' или 'contractor'
    contractor_id UUID NULL REFERENCES contractors(id) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'draft', -- 'draft' или 'signed'
    vat_rate NUMERIC(5, 2) NOT NULL DEFAULT 0,
    total_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    vat_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    total_with_vat NUMERIC(15, 2) NOT NULL DEFAULT 0,
    note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS act_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    act_id UUID NOT NULL REFERENCES acts(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    estimate_number VARCHAR(30) NOT NULL DEFAULT '',
    item_type VARCHAR(50) NOT NULL DEFAULT '',
    description TEXT NOT NULL,
    unit VARCHAR(50) NOT NULL,
    quantity NUMERIC(15, 4) NOT NULL,
    unit_price NUMERIC(15, 2) NOT NULL,
    total_cost NUMERIC(15, 2) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_acts_project ON acts (project_id, target_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_act_items_act ON act_items (act_id);
CREATE INDEX IF NOT EXISTS idx_act_items_item ON act_items (item_id);
