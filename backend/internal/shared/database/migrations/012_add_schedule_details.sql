ALTER TABLE items
ADD COLUMN IF NOT EXISTS duration_days INTEGER NULL,
ADD COLUMN IF NOT EXISTS workers_count INTEGER NOT NULL DEFAULT 1,
ADD COLUMN IF NOT EXISTS is_milestone BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS item_dependencies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    predecessor_id UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    successor_id UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    dependency_type VARCHAR(10) NOT NULL DEFAULT 'FS',
    lag_days INTEGER NOT NULL DEFAULT 0,
    UNIQUE (predecessor_id, successor_id)
);

CREATE INDEX IF NOT EXISTS idx_item_deps_project ON item_dependencies (project_id);
