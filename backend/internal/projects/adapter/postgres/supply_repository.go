package postgres

import (
	"context"
	"fmt"
	"math"

	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

func (r *PostgresProjectRepository) GetProjectSupplyOverview(
	ctx context.Context,
	projectID uuid.UUID,
) ([]*domain.SupplyItemOverview, error) {
	project, err := r.GetProjectByID(ctx, projectID)
	if err != nil {
		return nil, err
	}

	// 1. Агрегируем заказы по item_id
	orderedMap := make(map[uuid.UUID]float64)
	reqRows, err := r.pool.Query(ctx, `
		SELECT item_id, COALESCE(SUM(ordered_qty), 0)
		FROM supply_requests
		WHERE project_id = $1
		GROUP BY item_id
	`, projectID)
	if err != nil {
		return nil, err
	}
	for reqRows.Next() {
		var id uuid.UUID
		var qty float64
		if err := reqRows.Scan(&id, &qty); err != nil {
			reqRows.Close()
			return nil, err
		}
		orderedMap[id] = qty
	}
	reqRows.Close()

	// 2. Агрегируем фактические поставки (приход) по item_id
	type delAgg struct {
		qty  float64
		cost float64
	}
	deliveredMap := make(map[uuid.UUID]delAgg)
	delRows, err := r.pool.Query(ctx, `
		SELECT item_id, COALESCE(SUM(quantity), 0), COALESCE(SUM(total_cost), 0)
		FROM supply_deliveries
		WHERE project_id = $1
		GROUP BY item_id
	`, projectID)
	if err != nil {
		return nil, err
	}
	for delRows.Next() {
		var id uuid.UUID
		var agg delAgg
		if err := delRows.Scan(&id, &agg.qty, &agg.cost); err != nil {
			delRows.Close()
			return nil, err
		}
		deliveredMap[id] = agg
	}
	delRows.Close()

	// 3. Собираем сводку по всем ресурсам (Материал, Механизм и др.) из сметы
	var result []*domain.SupplyItemOverview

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

			for sIdx, sub := range subs {
				subNum := fmt.Sprintf("%s.%d", wNum, sIdx+1)
				del := deliveredMap[sub.ID]
				ordQty := orderedMap[sub.ID]

				avgPrice := sub.CostUnitPrice
				if del.qty > 0 {
					avgPrice = math.Round((del.cost/del.qty)*100) / 100
				}

				consumed := sub.CompletedQuantity
				stockBalance := math.Round((del.qty-consumed)*10000) / 10000
				qtyVariance := math.Round((sub.Quantity-consumed)*10000) / 10000

				// Оцениваем финансовое отклонение (экономию или перерасход):
				// Сравниваем плановую себестоимость с фактом закупки (или расхода, если расход превысил закупку)
				actualSpend := del.cost
				if consumed > del.qty {
					actualSpend += (consumed - del.qty) * avgPrice
				}
				budgetVariance := math.Round((sub.CostTotal-actualSpend)*100) / 100

				result = append(result, &domain.SupplyItemOverview{
					ItemID:           sub.ID,
					SectionID:        sec.ID,
					SectionName:      sec.Name,
					ParentWorkID:     w.ID,
					ParentWorkTitle:  fmt.Sprintf("%s. %s", wNum, w.Description),
					WorkStartDate:    w.StartDate,
					EstimateNumber:   subNum,
					ItemType:         sub.Type,
					Description:      sub.Description,
					Unit:             sub.Unit,
					PlanQty:          sub.Quantity,
					PlanUnitPrice:    sub.CostUnitPrice,
					PlanTotalCost:    sub.CostTotal,
					OrderedQty:       math.Round(ordQty*10000) / 10000,
					DeliveredQty:     math.Round(del.qty*10000) / 10000,
					DeliveredCost:    math.Round(del.cost*100) / 100,
					FactAvgUnitPrice: avgPrice,
					ConsumedQty:      math.Round(consumed*10000) / 10000,
					StockBalanceQty:  stockBalance,
					QtyVariance:      qtyVariance,
					BudgetVariance:   budgetVariance,
				})
			}
		}
	}

	return result, nil
}

func (r *PostgresProjectRepository) ListSupplyRequests(ctx context.Context, projectID uuid.UUID) ([]*domain.SupplyRequest, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, project_id, item_id, supplier_name,
		       to_char(needed_by_date, 'YYYY-MM-DD'),
		       ordered_qty, fact_unit_price, status, note, created_at
		FROM supply_requests
		WHERE project_id = $1
		ORDER BY created_at DESC
	`, projectID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []*domain.SupplyRequest
	for rows.Next() {
		var req domain.SupplyRequest
		if err := rows.Scan(
			&req.ID, &req.ProjectID, &req.ItemID, &req.SupplierName,
			&req.NeededByDate, &req.OrderedQty, &req.FactUnitPrice,
			&req.Status, &req.Note, &req.CreatedAt,
		); err != nil {
			return nil, err
		}
		list = append(list, &req)
	}
	return list, nil
}

func (r *PostgresProjectRepository) CreateSupplyRequest(ctx context.Context, req *domain.SupplyRequest) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO supply_requests (
			id, project_id, item_id, supplier_name, needed_by_date,
			ordered_qty, fact_unit_price, status, note, created_at
		) VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8, $9, $10)
	`,
		req.ID, req.ProjectID, req.ItemID, req.SupplierName, req.NeededByDate,
		req.OrderedQty, req.FactUnitPrice, req.Status, req.Note, req.CreatedAt,
	)
	return err
}

func (r *PostgresProjectRepository) UpdateSupplyRequestStatus(ctx context.Context, reqID uuid.UUID, status string) error {
	_, err := r.pool.Exec(ctx, `UPDATE supply_requests SET status = $1 WHERE id = $2`, status, reqID)
	return err
}

func (r *PostgresProjectRepository) DeleteSupplyRequest(ctx context.Context, reqID uuid.UUID) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM supply_requests WHERE id = $1`, reqID)
	return err
}

func (r *PostgresProjectRepository) ListSupplyDeliveries(ctx context.Context, projectID uuid.UUID, itemID *uuid.UUID) ([]*domain.SupplyDelivery, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, project_id, item_id, request_id,
		       to_char(delivery_date, 'YYYY-MM-DD'),
		       doc_number, supplier_name, quantity, unit_price, total_cost, note, created_at
		FROM supply_deliveries
		WHERE project_id = $1
		  AND ($2::uuid IS NULL OR item_id = $2)
		ORDER BY delivery_date DESC, created_at DESC
	`, projectID, itemID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []*domain.SupplyDelivery
	for rows.Next() {
		var d domain.SupplyDelivery
		if err := rows.Scan(
			&d.ID, &d.ProjectID, &d.ItemID, &d.RequestID,
			&d.DeliveryDate, &d.DocNumber, &d.SupplierName,
			&d.Quantity, &d.UnitPrice, &d.TotalCost, &d.Note, &d.CreatedAt,
		); err != nil {
			return nil, err
		}
		list = append(list, &d)
	}
	return list, nil
}

func (r *PostgresProjectRepository) CreateSupplyDelivery(ctx context.Context, del *domain.SupplyDelivery) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	del.TotalCost = math.Round(del.Quantity*del.UnitPrice*100) / 100

	_, err = tx.Exec(ctx, `
		INSERT INTO supply_deliveries (
			id, project_id, item_id, request_id, delivery_date,
			doc_number, supplier_name, quantity, unit_price, total_cost, note, created_at
		) VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8, $9, $10, $11, $12)
	`,
		del.ID, del.ProjectID, del.ItemID, del.RequestID, del.DeliveryDate,
		del.DocNumber, del.SupplierName, del.Quantity, del.UnitPrice, del.TotalCost, del.Note, del.CreatedAt,
	)
	if err != nil {
		return err
	}

	if del.RequestID != nil && *del.RequestID != uuid.Nil {
		_, _ = tx.Exec(ctx, `UPDATE supply_requests SET status = 'delivered' WHERE id = $1`, *del.RequestID)
	}

	return tx.Commit(ctx)
}

func (r *PostgresProjectRepository) DeleteSupplyDelivery(ctx context.Context, delID uuid.UUID) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM supply_deliveries WHERE id = $1`, delID)
	return err
}
