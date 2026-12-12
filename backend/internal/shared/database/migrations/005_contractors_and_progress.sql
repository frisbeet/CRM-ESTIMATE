CREATE TABLE IF NOT EXISTS contractors (
	id UUID PRIMARY KEY,
	name TEXT NOT NULL UNIQUE,
	phone TEXT NOT NULL DEFAULT '',
	specialty TEXT NOT NULL DEFAULT '',
	created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Добавляем привязку подрядчика и выполненный объём (для следующей страницы прогресса)
ALTER TABLE items ADD COLUMN IF NOT EXISTS contractor_id UUID NULL REFERENCES contractors(id) ON DELETE SET NULL;
ALTER TABLE items ADD COLUMN IF NOT EXISTS completed_quantity DOUBLE PRECISION NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_items_contractor_id ON items(contractor_id);
