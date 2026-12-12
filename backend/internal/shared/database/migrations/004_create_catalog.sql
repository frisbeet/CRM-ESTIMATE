CREATE TABLE IF NOT EXISTS catalog_items (
	id UUID PRIMARY KEY,
	type TEXT NOT NULL,
	description TEXT NOT NULL,
	unit TEXT NOT NULL DEFAULT 'шт.',
	cost_unit_price DOUBLE PRECISION NOT NULL DEFAULT 0,
	unit_price DOUBLE PRECISION NOT NULL DEFAULT 0,
	-- Храним вложенные ресурсы работы в JSONB, чтобы при добавлении в смету
	-- работа сразу создавалась со всеми своими материалами и людьми
	children JSONB NOT NULL DEFAULT '[]'::jsonb,
	created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_catalog_items_description ON catalog_items(description);
