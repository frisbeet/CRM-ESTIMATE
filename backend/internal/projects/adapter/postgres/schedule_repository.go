package postgres

import (
	"context"
	"math"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

func (r *PostgresProjectRepository) UpdateItemSchedule(
	ctx context.Context,
	item *domain.Item,
) error {
	workers := item.WorkersCount
	if workers <= 0 {
		workers = 1
	}

	_, err := r.pool.Exec(ctx, `
		UPDATE items
		SET start_date = $1::date,
		    end_date = $2::date,
		    duration_days = $3,
		    workers_count = $4,
		    schedule_order = $5,
		    is_milestone = $6
		WHERE id = $7
	`,
		item.StartDate,
		item.EndDate,
		item.DurationDays,
		workers,
		item.ScheduleOrder,
		item.IsMilestone,
		item.ID,
	)
	return err
}

// AutoCalculateSchedule рассчитывает длительность всех работ проекта
// исходя из вложенных ресурсов типа "Люди" (чел.-ч / (workers_count * 8))
func (r *PostgresProjectRepository) AutoCalculateSchedule(
	ctx context.Context,
	projectID uuid.UUID,
	defaultStartDate string,
) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	baseDate, err := time.Parse("2006-01-02", defaultStartDate)
	if err != nil {
		baseDate = time.Now()
	}

	rows, err := tx.Query(ctx, `
		SELECT w.id,
		       to_char(w.start_date, 'YYYY-MM-DD'),
		       w.duration_days,
		       w.workers_count,
		       COALESCE((
		           SELECT SUM(ch.quantity)
		           FROM items ch
		           WHERE ch.parent_id = w.id
		             AND LOWER(ch.type) = 'люди'
		       ), 0) AS labor_hours
		FROM items w
		JOIN sections s ON w.section_id = s.id
		WHERE s.project_id = $1
		  AND w.parent_id IS NULL
		ORDER BY s.position ASC, COALESCE(w.schedule_order, w.position) ASC, w.id ASC
	`, projectID)
	if err != nil {
		return err
	}

	type workCalc struct {
		id           uuid.UUID
		startDate    *string
		durationDays *int
		workersCount int
		laborHours   float64
	}
	var works []workCalc

	for rows.Next() {
		var wc workCalc
		if err := rows.Scan(&wc.id, &wc.startDate, &wc.durationDays, &wc.workersCount, &wc.laborHours); err != nil {
			rows.Close()
			return err
		}
		works = append(works, wc)
	}
	rows.Close()

	cursor := baseDate
	for idx, w := range works {
		workers := w.workersCount
		if workers <= 0 {
			workers = 1
		}

		days := 1
		if w.laborHours > 0 {
			days = int(math.Ceil(w.laborHours / float64(workers*8)))
			if days < 1 {
				days = 1
			}
		} else if w.durationDays != nil && *w.durationDays > 0 {
			days = *w.durationDays
		}

		start := cursor
		if w.startDate != nil && strings.TrimSpace(*w.startDate) != "" {
			if parsed, err := time.Parse("2006-01-02", *w.startDate); err == nil {
				start = parsed
			}
		}
		end := start.AddDate(0, 0, days-1)

		startStr := start.Format("2006-01-02")
		endStr := end.Format("2006-01-02")

		_, err := tx.Exec(ctx, `
			UPDATE items
			SET start_date = $1::date,
			    end_date = $2::date,
			    duration_days = $3,
			    workers_count = $4,
			    schedule_order = COALESCE(schedule_order, $5)
			WHERE id = $6
		`, startStr, endStr, days, workers, idx+1, w.id)
		if err != nil {
			return err
		}

		cursor = end.AddDate(0, 0, 1)
	}

	return tx.Commit(ctx)
}

func (r *PostgresProjectRepository) ListItemDependencies(
	ctx context.Context,
	projectID uuid.UUID,
) ([]*domain.ItemDependency, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, project_id, predecessor_id, successor_id, dependency_type, lag_days
		FROM item_dependencies
		WHERE project_id = $1
	`, projectID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []*domain.ItemDependency
	for rows.Next() {
		var d domain.ItemDependency
		if err := rows.Scan(&d.ID, &d.ProjectID, &d.PredecessorID, &d.SuccessorID, &d.DependencyType, &d.LagDays); err != nil {
			return nil, err
		}
		list = append(list, &d)
	}
	return list, nil
}

func (r *PostgresProjectRepository) CreateItemDependency(
	ctx context.Context,
	dep *domain.ItemDependency,
) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO item_dependencies (id, project_id, predecessor_id, successor_id, dependency_type, lag_days)
		VALUES ($1, $2, $3, $4, $5, $6)
		ON CONFLICT (predecessor_id, successor_id)
		DO UPDATE SET dependency_type = EXCLUDED.dependency_type, lag_days = EXCLUDED.lag_days
	`, dep.ID, dep.ProjectID, dep.PredecessorID, dep.SuccessorID, dep.DependencyType, dep.LagDays)
	return err
}

func (r *PostgresProjectRepository) DeleteItemDependency(
	ctx context.Context,
	depID uuid.UUID,
) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM item_dependencies WHERE id = $1`, depID)
	return err
}
