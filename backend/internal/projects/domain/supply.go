package domain

import (
	"time"

	"github.com/google/uuid"
)

type SupplyRequest struct {
	ID            uuid.UUID `json:"id"`
	ProjectID     uuid.UUID `json:"project_id"`
	ItemID        uuid.UUID `json:"item_id"`
	SupplierName  string    `json:"supplier_name"`
	NeededByDate  *string   `json:"needed_by_date"` // YYYY-MM-DD
	OrderedQty    float64   `json:"ordered_qty"`
	FactUnitPrice float64   `json:"fact_unit_price"`
	Status        string    `json:"status"` // planned, ordered, in_transit, delivered
	Note          string    `json:"note"`
	CreatedAt     time.Time `json:"created_at"`
}

type SupplyDelivery struct {
	ID           uuid.UUID  `json:"id"`
	ProjectID    uuid.UUID  `json:"project_id"`
	ItemID       uuid.UUID  `json:"item_id"`
	RequestID    *uuid.UUID `json:"request_id,omitempty"`
	DeliveryDate string     `json:"delivery_date"` // YYYY-MM-DD
	DocNumber    string     `json:"doc_number"`
	SupplierName string     `json:"supplier_name"`
	Quantity     float64    `json:"quantity"`
	UnitPrice    float64    `json:"unit_price"`
	TotalCost    float64    `json:"total_cost"`
	Note         string     `json:"note"`
	CreatedAt    time.Time  `json:"created_at"`
}

// SupplyItemOverview объединяет план сметы, срок из графика, заказы, поставки и фактический расход
type SupplyItemOverview struct {
	ItemID          uuid.UUID `json:"item_id"`
	SectionID       uuid.UUID `json:"section_id"`
	SectionName     string    `json:"section_name"`
	ParentWorkID    uuid.UUID `json:"parent_work_id"`
	ParentWorkTitle string    `json:"parent_work_title"`
	WorkStartDate   *string   `json:"work_start_date"` // Срок потребности из Ганта
	EstimateNumber  string    `json:"estimate_number"`
	ItemType        string    `json:"item_type"` // Материал, Механизм и т.д.
	Description     string    `json:"description"`
	Unit            string    `json:"unit"`

	PlanQty       float64 `json:"plan_qty"`
	PlanUnitPrice float64 `json:"plan_unit_price"`
	PlanTotalCost float64 `json:"plan_total_cost"`

	OrderedQty       float64 `json:"ordered_qty"`         // Всего заказано
	DeliveredQty     float64 `json:"delivered_qty"`       // Фактически завезено на объект
	DeliveredCost    float64 `json:"delivered_cost"`      // Фактическая сумма закупки
	FactAvgUnitPrice float64 `json:"fact_avg_unit_price"` // Средняя цена закупки
	ConsumedQty      float64 `json:"consumed_qty"`        // Израсходовано в дело (из Прогресса)
	StockBalanceQty  float64 `json:"stock_balance_qty"`   // Остаток на складе объекта (Поставлено - Израсходовано)
	QtyVariance      float64 `json:"qty_variance"`        // Отклонение расхода от плана (План - Расход; <0 = перерасход)
	BudgetVariance   float64 `json:"budget_variance"`     // Экономия (>0) или Перерасход (<0) в рублях
}
