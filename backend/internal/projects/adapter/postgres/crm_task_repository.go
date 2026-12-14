package postgres

import (
	"context"
	"encoding/json"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

func (r *PostgresProjectRepository) CreateLeadProject(ctx context.Context, p *domain.Project) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO projects (
			id, name, source_file_name, import_status, status, stage,
			lead_source, client_name, client_phone, object_address,
			manager_name, designer_name, architect_name, estimator_name, foreman_name, supply_manager_name,
			manager_commission_percent, manager_commission_amount,
			referral_partner_name, referral_commission_percent, referral_commission_amount,
			stage_note, created_at, updated_at
		) VALUES (
			$1, $2, '', 'completed', 'draft', COALESCE(NULLIF($3, ''), 'lead'),
			$4, $5, $6, $7,
			$8, $9, $10, $11, $12, $13,
			$14, $15, $16, $17, $18,
			$19, $20, $21
		)
	`,
		p.ID, p.Name, p.Stage,
		p.LeadSource, p.ClientName, p.ClientPhone, p.ObjectAddress,
		p.ManagerName, p.DesignerName, p.ArchitectName, p.EstimatorName, p.ForemanName, p.SupplyManagerName,
		p.ManagerCommissionPercent, p.ManagerCommissionAmount,
		p.ReferralPartnerName, p.ReferralCommissionPercent, p.ReferralCommissionAmount,
		p.StageNote, p.CreatedAt, p.UpdatedAt,
	)
	return err
}

func (r *PostgresProjectRepository) UpdateProjectCRM(ctx context.Context, p *domain.Project) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE projects
		SET name = $1,
		    lead_source = $2,
		    client_name = $3,
		    client_phone = $4,
		    object_address = $5,
		    manager_name = $6,
		    designer_name = $7,
		    architect_name = $8,
		    estimator_name = $9,
		    foreman_name = $10,
		    supply_manager_name = $11,
		    manager_commission_percent = $12,
		    manager_commission_amount = $13,
		    referral_partner_name = $14,
		    referral_commission_percent = $15,
		    referral_commission_amount = $16,
		    stage_note = $17,
		    updated_at = now()
		WHERE id = $18
	`,
		p.Name, p.LeadSource, p.ClientName, p.ClientPhone, p.ObjectAddress,
		p.ManagerName, p.DesignerName, p.ArchitectName, p.EstimatorName, p.ForemanName, p.SupplyManagerName,
		p.ManagerCommissionPercent, p.ManagerCommissionAmount,
		p.ReferralPartnerName, p.ReferralCommissionPercent, p.ReferralCommissionAmount,
		p.StageNote, p.ID,
	)
	return err
}

func (r *PostgresProjectRepository) TransitionProjectStage(
	ctx context.Context,
	projectID uuid.UUID,
	toStage, reason, authorName string,
	warrantyStart *string,
	warrantyMonths int,
) (*domain.Project, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var fromStage string
	if err := tx.QueryRow(ctx, `SELECT COALESCE(stage, 'lead') FROM projects WHERE id = $1`, projectID).Scan(&fromStage); err != nil {
		return nil, err
	}

	// Синхронизируем статус сметы: при входе в стройку -> in_progress, при возврате на расчёт/проект -> draft
	nextStatus := ""
	if toStage == "construction" || toStage == "handover" || toStage == "warranty" {
		nextStatus = "in_progress"
	} else if toStage == "estimation" || toStage == "optimization" || toStage == "design" || toStage == "architecture" {
		nextStatus = "draft"
	}

	if toStage == "warranty" {
		if warrantyMonths <= 0 {
			warrantyMonths = 12
		}
		startStr := time.Now().Format("2006-01-02")
		if warrantyStart != nil && strings.TrimSpace(*warrantyStart) != "" {
			startStr = strings.TrimSpace(*warrantyStart)
		}
		parsedStart, err := time.Parse("2006-01-02", startStr)
		if err != nil {
			parsedStart = time.Now()
		}
		endStr := parsedStart.AddDate(0, warrantyMonths, 0).Format("2006-01-02")

		_, err = tx.Exec(ctx, `
			UPDATE projects
			SET stage = $1,
			    status = COALESCE(NULLIF($2, ''), status),
			    warranty_start_date = $3::date,
			    warranty_months = $4,
			    warranty_end_date = $5::date,
			    stage_note = CASE WHEN $6 <> '' THEN $6 ELSE stage_note END,
			    updated_at = now()
			WHERE id = $7
		`, toStage, nextStatus, startStr, warrantyMonths, endStr, reason, projectID)
		if err != nil {
			return nil, err
		}
	} else {
		_, err = tx.Exec(ctx, `
			UPDATE projects
			SET stage = $1,
			    status = COALESCE(NULLIF($2, ''), status),
			    stage_note = CASE WHEN $3 <> '' THEN $3 ELSE stage_note END,
			    updated_at = now()
			WHERE id = $4
		`, toStage, nextStatus, reason, projectID)
		if err != nil {
			return nil, err
		}
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO project_stage_logs (id, project_id, from_stage, to_stage, reason, author_name, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, now())
	`, uuid.New(), projectID, fromStage, toStage, reason, authorName)
	if err != nil {
		return nil, err
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return r.GetProjectByID(ctx, projectID)
}

func (r *PostgresProjectRepository) ListProjectStageLogs(ctx context.Context, projectID uuid.UUID) ([]*domain.ProjectStageLog, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, project_id, from_stage, to_stage, reason, author_name, created_at
		FROM project_stage_logs
		WHERE project_id = $1
		ORDER BY created_at DESC
	`, projectID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var logs []*domain.ProjectStageLog
	for rows.Next() {
		var l domain.ProjectStageLog
		if err := rows.Scan(&l.ID, &l.ProjectID, &l.FromStage, &l.ToStage, &l.Reason, &l.AuthorName, &l.CreatedAt); err != nil {
			return nil, err
		}
		logs = append(logs, &l)
	}
	return logs, nil
}

func (r *PostgresProjectRepository) ListProjectTasks(ctx context.Context, projectID uuid.UUID) ([]*domain.ProjectTask, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, project_id, section_id, item_id, contractor_id,
		       assignee_role, assignee_name, title, description,
		       status, priority, to_char(due_date, 'YYYY-MM-DD'), checklist, position, created_at
		FROM project_tasks
		WHERE project_id = $1
		ORDER BY position ASC, created_at DESC
	`, projectID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var tasks []*domain.ProjectTask
	for rows.Next() {
		var t domain.ProjectTask
		var rawChecklist []byte
		if err := rows.Scan(
			&t.ID, &t.ProjectID, &t.SectionID, &t.ItemID, &t.ContractorID,
			&t.AssigneeRole, &t.AssigneeName, &t.Title, &t.Description,
			&t.Status, &t.Priority, &t.DueDate, &rawChecklist, &t.Position, &t.CreatedAt,
		); err != nil {
			return nil, err
		}
		_ = json.Unmarshal(rawChecklist, &t.Checklist)
		if t.Checklist == nil {
			t.Checklist = []domain.TaskChecklistItem{}
		}
		tasks = append(tasks, &t)
	}
	return tasks, nil
}

func (r *PostgresProjectRepository) CreateProjectTask(ctx context.Context, t *domain.ProjectTask) error {
	if t.Checklist == nil {
		t.Checklist = []domain.TaskChecklistItem{}
	}
	clBytes, _ := json.Marshal(t.Checklist)
	_, err := r.pool.Exec(ctx, `
		INSERT INTO project_tasks (
			id, project_id, section_id, item_id, contractor_id,
			assignee_role, assignee_name, title, description,
			status, priority, due_date, checklist, position, created_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::date, $13, $14, $15)
	`,
		t.ID, t.ProjectID, t.SectionID, t.ItemID, t.ContractorID,
		t.AssigneeRole, t.AssigneeName, t.Title, t.Description,
		t.Status, t.Priority, t.DueDate, clBytes, t.Position, t.CreatedAt,
	)
	return err
}

func (r *PostgresProjectRepository) UpdateProjectTask(ctx context.Context, t *domain.ProjectTask) error {
	if t.Checklist == nil {
		t.Checklist = []domain.TaskChecklistItem{}
	}
	clBytes, _ := json.Marshal(t.Checklist)
	_, err := r.pool.Exec(ctx, `
		UPDATE project_tasks
		SET section_id = $1,
		    item_id = $2,
		    contractor_id = $3,
		    assignee_role = $4,
		    assignee_name = $5,
		    title = $6,
		    description = $7,
		    status = $8,
		    priority = $9,
		    due_date = $10::date,
		    checklist = $11,
		    position = $12
		WHERE id = $13
	`,
		t.SectionID, t.ItemID, t.ContractorID,
		t.AssigneeRole, t.AssigneeName, t.Title, t.Description,
		t.Status, t.Priority, t.DueDate, clBytes, t.Position, t.ID,
	)
	return err
}

func (r *PostgresProjectRepository) DeleteProjectTask(ctx context.Context, taskID uuid.UUID) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM project_tasks WHERE id = $1`, taskID)
	return err
}

func (r *PostgresProjectRepository) GenerateTasksFromSchedule(ctx context.Context, projectID uuid.UUID) (int, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT i.id, i.section_id, i.contractor_id, i.description, to_char(i.end_date, 'YYYY-MM-DD')
		FROM items i
		JOIN sections s ON i.section_id = s.id
		WHERE s.project_id = $1
		  AND i.parent_id IS NULL
		  AND NOT EXISTS (
		      SELECT 1 FROM project_tasks pt WHERE pt.project_id = $1 AND pt.item_id = i.id
		  )
		ORDER BY s.position ASC, i.position ASC
	`, projectID)
	if err != nil {
		return 0, err
	}
	defer rows.Close()

	var toCreate []*domain.ProjectTask
	for rows.Next() {
		var itemID, secID uuid.UUID
		var cid *uuid.UUID
		var desc string
		var endDate *string
		if err := rows.Scan(&itemID, &secID, &cid, &desc, &endDate); err != nil {
			return 0, err
		}
		toCreate = append(toCreate, &domain.ProjectTask{
			ID:           uuid.New(),
			ProjectID:    projectID,
			SectionID:    &secID,
			ItemID:       &itemID,
			ContractorID: cid,
			AssigneeRole: "Прораб",
			Title:        desc,
			Status:       "todo",
			Priority:     "normal",
			DueDate:      endDate,
			Checklist:    []domain.TaskChecklistItem{},
			CreatedAt:    time.Now().UTC(),
		})
	}
	rows.Close()

	for idx, t := range toCreate {
		t.Position = idx
		if err := r.CreateProjectTask(ctx, t); err != nil {
			return 0, err
		}
	}
	return len(toCreate), nil
}
