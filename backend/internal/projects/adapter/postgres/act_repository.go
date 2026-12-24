package postgres

import (
	"context"
	"fmt"
	"math"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/myuser/app/internal/projects/domain"
)

func (r *PostgresProjectRepository) ListActs(
	ctx context.Context,
	projectID uuid.UUID,
	targetType string,
) ([]*domain.Act, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT a.id,
		       a.project_id,
		       a.act_number,
		       to_char(a.act_date, 'YYYY-MM-DD'),
		       to_char(a.period_from, 'YYYY-MM-DD'),
		       to_char(a.period_to, 'YYYY-MM-DD'),
		       a.target_type,
		       a.contractor_id,
		       COALESCE(c.name, ''),
		       a.status,
		       a.vat_rate,
		       a.total_amount,
		       a.vat_amount,
		       a.total_with_vat,
		       a.note,
		       a.created_at
		FROM acts a
		LEFT JOIN contractors c ON a.contractor_id = c.id
		WHERE a.project_id = $1
		  AND ($2 = '' OR a.target_type = $2)
		ORDER BY a.act_date DESC, a.created_at DESC
	`, projectID, targetType)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []*domain.Act
	for rows.Next() {
		var a domain.Act
		if err := rows.Scan(
			&a.ID, &a.ProjectID, &a.ActNumber, &a.ActDate, &a.PeriodFrom, &a.PeriodTo,
			&a.TargetType, &a.ContractorID, &a.ContractorName, &a.Status,
			&a.VatRate, &a.TotalAmount, &a.VatAmount, &a.TotalWithVat, &a.Note, &a.CreatedAt,
		); err != nil {
			return nil, err
		}
		list = append(list, &a)
	}
	return list, nil
}

func (r *PostgresProjectRepository) GetActByID(
	ctx context.Context,
	actID uuid.UUID,
) (*domain.Act, error) {
	var a domain.Act
	err := r.pool.QueryRow(ctx, `
		SELECT a.id,
		       a.project_id,
		       a.act_number,
		       to_char(a.act_date, 'YYYY-MM-DD'),
		       to_char(a.period_from, 'YYYY-MM-DD'),
		       to_char(a.period_to, 'YYYY-MM-DD'),
		       a.target_type,
		       a.contractor_id,
		       COALESCE(c.name, ''),
		       a.status,
		       a.vat_rate,
		       a.total_amount,
		       a.vat_amount,
		       a.total_with_vat,
		       a.note,
		       a.created_at
		FROM acts a
		LEFT JOIN contractors c ON a.contractor_id = c.id
		WHERE a.id = $1
	`, actID).Scan(
		&a.ID, &a.ProjectID, &a.ActNumber, &a.ActDate, &a.PeriodFrom, &a.PeriodTo,
		&a.TargetType, &a.ContractorID, &a.ContractorName, &a.Status,
		&a.VatRate, &a.TotalAmount, &a.VatAmount, &a.TotalWithVat, &a.Note, &a.CreatedAt,
	)
	if err != nil {
		return nil, err
	}

	itemRows, err := r.pool.Query(ctx, `
		SELECT id, act_id, item_id, estimate_number, item_type, description, unit, quantity, unit_price, total_cost
		FROM act_items
		WHERE act_id = $1
		ORDER BY estimate_number ASC, id ASC
	`, actID)
	if err != nil {
		return nil, err
	}
	defer itemRows.Close()

	a.Items = []*domain.ActItem{}
	for itemRows.Next() {
		var it domain.ActItem
		if err := itemRows.Scan(
			&it.ID, &it.ActID, &it.ItemID, &it.EstimateNumber, &it.ItemType,
			&it.Description, &it.Unit, &it.Quantity, &it.UnitPrice, &it.TotalCost,
		); err != nil {
			return nil, err
		}
		a.Items = append(a.Items, &it)
	}
	return &a, nil
}

// ListActCandidates собирает все выполненные позиции на конец периода,
// вычитая уже включённые в другие акты этого контура (Заказчик или Подрядчик).
// Невыбранные или удалённые из прошлых актов позиции автоматически остаются в пуле!
func (r *PostgresProjectRepository) ListActCandidates(
	ctx context.Context,
	projectID uuid.UUID,
	targetType string,
	contractorID *uuid.UUID,
	periodFrom, periodTo string,
) ([]*domain.ActCandidate, error) {
	project, err := r.GetProjectByID(ctx, projectID)
	if err != nil {
		return nil, err
	}

	// 1. Забираем выполненные объёмы по журналу на конец периода и за сам период
	type logStat struct {
		inRange float64
		upToEnd float64
	}
	logStats := make(map[uuid.UUID]logStat)

	logRows, err := r.pool.Query(ctx, `
		SELECT l.item_id,
		       COALESCE(SUM(CASE WHEN l.work_date >= $2::date AND l.work_date <= $3::date THEN l.quantity ELSE 0 END), 0),
		       COALESCE(SUM(CASE WHEN l.work_date <= $3::date THEN l.quantity ELSE 0 END), 0)
		FROM item_progress_logs l
		JOIN items i ON l.item_id = i.id
		JOIN sections s ON i.section_id = s.id
		WHERE s.project_id = $1
		GROUP BY l.item_id
	`, projectID, periodFrom, periodTo)
	if err != nil {
		return nil, err
	}
	for logRows.Next() {
		var itemID uuid.UUID
		var st logStat
		if err := logRows.Scan(&itemID, &st.inRange, &st.upToEnd); err != nil {
			logRows.Close()
			return nil, err
		}
		logStats[itemID] = st
	}
	logRows.Close()

	// 2. Забираем уже заактированные объёмы в данном контуре (client или contractor)
	actedMap := make(map[uuid.UUID]float64)
	actedRows, err := r.pool.Query(ctx, `
		SELECT ai.item_id, COALESCE(SUM(ai.quantity), 0)
		FROM act_items ai
		JOIN acts a ON ai.act_id = a.id
		WHERE a.project_id = $1
		  AND a.target_type = $2
		GROUP BY ai.item_id
	`, projectID, targetType)
	if err != nil {
		return nil, err
	}
	for actedRows.Next() {
		var itemID uuid.UUID
		var sumQty float64
		if err := actedRows.Scan(&itemID, &sumQty); err != nil {
			actedRows.Close()
			return nil, err
		}
		actedMap[itemID] = sumQty
	}
	actedRows.Close()

	// 3. Обходим дерево сметы, вычисляем сметные номера и остатки к актированию
	var candidates []*domain.ActCandidate

	for _, sec := range project.Sections {
		works := []*domain.Item{}
		childrenByParent := make(map[uuid.UUID][]*domain.Item)
		for _, it := range sec.Items {
			if it.ParentID == nil {
				works = append(works, it)
			} else {
				childrenByParent[*it.ParentID] = append(childrenByParent[*it.ParentID], it)
			}
		}

		for wIdx, w := range works {
			wNum := fmt.Sprintf("%d", wIdx+1)
			subs := childrenByParent[w.ID]

			// Если у работы нет вложенных ресурсов — она сама актируется напрямую
			if len(subs) == 0 {
				if cand := buildCandidate(sec, w, wNum, "", targetType, contractorID, logStats[w.ID], actedMap[w.ID]); cand != nil {
					candidates = append(candidates, cand)
				}
			}

			for sIdx, sub := range subs {
				subNum := fmt.Sprintf("%s.%d", wNum, sIdx+1)
				parentTitle := fmt.Sprintf("%s. %s", wNum, w.Description)
				if cand := buildCandidate(sec, sub, subNum, parentTitle, targetType, contractorID, logStats[sub.ID], actedMap[sub.ID]); cand != nil {
					candidates = append(candidates, cand)
				}
			}
		}
	}

	return candidates, nil
}

func buildCandidate(
	sec *domain.Section,
	it *domain.Item,
	estNum string,
	parentTitle string,
	targetType string,
	filterContractorID *uuid.UUID,
	st struct {
		inRange float64
		upToEnd float64
	},
	alreadyActed float64,
) *domain.ActCandidate {
	if targetType == "contractor" {
		if filterContractorID != nil && *filterContractorID != uuid.Nil {
			if it.ContractorID == nil || *it.ContractorID != *filterContractorID {
				return nil
			}
		} else if it.ContractorID == nil {
			return nil
		}
	}

	completedTotal := st.upToEnd
	if completedTotal == 0 && it.CompletedQuantity > 0 {
		completedTotal = it.CompletedQuantity
	}

	avail := math.Round((completedTotal-alreadyActed)*10000) / 10000
	if avail <= 0.0001 {
		return nil
	}

	price := it.UnitPrice
	if targetType == "contractor" {
		price = it.CostUnitPrice
	}

	return &domain.ActCandidate{
		ItemID:           it.ID,
		SectionID:        sec.ID,
		SectionName:      sec.Name,
		ParentWorkTitle:  parentTitle,
		EstimateNumber:   estNum,
		ItemType:         it.Type,
		Description:      it.Description,
		Unit:             it.Unit,
		ContractorID:     it.ContractorID,
		PlanQuantity:     it.Quantity,
		CompletedInRange: math.Round(st.inRange*10000) / 10000,
		CompletedTotal:   math.Round(completedTotal*10000) / 10000,
		AlreadyActed:     math.Round(alreadyActed*10000) / 10000,
		AvailableQty:     avail,
		UnitPrice:        price,
		AvailableTotal:   math.Round(avail*price*100) / 100,
	}
}

func (r *PostgresProjectRepository) CreateAct(
	ctx context.Context,
	act *domain.Act,
) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var total float64
	for _, it := range act.Items {
		it.ID = uuid.New()
		it.ActID = act.ID
		it.TotalCost = math.Round(it.Quantity*it.UnitPrice*100) / 100
		total += it.TotalCost
	}
	act.TotalAmount = math.Round(total*100) / 100
	act.VatAmount = math.Round(act.TotalAmount*(act.VatRate/100.0)*100) / 100
	act.TotalWithVat = math.Round((act.TotalAmount+act.VatAmount)*100) / 100

	_, err = tx.Exec(ctx, `
		INSERT INTO acts (
			id, project_id, act_number, act_date, period_from, period_to,
			target_type, contractor_id, status, vat_rate, total_amount, vat_amount, total_with_vat, note, created_at
		) VALUES ($1, $2, $3, $4::date, $5::date, $6::date, $7, $8, $9, $10, $11, $12, $13, $14, $15)
	`,
		act.ID, act.ProjectID, act.ActNumber, act.ActDate, act.PeriodFrom, act.PeriodTo,
		act.TargetType, act.ContractorID, act.Status, act.VatRate,
		act.TotalAmount, act.VatAmount, act.TotalWithVat, act.Note, act.CreatedAt,
	)
	if err != nil {
		return err
	}

	for _, it := range act.Items {
		_, err = tx.Exec(ctx, `
			INSERT INTO act_items (id, act_id, item_id, estimate_number, item_type, description, unit, quantity, unit_price, total_cost)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
		`, it.ID, it.ActID, it.ItemID, it.EstimateNumber, it.ItemType, it.Description, it.Unit, it.Quantity, it.UnitPrice, it.TotalCost)
		if err != nil {
			return err
		}
	}

	return tx.Commit(ctx)
}

func (r *PostgresProjectRepository) recalculateActTotalsTx(ctx context.Context, tx pgx.Tx, actID uuid.UUID) error {
	_, err := tx.Exec(ctx, `
		UPDATE acts
		SET total_amount = COALESCE((SELECT ROUND(SUM(total_cost)::numeric, 2) FROM act_items WHERE act_id = $1), 0),
		    vat_amount = ROUND((COALESCE((SELECT SUM(total_cost) FROM act_items WHERE act_id = $1), 0) * (vat_rate / 100.0))::numeric, 2),
		    total_with_vat = ROUND((COALESCE((SELECT SUM(total_cost) FROM act_items WHERE act_id = $1), 0) * (1 + vat_rate / 100.0))::numeric, 2)
		WHERE id = $1
	`, actID)
	return err
}

func (r *PostgresProjectRepository) RemoveActItem(ctx context.Context, actID, actItemID uuid.UUID) (*domain.Act, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var status string
	if err := tx.QueryRow(ctx, `SELECT status FROM acts WHERE id = $1`, actID).Scan(&status); err != nil {
		return nil, err
	}
	if status == "signed" {
		return nil, fmt.Errorf("нельзя изменять подписанный акт")
	}

	if _, err := tx.Exec(ctx, `DELETE FROM act_items WHERE id = $1 AND act_id = $2`, actItemID, actID); err != nil {
		return nil, err
	}
	if err := r.recalculateActTotalsTx(ctx, tx, actID); err != nil {
		return nil, err
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return r.GetActByID(ctx, actID)
}

func (r *PostgresProjectRepository) UpdateActItemQuantity(ctx context.Context, actID, actItemID uuid.UUID, quantity float64) (*domain.Act, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var status string
	if err := tx.QueryRow(ctx, `SELECT status FROM acts WHERE id = $1`, actID).Scan(&status); err != nil {
		return nil, err
	}
	if status == "signed" {
		return nil, fmt.Errorf("нельзя изменять подписанный акт")
	}

	if _, err := tx.Exec(ctx, `UPDATE act_items SET quantity = $1, total_cost = ROUND(($1 * unit_price)::numeric, 2) WHERE id = $2 AND act_id = $3`, quantity, actItemID, actID); err != nil {
		return nil, err
	}
	if err := r.recalculateActTotalsTx(ctx, tx, actID); err != nil {
		return nil, err
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return r.GetActByID(ctx, actID)
}

func (r *PostgresProjectRepository) UpdateActStatus(ctx context.Context, actID uuid.UUID, status string) error {
	_, err := r.pool.Exec(ctx, `UPDATE acts SET status = $1 WHERE id = $2`, status, actID)
	return err
}

func (r *PostgresProjectRepository) DeleteAct(ctx context.Context, actID uuid.UUID) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM acts WHERE id = $1`, actID)
	return err
}

func (r *PostgresProjectRepository) DeleteUser(ctx context.Context, id uuid.UUID) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM users WHERE id = $1 AND login <> 'admin'`, id)
	return err
}

