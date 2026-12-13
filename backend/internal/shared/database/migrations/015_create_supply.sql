CREATE TABLE IF NOT EXISTS supply_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    supplier_name VARCHAR(200) NOT NULL DEFAULT '',
    needed_by_date DATE NULL,
    ordered_qty NUMERIC(15, 4) NOT NULL DEFAULT 0,
    fact_unit_price NUMERIC(15, 2) NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'ordered', -- 'planned', 'ordered', 'in_transit', 'delivered'
    note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS supply_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    request_id UUID NULL REFERENCES supply_requests(id) ON DELETE SET NULL,
    delivery_date DATE NOT NULL DEFAULT CURRENT_DATE,
    doc_number VARCHAR(100) NOT NULL DEFAULT '',
    supplier_name VARCHAR(200) NOT NULL DEFAULT '',
    quantity NUMERIC(15, 4) NOT NULL,
    unit_price NUMERIC(15, 2) NOT NULL,
    total_cost NUMERIC(15, 2) NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_supply_req_project ON supply_requests (project_id, item_id);
CREATE INDEX IF NOT EXISTS idx_supply_del_project ON supply_deliveries (project_id, item_id, delivery_date DESC);
