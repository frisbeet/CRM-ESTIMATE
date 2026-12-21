package domain

import (
	"errors"
	"math"

	"github.com/google/uuid"
)

type Item struct {
	ID                uuid.UUID  `json:"id"`
	SectionID         uuid.UUID  `json:"section_id"`
	ParentID          *uuid.UUID `json:"parent_id,omitempty"`
	Type              string     `json:"type"`
	Description       string     `json:"description"`
	Quantity          float64    `json:"quantity"`
	Unit              string     `json:"unit"`
	CostUnitPrice     float64    `json:"cost_unit_price"`
	CostTotal         float64    `json:"cost_total"`
	UnitPrice         float64    `json:"unit_price"`
	LaborCost         float64    `json:"labor_cost"`
	TotalCost         float64    `json:"total_cost"`
	ContractorID      *uuid.UUID `json:"contractor_id"`
	CompletedQuantity float64    `json:"completed_quantity"`
	IsClosed          bool       `json:"is_closed"`
	ClosedDate        *string    `json:"closed_date"`

	StartDate     *string `json:"start_date"`
	EndDate       *string `json:"end_date"`
	DurationDays  *int    `json:"duration_days"`
	WorkersCount  int     `json:"workers_count"`
	ScheduleOrder *int    `json:"schedule_order"`
	IsMilestone   bool    `json:"is_milestone"`

	Coeff            float64 `json:"coeff"`
	Note             string  `json:"note"`
	IsPercentOfWorks bool    `json:"is_percent_of_works"`

}

type ItemDependency struct {
	ID             uuid.UUID `json:"id"`
	ProjectID      uuid.UUID `json:"project_id"`
	PredecessorID  uuid.UUID `json:"predecessor_id"`
	SuccessorID    uuid.UUID `json:"successor_id"`
	DependencyType string    `json:"dependency_type"` // FS, SS
	LagDays        int       `json:"lag_days"`
}

func NewItem(
	sectionID uuid.UUID,
	itemType string,
	description string,
	quantity float64,
	unit string,
	unitPrice float64,
	laborCost float64,
	totalCost float64,
) (*Item, error) {
	if sectionID == uuid.Nil {
		return nil, errors.New("invalid section id")
	}
	if itemType == "" {
		return nil, ErrEmptyItemType
	}
	if description == "" {
		return nil, ErrEmptyDescription
	}
	if unit == "" {
		return nil, ErrInvalidUnit
	}
	if quantity <= 0 {
		return nil, ErrInvalidQuantity
	}
	if unitPrice < 0 || laborCost < 0 {
		return nil, ErrInvalidPrice
	}

	calculatedTotal := quantity*unitPrice + laborCost
	if totalCost == 0 {
		totalCost = calculatedTotal
	} else if !almostEqual(totalCost, calculatedTotal) {
		return nil, errors.New("total cost does not match calculated value")
	}

	return &Item{
		ID:          uuid.New(),
		SectionID:   sectionID,
		Type:        itemType,
		Description: description,
		Quantity:    quantity,
		Unit:        unit,
		UnitPrice:   unitPrice,
		LaborCost:   laborCost,
		TotalCost:   totalCost,
	}, nil
}

func almostEqual(a, b float64) bool {
	const epsilon = 0.01
	return math.Abs(a-b) < epsilon
}
