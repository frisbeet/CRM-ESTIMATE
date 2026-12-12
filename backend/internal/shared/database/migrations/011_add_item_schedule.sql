ALTER TABLE items
ADD COLUMN IF NOT EXISTS start_date DATE NULL,
ADD COLUMN IF NOT EXISTS end_date DATE NULL,
ADD COLUMN IF NOT EXISTS schedule_order INTEGER NULL;

CREATE INDEX IF NOT EXISTS idx_items_schedule ON items (section_id, schedule_order, start_date);