package postgres

import (
	"context"
	"strings"

	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

func (r *PostgresProjectRepository) EnsureDefaultAdmin(ctx context.Context, passwordHash string) error {
	var count int
	if err := r.pool.QueryRow(ctx, `SELECT COUNT(*) FROM users`).Scan(&count); err != nil {
		return err
	}
	if count > 0 {
		return nil
	}
	_, err := r.pool.Exec(ctx, `
		INSERT INTO users (id, full_name, login, phone, role, password_hash, is_active)
		VALUES ($1, 'Руководитель компании', 'admin', '', 'admin', $2, TRUE)
	`, uuid.New(), passwordHash)
	return err
}

func (r *PostgresProjectRepository) GetUserByLogin(ctx context.Context, login string) (*domain.User, error) {
	var u domain.User
	err := r.pool.QueryRow(ctx, `
		SELECT id, full_name, login, phone, role, password_hash, is_active, created_at
		FROM users
		WHERE LOWER(login) = LOWER($1)
	`, strings.TrimSpace(login)).Scan(
		&u.ID, &u.FullName, &u.Login, &u.Phone, &u.Role, &u.PasswordHash, &u.IsActive, &u.CreatedAt,
	)
	if err != nil {
		return nil, err
	}
	return &u, nil
}

func (r *PostgresProjectRepository) GetUserByID(ctx context.Context, id uuid.UUID) (*domain.User, error) {
	var u domain.User
	err := r.pool.QueryRow(ctx, `
		SELECT id, full_name, login, phone, role, password_hash, is_active, created_at
		FROM users
		WHERE id = $1
	`, id).Scan(
		&u.ID, &u.FullName, &u.Login, &u.Phone, &u.Role, &u.PasswordHash, &u.IsActive, &u.CreatedAt,
	)
	if err != nil {
		return nil, err
	}
	return &u, nil
}

func (r *PostgresProjectRepository) ListUsers(ctx context.Context) ([]*domain.User, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, full_name, login, phone, role, password_hash, is_active, created_at
		FROM users
		ORDER BY is_active DESC, full_name ASC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []*domain.User
	for rows.Next() {
		var u domain.User
		if err := rows.Scan(
			&u.ID, &u.FullName, &u.Login, &u.Phone, &u.Role, &u.PasswordHash, &u.IsActive, &u.CreatedAt,
		); err != nil {
			return nil, err
		}
		list = append(list, &u)
	}
	return list, nil
}

func (r *PostgresProjectRepository) CreateUser(ctx context.Context, u *domain.User) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO users (id, full_name, login, phone, role, password_hash, is_active, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`, u.ID, u.FullName, u.Login, u.Phone, u.Role, u.PasswordHash, u.IsActive, u.CreatedAt)
	return err
}

func (r *PostgresProjectRepository) UpdateUser(ctx context.Context, u *domain.User) error {
	if u.PasswordHash != "" {
		_, err := r.pool.Exec(ctx, `
			UPDATE users
			SET full_name = $1, login = $2, phone = $3, role = $4, is_active = $5, password_hash = $6
			WHERE id = $7
		`, u.FullName, u.Login, u.Phone, u.Role, u.IsActive, u.PasswordHash, u.ID)
		return err
	}
	_, err := r.pool.Exec(ctx, `
		UPDATE users
		SET full_name = $1, login = $2, phone = $3, role = $4, is_active = $5
		WHERE id = $6
	`, u.FullName, u.Login, u.Phone, u.Role, u.IsActive, u.ID)
	return err
}

// ListMyTasks возвращает все задачи сотрудника по всем объектам (по assignee_user_id или совпадению ФИО)
func (r *PostgresProjectRepository) ListMyTasks(
	ctx context.Context,
	userID uuid.UUID,
	fullName string,
) ([]*domain.MyTaskItem, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT
			t.id, t.project_id, t.item_id, t.title, t.description, t.status, t.priority,
			t.assignee_role, t.assignee_name, t.contractor_id, t.due_date::text, t.checklist, t.created_at,
			p.name AS project_name, COALESCE(p.stage, 'lead') AS project_stage
		FROM project_tasks t
		JOIN projects p ON t.project_id = p.id
		WHERE t.assignee_user_id = $1
		   OR (t.assignee_user_id IS NULL AND LOWER(TRIM(t.assignee_name)) = LOWER(TRIM($2)) AND TRIM($2) <> '')
		ORDER BY
			CASE WHEN t.status = 'done' THEN 1 ELSE 0 END ASC,
			t.due_date ASC NULLS LAST,
			t.created_at DESC
	`, userID, fullName)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []*domain.MyTaskItem
	for rows.Next() {
		var m domain.MyTaskItem
		if err := rows.Scan(
			&m.ID, &m.ProjectID, &m.ItemID, &m.Title, &m.Description, &m.Status, &m.Priority,
			&m.AssigneeRole, &m.AssigneeName, &m.ContractorID, &m.DueDate, &m.Checklist, &m.CreatedAt,
			&m.ProjectName, &m.ProjectStage,
		); err != nil {
			return nil, err
		}
		list = append(list, &m)
	}
	return list, nil
}
