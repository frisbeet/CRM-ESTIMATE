package domain

import (
	"time"

	"github.com/google/uuid"
)

type Act struct {
	ID             uuid.UUID  `json:"id"`
	ProjectID      uuid.UUID  `json:"project_id"`
	ActNumber      string     `json:"act_number"`
	ActDate        string     `json:"act_date"`    // YYYY-MM-DD
	PeriodFrom     string     `json:"period_from"` // YYYY-MM-DD
	PeriodTo       string     `json:"period_to"`   // YYYY-MM-DD
	TargetType     string     `json:"target_type"` // "client" или "contractor"
	ContractorID   *uuid.UUID `json:"contractor_id"`
	ContractorName string     `json:"contractor_name,omitempty"`
	Status         string     `json:"status"` // "draft" или "signed"
	VatRate        float64    `json:"vat_rate"`
	TotalAmount    float64    `json:"total_amount"`
	VatAmount      float64    `json:"vat_amount"`
	TotalWithVat   float64    `json:"total_with_vat"`
	Note           string     `json:"note"`
	CreatedAt      time.Time  `json:"created_at"`
	Items          []*ActItem `json:"items,omitempty"`
}

type ActItem struct {
	ID             uuid.UUID `json:"id"`
	ActID          uuid.UUID `json:"act_id"`
	ItemID         uuid.UUID `json:"item_id"`
	EstimateNumber string    `json:"estimate_number"`
	ItemType       string    `json:"item_type"`
	Description    string    `json:"description"`
	Unit           string    `json:"unit"`
	Quantity       float64   `json:"quantity"`
	UnitPrice      float64   `json:"unit_price"`
	TotalCost      float64   `json:"total_cost"`
}

// ActCandidate описывает позицию, доступную для включения в новый акт за период
type ActCandidate struct {
	ItemID           uuid.UUID  `json:"item_id"`
	SectionID        uuid.UUID  `json:"section_id"`
	SectionName      string     `json:"section_name"`
	ParentWorkTitle  string     `json:"parent_work_title"`
	EstimateNumber   string     `json:"estimate_number"`
	ItemType         string     `json:"item_type"`
	Description      string     `json:"description"`
	Unit             string     `json:"unit"`
	ContractorID     *uuid.UUID `json:"contractor_id"`
	PlanQuantity     float64    `json:"plan_quantity"`
	CompletedInRange float64    `json:"completed_in_range"` // Выполнено в выбранном периоде
	CompletedTotal   float64    `json:"completed_total"`    // Выполнено всего на конец периода
	AlreadyActed     float64    `json:"already_acted"`      // Уже включено в предыдущие акты этого контура
	AvailableQty     float64    `json:"available_qty"`      // Остаток к актированию (вкл. переходящие хвосты)
	UnitPrice        float64    `json:"unit_price"`         // Цена для заказчика или себестоимость для подрядчика
	AvailableTotal   float64    `json:"available_total"`
}
