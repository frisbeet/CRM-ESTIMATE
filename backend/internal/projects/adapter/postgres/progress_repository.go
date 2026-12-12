package postgres

import (
	"context"

	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

func (r *PostgresProjectRepository) UpdateItemProgress(ctx context.Context, itemID uuid.UUID, completedQty float64) error {
	_, err := r.pool.Exec(ctx, `UPDATE items SET completed_quantity = $1 WHERE id = $2`, completedQty, itemID)
	return err
}

func (r *PostgresProjectRepository) ListItemProgress(ctx context.Context, itemID uuid.UUID) ([]*domain.ProgressEntry, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, item_id, to_char(work_date, 'YYYY-MM-DD'), quantity, note, created_at
		FROM item_progress_logs
		WHERE item_id = $1
		ORDER BY work_date ASC, created_at ASC
	`, itemID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []*domain.ProgressEntry
	for rows.Next() {
		var e domain.ProgressEntry
		if err := rows.Scan(&e.ID, &e.ItemID, &e.WorkDate, &e.Quantity, &e.Note, &e.CreatedAt); err != nil {
			return nil, err
		}
		list = append(list, &e)
	}
	return list, nil
}

func (r *PostgresProjectRepository) AddItemProgressEntry(ctx context.Context, entry *domain.ProgressEntry) (float64, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback(ctx)

	_, err = tx.Exec(ctx, `
		INSERT INTO item_progress_logs (id, item_id, work_date, quantity, note, created_at)
		VALUES ($1, $2, $3::date, $4, $5, $6)
	`, entry.ID, entry.ItemID, entry.WorkDate, entry.Quantity, entry.Note, entry.CreatedAt)
	if err != nil {
		return 0, err
	}

	var totalCompleted float64
	err = tx.QueryRow(ctx, `
		UPDATE items
		SET completed_quantity = COALESCE((
			SELECT ROUND(SUM(quantity)::numeric, 3)
			FROM item_progress_logs
			WHERE item_id = $1
		), 0)
		WHERE id = $1
		RETURNING completed_quantity
	`, entry.ItemID).Scan(&totalCompleted)
	if err != nil {
		return 0, err
	}

	if err := tx.Commit(ctx); err != nil {
		return 0, err
	}
	return totalCompleted, nil
}

func (r *PostgresProjectRepository) DeleteItemProgressEntry(ctx context.Context, entryID uuid.UUID) (uuid.UUID, float64, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return uuid.Nil, 0, err
	}
	defer tx.Rollback(ctx)

	var itemID uuid.UUID
	err = tx.QueryRow(ctx, `DELETE FROM item_progress_logs WHERE id = $1 RETURNING item_id`, entryID).Scan(&itemID)
	if err != nil {
		return uuid.Nil, 0, err
	}

	var totalCompleted float64
	err = tx.QueryRow(ctx, `
		UPDATE items
		SET completed_quantity = COALESCE((
			SELECT ROUND(SUM(quantity)::numeric, 3)
			FROM item_progress_logs
			WHERE item_id = $1
		), 0)
		WHERE id = $1
		RETURNING completed_quantity
	`, itemID).Scan(&totalCompleted)
	if err != nil {
		return uuid.Nil, 0, err
	}

	if err := tx.Commit(ctx); err != nil {
		return uuid.Nil, 0, err
	}
	return itemID, totalCompleted, nil
}

func (r *PostgresProjectRepository) SetItemClosed(ctx context.Context, itemID uuid.UUID, isClosed bool, closedDate *string) error {
	if !isClosed {
		_, err := r.pool.Exec(ctx, `UPDATE items SET is_closed = FALSE, closed_date = NULL WHERE id = $1`, itemID)
		return err
	}
	_, err := r.pool.Exec(ctx, `
		UPDATE items
		SET is_closed = TRUE,
		    closed_date = COALESCE($2::date, CURRENT_DATE)
		WHERE id = $1
	`, itemID, closedDate)
	return err
}
