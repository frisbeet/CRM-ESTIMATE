-- 1. Расширяем таблицу projects полями CRM-воронки, ролей, комиссий и гарантии
ALTER TABLE projects
ADD COLUMN IF NOT EXISTS stage VARCHAR(40) NOT NULL DEFAULT 'lead',
ADD COLUMN IF NOT EXISTS lead_source VARCHAR(100) NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS client_name VARCHAR(200) NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS client_phone VARCHAR(100) NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS object_address TEXT NOT NULL DEFAULT '',

-- Участники цепочки
ADD COLUMN IF NOT EXISTS manager_name VARCHAR(150) NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS designer_name VARCHAR(150) NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS architect_name VARCHAR(150) NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS estimator_name VARCHAR(150) NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS foreman_name VARCHAR(150) NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS supply_manager_name VARCHAR(150) NOT NULL DEFAULT '',

-- Комиссии и агентские расходы по объекту
ADD COLUMN IF NOT EXISTS manager_commission_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS manager_commission_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS referral_partner_name VARCHAR(200) NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS referral_commission_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS referral_commission_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,

-- Гарантийный период после сдачи объекта
ADD COLUMN IF NOT EXISTS warranty_start_date DATE NULL,
ADD COLUMN IF NOT EXISTS warranty_months INTEGER NOT NULL DEFAULT 12,
ADD COLUMN IF NOT EXISTS warranty_end_date DATE NULL,
ADD COLUMN IF NOT EXISTS stage_note TEXT NOT NULL DEFAULT '';

-- Если в базе уже были проекты в работе — переводим их на этап 'construction', остальные на 'estimation'
UPDATE projects
SET stage = CASE WHEN status = 'in_progress' THEN 'construction' ELSE 'estimation' END
WHERE stage = 'lead' AND import_status = 'completed';

-- 2. История переходов и возвратов на доработку / перепроектирование
CREATE TABLE IF NOT EXISTS project_stage_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    from_stage VARCHAR(40) NOT NULL DEFAULT '',
    to_stage VARCHAR(40) NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    author_name VARCHAR(150) NOT NULL DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 3. Внутренняя канбан-доска задач объекта (для прораба, снабженца, дизайнера, проектировщика)
CREATE TABLE IF NOT EXISTS project_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    section_id UUID NULL REFERENCES sections(id) ON DELETE SET NULL,
    item_id UUID NULL REFERENCES items(id) ON DELETE SET NULL,
    contractor_id UUID NULL REFERENCES contractors(id) ON DELETE SET NULL,
    assignee_role VARCHAR(50) NOT NULL DEFAULT '',
    assignee_name VARCHAR(150) NOT NULL DEFAULT '',
    title VARCHAR(300) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status VARCHAR(30) NOT NULL DEFAULT 'todo', -- 'todo', 'in_progress', 'review', 'done'
    priority VARCHAR(20) NOT NULL DEFAULT 'normal', -- 'normal', 'high', 'urgent'
    due_date DATE NULL,
    checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stage_logs_project ON project_stage_logs (project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_project_tasks_project ON project_tasks (project_id, status, position);
