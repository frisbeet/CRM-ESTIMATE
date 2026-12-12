package postgres

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

func (r *PostgresProjectRepository) CreateItem(ctx context.Context, item *domain.Item) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var insertPos int

	if item.ParentID == nil {
		err = tx.QueryRow(ctx,
			`SELECT COALESCE(MAX(position) + 1, 0) FROM items WHERE section_id = $1`,
			item.SectionID,
		).Scan(&insertPos)
		if err != nil {
			return err
		}
	} else {
		err = tx.QueryRow(ctx, `
			SELECT COALESCE(MAX(position) + 1, 0)
			FROM items
			WHERE id = $1 OR parent_id = $1
		`, *item.ParentID).Scan(&insertPos)
		if err != nil {
			return err
		}

		_, err = tx.Exec(ctx, `
			UPDATE items
			SET position = position + 1
			WHERE section_id = $1 AND position >= $2
		`, item.SectionID, insertPos)
		if err != nil {
			return err
		}
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO items (
			id, section_id, parent_id, type, description, quantity, unit,
			cost_unit_price, cost_total, unit_price, labor_cost, total_cost, position
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
	`,
		item.ID,
		item.SectionID,
		item.ParentID,
		item.Type,
		item.Description,
		item.Quantity,
		item.Unit,
		item.CostUnitPrice,
		item.CostTotal,
		item.UnitPrice,
		item.LaborCost,
		item.TotalCost,
		insertPos,
	)
	if err != nil {
		return err
	}

	return tx.Commit(ctx)
}

func (r *PostgresProjectRepository) UpdateItem(ctx context.Context, item *domain.Item) error {
	var hasProgress bool
	err := r.pool.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM items
			WHERE (id = $1 OR parent_id = $1)
			  AND (completed_quantity > 0 OR is_closed = TRUE)
		)
	`, item.ID).Scan(&hasProgress)
	if err == nil && hasProgress {
		return fmt.Errorf("нельзя изменять позицию, по которой уже зафиксирован прогресс")
	}

	_, err = r.pool.Exec(ctx, `
		UPDATE items
		SET type = $1,
		    description = $2,
		    quantity = $3,
		    unit = $4,
		    cost_unit_price = $5,
		    cost_total = $6,
		    unit_price = $7,
		    total_cost = $8,
		    contractor_id = $9
		WHERE id = $10
	`,
		item.Type,
		item.Description,
		item.Quantity,
		item.Unit,
		item.CostUnitPrice,
		item.CostTotal,
		item.UnitPrice,
		item.TotalCost,
		item.ContractorID,
		item.ID,
	)
	if err != nil {
		return err
	}

	if item.ParentID == nil {
		_, err = r.pool.Exec(ctx, `
			UPDATE items
			SET contractor_id = $1
			WHERE parent_id = $2
		`, item.ContractorID, item.ID)
	}

	return err
}

func (r *PostgresProjectRepository) DeleteItem(ctx context.Context, id uuid.UUID) error {
	var hasProgress bool
	err := r.pool.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM items
			WHERE (id = $1 OR parent_id = $1)
			  AND (completed_quantity > 0 OR is_closed = TRUE)
		)
	`, id).Scan(&hasProgress)
	if err == nil && hasProgress {
		return fmt.Errorf("нельзя удалить позицию, по которой уже зафиксирован прогресс")
	}

	_, err = r.pool.Exec(ctx, `DELETE FROM items WHERE id = $1`, id)
	return err
}

func (r *PostgresProjectRepository) ReorderItems(ctx context.Context, sectionID uuid.UUID, itemIDs []uuid.UUID) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	for idx, itemID := range itemIDs {
		if _, err := tx.Exec(ctx,
			`UPDATE items SET position = $1 WHERE id = $2 AND section_id = $3`,
			idx, itemID, sectionID,
		); err != nil {
			return err
		}
	}

	return tx.Commit(ctx)
}

func (r *PostgresProjectRepository) ApplyItemsMarkup(ctx context.Context, itemIDs []uuid.UUID, markupPercent float64) error {
	if len(itemIDs) == 0 {
		return nil
	}
	factor := 1.0 + markupPercent/100.0
	query := `
		UPDATE items i
		SET 
			unit_price = ROUND((i.cost_unit_price * $1)::numeric, 2),
			total_cost = ROUND((i.quantity * ROUND((i.cost_unit_price * $1)::numeric, 2))::numeric, 2)
		WHERE i.id = ANY($2)
		  AND NOT EXISTS (SELECT 1 FROM items child WHERE child.parent_id = i.id)
	`
	_, err := r.pool.Exec(ctx, query, factor, itemIDs)
	return err
}

func (r *PostgresProjectRepository) DeleteItems(ctx context.Context, itemIDs []uuid.UUID) error {
	if len(itemIDs) == 0 {
		return nil
	}
	query := `DELETE FROM items WHERE id = ANY($1) OR parent_id = ANY($1)`
	_, err := r.pool.Exec(ctx, query, itemIDs)
	return err
}

func (r *PostgresProjectRepository) DuplicateItem(ctx context.Context, itemID uuid.UUID) ([]*domain.Item, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var root domain.Item
	err = tx.QueryRow(ctx, `
		SELECT id, section_id, parent_id, type, description, quantity, unit,
		       cost_unit_price, cost_total, unit_price, labor_cost, total_cost
		FROM items WHERE id = $1
	`, itemID).Scan(
		&root.ID, &root.SectionID, &root.ParentID, &root.Type, &root.Description,
		&root.Quantity, &root.Unit, &root.CostUnitPrice, &root.CostTotal,
		&root.UnitPrice, &root.LaborCost, &root.TotalCost,
	)
	if err != nil {
		return nil, err
	}

	newRootID := uuid.New()
	root.ID = newRootID
	root.Description = root.Description + " (копия)"

	var created []*domain.Item
	created = append(created, &root)

	if root.ParentID == nil {
		rows, err := tx.Query(ctx, `
			SELECT type, description, quantity, unit,
			       cost_unit_price, cost_total, unit_price, labor_cost, total_cost
			FROM items
			WHERE parent_id = $1
			ORDER BY position ASC, id ASC
		`, itemID)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var ch domain.Item
			if err := rows.Scan(
				&ch.Type, &ch.Description, &ch.Quantity, &ch.Unit,
				&ch.CostUnitPrice, &ch.CostTotal, &ch.UnitPrice, &ch.LaborCost, &ch.TotalCost,
			); err != nil {
				rows.Close()
				return nil, err
			}
			ch.ID = uuid.New()
			ch.SectionID = root.SectionID
			ch.ParentID = &newRootID
			created = append(created, &ch)
		}
		rows.Close()
	}

	var maxPos int
	_ = tx.QueryRow(ctx, `SELECT COALESCE(MAX(position), -1) FROM items WHERE section_id = $1`, root.SectionID).Scan(&maxPos)

	for idx, it := range created {
		_, err = tx.Exec(ctx, `
			INSERT INTO items (
				id, section_id, parent_id, type, description, quantity, unit,
				cost_unit_price, cost_total, unit_price, labor_cost, total_cost, position
			) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
		`,
			it.ID, it.SectionID, it.ParentID, it.Type, it.Description,
			it.Quantity, it.Unit, it.CostUnitPrice, it.CostTotal,
			it.UnitPrice, it.LaborCost, it.TotalCost, maxPos+1+idx,
		)
		if err != nil {
			return nil, err
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return created, nil
}
