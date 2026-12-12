CREATE TABLE IF NOT EXISTS item_progress_logs (
	id UUID PRIMARY KEY,
	item_id UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
	work_date DATE NOT NULL DEFAULT CURRENT_DATE,
	quantity DOUBLE PRECISION NOT NULL,
	note TEXT NOT NULL DEFAULT '',
	created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_item_progress_logs_item_id ON item_progress_logs(item_id);
CREATE INDEX IF NOT EXISTS idx_item_progress_logs_work_date ON item_progress_logs(work_date);
