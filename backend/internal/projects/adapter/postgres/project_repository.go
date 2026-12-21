package postgres

import (
	"context"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/myuser/app/internal/projects/domain"
	"github.com/myuser/app/internal/projects/port"
)

type PostgresProjectRepository struct {
	pool *pgxpool.Pool
}

func NewPostgresProjectRepository(pool *pgxpool.Pool) port.ProjectRepository {
	return &PostgresProjectRepository{pool: pool}
}

func (r *PostgresProjectRepository) CreateProject(
	ctx context.Context,
	project *domain.Project,
) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO projects (
			id,
			name,
			source_file_name,
			import_status,
			created_at,
			updated_at
		)
		VALUES ($1, $2, $3, $4, $5, $6)
	`,
		project.ID,
		project.Name,
		project.SourceFileName,
		project.ImportStatus,
		project.CreatedAt,
		project.UpdatedAt,
	)
	return err
}

func (r *PostgresProjectRepository) UpdateImportStatus(
	ctx context.Context,
	projectID uuid.UUID,
	status string,
) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE projects
		SET import_status = $1,
		    updated_at = now()
		WHERE id = $2
	`,
		status,
		projectID,
	)
	return err
}

func (r *PostgresProjectRepository) SaveSectionsAndItems(
	ctx context.Context,
	project *domain.Project,
) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	if project.WorkCoeff > 0 && project.MaterialCoeff > 0 {
		_, _ = tx.Exec(ctx, `
			UPDATE projects SET work_coeff = $1, material_coeff = $2 WHERE id = $3
		`, project.WorkCoeff, project.MaterialCoeff, project.ID)
	}

	sectionRows := make([][]interface{}, 0)
	for secIdx, s := range project.Sections {
		sectionRows = append(sectionRows, []interface{}{
			s.ID,
			project.ID,
			s.Name,
			secIdx,
		})
	}

	if len(sectionRows) > 0 {
		_, err = tx.CopyFrom(
			ctx,
			pgx.Identifier{"sections"},
			[]string{"id", "project_id", "name", "position"},
			pgx.CopyFromRows(sectionRows),
		)
		if err != nil {
			return err
		}
	}

	itemRows := make([][]interface{}, 0)
	for _, s := range project.Sections {
		for itemIdx, i := range s.Items {
			coeff := i.Coeff
			if coeff == 0 {
				coeff = 1.0
			}
			itemRows = append(itemRows, []interface{}{
				i.ID,
				s.ID,
				i.ParentID,
				i.Type,
				i.Description,
				i.Quantity,
				i.Unit,
				i.CostUnitPrice,
				i.CostTotal,
				i.UnitPrice,
				i.LaborCost,
				i.TotalCost,
				coeff,
				i.Note,
				i.IsPercentOfWorks,
				itemIdx,
			})
		}
	}

	if len(itemRows) > 0 {
		_, err = tx.CopyFrom(
			ctx,
			pgx.Identifier{"items"},
			[]string{
				"id",
				"section_id",
				"parent_id",
				"type",
				"description",
				"quantity",
				"unit",
				"cost_unit_price",
				"cost_total",
				"unit_price",
				"labor_cost",
				"total_cost",
				"coeff",
				"note",
				"is_percent_of_works",
				"position",
			},
			pgx.CopyFromRows(itemRows),
		)
		if err != nil {
			return err
		}
	}

	return tx.Commit(ctx)
}

const projectSelectColumns = `
	id, name, source_file_name, import_status, created_at, updated_at,
	COALESCE(vat_rate, 0), COALESCE(status, 'draft'),
	COALESCE(stage, 'lead'), COALESCE(lead_source, ''),
	COALESCE(client_name, ''), COALESCE(client_phone, ''), COALESCE(object_address, ''),
	COALESCE(manager_name, ''), COALESCE(designer_name, ''), COALESCE(architect_name, ''),
	COALESCE(estimator_name, ''), COALESCE(foreman_name, ''), COALESCE(supply_manager_name, ''),
	COALESCE(manager_commission_percent, 0), COALESCE(manager_commission_amount, 0),
	COALESCE(referral_partner_name, ''), COALESCE(referral_commission_percent, 0), COALESCE(referral_commission_amount, 0),
	to_char(warranty_start_date, 'YYYY-MM-DD'), COALESCE(warranty_months, 12),
	to_char(warranty_end_date, 'YYYY-MM-DD'), COALESCE(stage_note, ''),
	COALESCE(work_coeff, 1.7), COALESCE(material_coeff, 1.07)
`

func scanProjectRow(row pgx.Row, p *domain.Project) error {
	return row.Scan(
		&p.ID, &p.Name, &p.SourceFileName, &p.ImportStatus, &p.CreatedAt, &p.UpdatedAt,
		&p.VatRate, &p.Status,
		&p.Stage, &p.LeadSource, &p.ClientName, &p.ClientPhone, &p.ObjectAddress,
		&p.ManagerName, &p.DesignerName, &p.ArchitectName, &p.EstimatorName, &p.ForemanName, &p.SupplyManagerName,
		&p.ManagerCommissionPercent, &p.ManagerCommissionAmount,
		&p.ReferralPartnerName, &p.ReferralCommissionPercent, &p.ReferralCommissionAmount,
		&p.WarrantyStartDate, &p.WarrantyMonths, &p.WarrantyEndDate, &p.StageNote,
		&p.WorkCoeff, &p.MaterialCoeff,
	)
}


func (r *PostgresProjectRepository) ListProjects(ctx context.Context) ([]*domain.Project, error) {
	// Автоматически закрываем объекты на гарантии, если срок гарантии истёк
	_, _ = r.pool.Exec(ctx, `
		UPDATE projects
		SET stage = 'closed', updated_at = now()
		WHERE stage = 'warranty'
		  AND warranty_end_date IS NOT NULL
		  AND warranty_end_date < CURRENT_DATE
	`)

	rows, err := r.pool.Query(ctx, `SELECT `+projectSelectColumns+` FROM projects ORDER BY created_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var projects []*domain.Project
	for rows.Next() {
		var p domain.Project
		if err := scanProjectRow(rows, &p); err != nil {
			return nil, err
		}
		projects = append(projects, &p)
	}
	return projects, nil
}

func (r *PostgresProjectRepository) GetProjectByID(
	ctx context.Context,
	id uuid.UUID,
) (*domain.Project, error) {
	var p domain.Project

	row := r.pool.QueryRow(ctx, `SELECT `+projectSelectColumns+` FROM projects WHERE id = $1`, id)
	if err := scanProjectRow(row, &p); err != nil {
		return nil, err
	}

	secRows, err := r.pool.Query(ctx, `
		SELECT id, project_id, name
		FROM sections
		WHERE project_id = $1
		ORDER BY position ASC, id ASC
	`, id)
	if err != nil {
		return nil, err
	}
	defer secRows.Close()

	sectionMap := make(map[uuid.UUID]*domain.Section)
	p.Sections = []*domain.Section{}

	for secRows.Next() {
		var s domain.Section
		if err := secRows.Scan(&s.ID, &s.ProjectID, &s.Name); err != nil {
			return nil, err
		}
		s.Items = []*domain.Item{}
		p.Sections = append(p.Sections, &s)
		sectionMap[s.ID] = &s
	}

	itemRows, err := r.pool.Query(ctx, `
		SELECT i.id,
		       i.section_id,
		       i.parent_id,
		       i.type,
		       i.description,
		       i.quantity,
		       i.unit,
		       i.cost_unit_price,
		       i.cost_total,
		       i.unit_price,
		       i.labor_cost,
		       i.total_cost,
		       i.contractor_id,
		       i.completed_quantity,
		       i.is_closed,
		       to_char(i.closed_date, 'YYYY-MM-DD'),
		       to_char(i.start_date, 'YYYY-MM-DD'),
		       to_char(i.end_date, 'YYYY-MM-DD'),
		       i.duration_days,
		       i.workers_count,
		       i.schedule_order,
		       i.is_milestone,
		       COALESCE(i.coeff, 1.0),
		       COALESCE(i.note, ''),
		       COALESCE(i.is_percent_of_works, FALSE)
		FROM items i
		JOIN sections s ON i.section_id = s.id
		WHERE s.project_id = $1
		ORDER BY i.position ASC, i.id ASC
	`, id)

	if err != nil {
		return nil, err
	}
	defer itemRows.Close()

	for itemRows.Next() {
		var item domain.Item
		if err := itemRows.Scan(
			&item.ID,
			&item.SectionID,
			&item.ParentID,
			&item.Type,
			&item.Description,
			&item.Quantity,
			&item.Unit,
			&item.CostUnitPrice,
			&item.CostTotal,
			&item.UnitPrice,
			&item.LaborCost,
			&item.TotalCost,
			&item.ContractorID,
			&item.CompletedQuantity,
			&item.IsClosed,
			&item.ClosedDate,
			&item.StartDate,
			&item.EndDate,
			&item.DurationDays,
			&item.WorkersCount,
			&item.ScheduleOrder,
			&item.IsMilestone,
			&item.Coeff,
			&item.Note,
			&item.IsPercentOfWorks,
		); err != nil {
			return nil, err
		}
		if sec, ok := sectionMap[item.SectionID]; ok {
			sec.Items = append(sec.Items, &item)
		}
	}

	return &p, nil
}

func (r *PostgresProjectRepository) DeleteProject(ctx context.Context, id uuid.UUID) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM projects WHERE id = $1`, id)
	return err
}

func (r *PostgresProjectRepository) ApplyProjectMarkup(ctx context.Context, projectID uuid.UUID, markupPercent float64) error {
	factor := 1.0 + markupPercent/100.0
	query := `
		UPDATE items i
		SET 
			unit_price = ROUND((i.cost_unit_price * $1)::numeric, 2),
			total_cost = ROUND((i.quantity * ROUND((i.cost_unit_price * $1)::numeric, 2))::numeric, 2)
		FROM sections s
		WHERE i.section_id = s.id
		  AND s.project_id = $2
		  AND NOT EXISTS (SELECT 1 FROM items child WHERE child.parent_id = i.id)
	`
	_, err := r.pool.Exec(ctx, query, factor, projectID)
	return err
}

func (r *PostgresProjectRepository) UpdateProjectVat(ctx context.Context, projectID uuid.UUID, vatRate float64) error {
	_, err := r.pool.Exec(ctx, `UPDATE projects SET vat_rate = $1, updated_at = now() WHERE id = $2`, vatRate, projectID)
	return err
}

func (r *PostgresProjectRepository) UpdateProjectStatus(ctx context.Context, projectID uuid.UUID, status string) error {
	_, err := r.pool.Exec(ctx, `UPDATE projects SET status = $1, updated_at = now() WHERE id = $2`, status, projectID)
	return err
}
