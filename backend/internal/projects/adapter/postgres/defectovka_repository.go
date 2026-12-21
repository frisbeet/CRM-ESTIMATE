package postgres

import (
	"context"
	"math"

	"github.com/google/uuid"
)

func (r *PostgresProjectRepository) UpdateProjectCoeffs(
	ctx context.Context,
	projectID uuid.UUID,
	workCoeff, materialCoeff float64,
) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	if _, err := tx.Exec(ctx, `
		UPDATE projects
		SET work_coeff = $1, material_coeff = $2, updated_at = now()
		WHERE id = $3
	`, workCoeff, materialCoeff, projectID); err != nil {
		return err
	}

	// Пересчитываем сметные цены и стоимости всех позиций проекта по новым коэффициентам
	rows, err := tx.Query(ctx, `
		SELECT i.id, i.type, i.quantity, i.cost_unit_price
		FROM items i
		JOIN sections s ON i.section_id = s.id
		WHERE s.project_id = $1
	`, projectID)
	if err != nil {
		return err
	}

	type rowData struct {
		id        uuid.UUID
		itemType  string
		qty       float64
		costPrice float64
	}
	var items []rowData
	for rows.Next() {
		var d rowData
		if err := rows.Scan(&d.id, &d.itemType, &d.qty, &d.costPrice); err == nil {
			items = append(items, d)
		}
	}
	rows.Close()

	for _, it := range items {
		k := materialCoeff
		if it.itemType == "Работа" {
			k = workCoeff
		}
		sellPrice := math.Round(it.costPrice*k*100) / 100
		sellTotal := math.Round(sellPrice*it.qty*100) / 100
		if _, err := tx.Exec(ctx, `
			UPDATE items
			SET coeff = $1, unit_price = $2, total_cost = $3
			WHERE id = $4
		`, k, sellPrice, sellTotal, it.id); err != nil {
			return err
		}
	}

	return tx.Commit(ctx)
}

func (r *PostgresProjectRepository) UpdateItemDefectovka(
	ctx context.Context,
	itemID uuid.UUID,
	coeff float64,
	note string,
	isPercentOfWorks bool,
) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE items
		SET coeff = $1::numeric,
		    note = $2,
		    is_percent_of_works = $3,
		    unit_price = ROUND((cost_unit_price * $1::double precision)::numeric, 2),
		    total_cost = ROUND((ROUND((cost_unit_price * $1::double precision)::numeric, 2) * quantity)::numeric, 2)
		WHERE id = $4
	`, coeff, note, isPercentOfWorks, itemID)
	return err
}
