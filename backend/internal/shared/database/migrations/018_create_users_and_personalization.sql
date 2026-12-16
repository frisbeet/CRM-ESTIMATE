CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(200) NOT NULL,
    login VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(60) NOT NULL DEFAULT '',
    role VARCHAR(40) NOT NULL DEFAULT 'manager', -- 'admin', 'manager', 'designer', 'architect', 'estimator', 'foreman', 'supply'
    password_hash TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Привязка ответственных в проекте к реальным пользователям (с сохранением текстовых полей для обратной совместимости)
ALTER TABLE projects
    ADD COLUMN IF NOT EXISTS manager_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS designer_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS architect_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS estimator_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS foreman_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS supply_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL;

-- Привязка задач к конкретному пользователю-исполнителю
ALTER TABLE project_tasks
    ADD COLUMN IF NOT EXISTS assignee_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_project_tasks_assignee_user ON project_tasks (assignee_user_id, status);
