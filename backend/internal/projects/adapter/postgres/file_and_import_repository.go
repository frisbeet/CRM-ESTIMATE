package postgres

import (
	"context"
	"math"

	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

func (r *PostgresProjectRepository) AddProjectFile(ctx context.Context, f *domain.ProjectFile) error {
	if f.VersionStatus == "" {
		f.VersionStatus = "draft"
	}
	_, err := r.pool.Exec(ctx, `
		INSERT INTO project_files (
			id, project_id, stage, category, version_status, file_name, stored_path, content_type, file_size, comment, created_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
	`,
		f.ID, f.ProjectID, f.Stage, f.Category, f.VersionStatus, f.FileName, f.StoredPath,
		f.ContentType, f.FileSize, f.Comment, f.CreatedAt,
	)
	return err
}

func (r *PostgresProjectRepository) ListProjectFiles(ctx context.Context, projectID uuid.UUID) ([]*domain.ProjectFile, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, project_id, stage, category, COALESCE(version_status, 'draft'), file_name, stored_path, content_type, file_size, comment, created_at
		FROM project_files
		WHERE project_id = $1
		ORDER BY
			CASE COALESCE(version_status, 'draft')
				WHEN 'approved' THEN 1
				WHEN 'revised' THEN 2
				WHEN 'draft' THEN 3
				ELSE 4
			END ASC,
			created_at DESC
	`, projectID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []*domain.ProjectFile
	for rows.Next() {
		var f domain.ProjectFile
		if err := rows.Scan(
			&f.ID, &f.ProjectID, &f.Stage, &f.Category, &f.VersionStatus, &f.FileName,
			&f.StoredPath, &f.ContentType, &f.FileSize, &f.Comment, &f.CreatedAt,
		); err != nil {
			return nil, err
		}
		list = append(list, &f)
	}
	return list, nil
}

func (r *PostgresProjectRepository) GetProjectFileByID(ctx context.Context, fileID uuid.UUID) (*domain.ProjectFile, error) {
	var f domain.ProjectFile
	err := r.pool.QueryRow(ctx, `
		SELECT id, project_id, stage, category, COALESCE(version_status, 'draft'), file_name, stored_path, content_type, file_size, comment, created_at
		FROM project_files
		WHERE id = $1
	`, fileID).Scan(
		&f.ID, &f.ProjectID, &f.Stage, &f.Category, &f.VersionStatus, &f.FileName,
		&f.StoredPath, &f.ContentType, &f.FileSize, &f.Comment, &f.CreatedAt,
	)
	if err != nil {
		return nil, err
	}
	return &f, nil
}

func (r *PostgresProjectRepository) UpdateProjectFileStatus(ctx context.Context, fileID uuid.UUID, versionStatus string) error {
	_, err := r.pool.Exec(ctx, `UPDATE project_files SET version_status = $1 WHERE id = $2`, versionStatus, fileID)
	return err
}

func (r *PostgresProjectRepository) DeleteProjectFile(ctx context.Context, fileID uuid.UUID) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM project_files WHERE id = $1`, fileID)
	return err
}

func (r *PostgresProjectRepository) ImportSectionsIntoProject(
	ctx context.Context,
	projectID uuid.UUID,
	sections []*domain.Section,
	workCoeff, materialCoeff float64,
) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	if workCoeff > 0 && materialCoeff > 0 {
		_, _ = tx.Exec(ctx, `
			UPDATE projects
			SET work_coeff = $1, material_coeff = $2
			WHERE id = $3
		`, workCoeff, materialCoeff, projectID)
	}

	var maxSecPos int
	_ = tx.QueryRow(ctx, `SELECT COALESCE(MAX(position), -1) FROM sections WHERE project_id = $1`, projectID).Scan(&maxSecPos)

	for sIdx, sec := range sections {
		sec.ID = uuid.New()
		sec.ProjectID = projectID
		secPos := maxSecPos + 1 + sIdx

		_, err := tx.Exec(ctx, `
			INSERT INTO sections (id, project_id, name, position)
			VALUES ($1, $2, $3, $4)
		`, sec.ID, sec.ProjectID, sec.Name, secPos)
		if err != nil {
			return err
		}

		for iIdx, it := range sec.Items {
			if it.ID == uuid.Nil {
				it.ID = uuid.New()
			}
			it.SectionID = sec.ID
			coeff := it.Coeff
			if coeff == 0 {
				coeff = 1.0
			}

			_, err := tx.Exec(ctx, `
				INSERT INTO items (
					id, section_id, parent_id, type, description, unit,
					quantity, unit_price, total_cost, cost_unit_price, cost_total,
					contractor_id, coeff, note, is_percent_of_works, position
				) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
			`,
				it.ID, it.SectionID, it.ParentID, it.Type, it.Description, it.Unit,
				it.Quantity, it.UnitPrice, it.TotalCost, it.CostUnitPrice, it.CostTotal,
				it.ContractorID, coeff, it.Note, it.IsPercentOfWorks, iIdx,
			)
			if err != nil {
				return err
			}
		}
	}

	var estimateTotal float64
	_ = tx.QueryRow(ctx, `
		SELECT COALESCE(SUM(i.total_cost), 0)
		FROM items i
		JOIN sections s ON i.section_id = s.id
		WHERE s.project_id = $1 AND i.parent_id IS NULL
	`, projectID).Scan(&estimateTotal)

	var mgrPct, refPct float64
	if err := tx.QueryRow(ctx, `
		SELECT COALESCE(manager_commission_percent, 0), COALESCE(referral_commission_percent, 0)
		FROM projects WHERE id = $1
	`, projectID).Scan(&mgrPct, &refPct); err == nil && estimateTotal > 0 {
		if mgrPct > 0 {
			mgrAmt := math.Round(estimateTotal*(mgrPct/100.0)*100) / 100
			_, _ = tx.Exec(ctx, `UPDATE projects SET manager_commission_amount = $1 WHERE id = $2`, mgrAmt, projectID)
		}
		if refPct > 0 {
			refAmt := math.Round(estimateTotal*(refPct/100.0)*100) / 100
			_, _ = tx.Exec(ctx, `UPDATE projects SET referral_commission_amount = $1 WHERE id = $2`, refAmt, projectID)
		}
	}

	_, _ = tx.Exec(ctx, `UPDATE projects SET updated_at = now() WHERE id = $1`, projectID)
	return tx.Commit(ctx)
}
