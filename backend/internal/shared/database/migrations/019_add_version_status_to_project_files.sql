ALTER TABLE project_files
    ADD COLUMN IF NOT EXISTS version_status VARCHAR(40) NOT NULL DEFAULT 'draft';
-- Значения: 'draft' (Первичный/Черновик), 'revised' (Отредактированный), 'approved' (Утверждённый), 'outdated' (Старый/Архив)
