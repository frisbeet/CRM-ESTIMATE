package postgres

import (
	"context"

	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

func (r *PostgresProjectRepository) CreateSection(ctx context.Context, section *domain.Section) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO sections (id, project_id, name)
		VALUES ($1, $2, $3)
	`, section.ID, section.ProjectID, section.Name)
	return err
}

func (r *PostgresProjectRepository) UpdateSection(ctx context.Context, id uuid.UUID, name string) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE sections
		SET name = $1
		WHERE id = $2
	`, name, id)
	return err
}

func (r *PostgresProjectRepository) DeleteSection(ctx context.Context, id uuid.UUID) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM sections WHERE id = $1`, id)
	return err
}

func (r *PostgresProjectRepository) ReorderSections(ctx context.Context, projectID uuid.UUID, sectionIDs []uuid.UUID) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	for idx, secID := range sectionIDs {
		if _, err := tx.Exec(ctx,
			`UPDATE sections SET position = $1 WHERE id = $2 AND project_id = $3`,
			idx, secID, projectID,
		); err != nil {
			return err
		}
	}

	return tx.Commit(ctx)
}

func (r *PostgresProjectRepository) ApplySectionMarkup(ctx context.Context, sectionID uuid.UUID, markupPercent float64) error {
	factor := 1.0 + markupPercent/100.0
	query := `
		UPDATE items i
		SET 
			unit_price = ROUND((i.cost_unit_price * $1)::numeric, 2),
			total_cost = ROUND((i.quantity * ROUND((i.cost_unit_price * $1)::numeric, 2))::numeric, 2)
		WHERE i.section_id = $2
		  AND NOT EXISTS (SELECT 1 FROM items child WHERE child.parent_id = i.id)
	`
	_, err := r.pool.Exec(ctx, query, factor, sectionID)
	return err
}

func (r *PostgresProjectRepository) DuplicateSection(ctx context.Context, sectionID uuid.UUID) (*domain.Section, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var projectID uuid.UUID
	var origName string
	err = tx.QueryRow(ctx, `SELECT project_id, name FROM sections WHERE id = $1`, sectionID).
		Scan(&projectID, &origName)
	if err != nil {
		return nil, err
	}

	newSection := &domain.Section{
		ID:        uuid.New(),
		ProjectID: projectID,
		Name:      origName + " (копия)",
		Items:     []*domain.Item{},
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO sections (id, project_id, name, position)
		VALUES (
			$1, $2, $3,
			COALESCE((SELECT MAX(position) + 1 FROM sections WHERE project_id = $2), 0)
		)
	`, newSection.ID, newSection.ProjectID, newSection.Name)
	if err != nil {
		return nil, err
	}

	rows, err := tx.Query(ctx, `
		SELECT id, parent_id, type, description, quantity, unit,
		       cost_unit_price, cost_total, unit_price, labor_cost, total_cost
		FROM items
		WHERE section_id = $1
		ORDER BY position ASC, id ASC
	`, sectionID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	type origRow struct {
		oldID    uuid.UUID
		parentID *uuid.UUID
		item     domain.Item
	}
	var origRows []origRow
	idMap := make(map[uuid.UUID]uuid.UUID)

	for rows.Next() {
		var r origRow
		if err := rows.Scan(
			&r.oldID, &r.parentID, &r.item.Type, &r.item.Description,
			&r.item.Quantity, &r.item.Unit, &r.item.CostUnitPrice,
			&r.item.CostTotal, &r.item.UnitPrice, &r.item.LaborCost, &r.item.TotalCost,
		); err != nil {
			return nil, err
		}
		newID := uuid.New()
		idMap[r.oldID] = newID
		r.item.ID = newID
		r.item.SectionID = newSection.ID
		origRows = append(origRows, r)
	}
	rows.Close()

	for idx, r := range origRows {
		if r.parentID != nil {
			if mappedParent, ok := idMap[*r.parentID]; ok {
				r.item.ParentID = &mappedParent
			}
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO items (
				id, section_id, parent_id, type, description, quantity, unit,
				cost_unit_price, cost_total, unit_price, labor_cost, total_cost, position
			) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
		`,
			r.item.ID, r.item.SectionID, r.item.ParentID, r.item.Type, r.item.Description,
			r.item.Quantity, r.item.Unit, r.item.CostUnitPrice, r.item.CostTotal,
			r.item.UnitPrice, r.item.LaborCost, r.item.TotalCost, idx,
		)
		if err != nil {
			return nil, err
		}
		itemCopy := r.item
		newSection.Items = append(newSection.Items, &itemCopy)
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return newSection, nil
}
