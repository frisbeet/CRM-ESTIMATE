package domain

import (
	"time"

	"github.com/google/uuid"
)

type CatalogChild struct {
	Type          string  `json:"type"`
	Description   string  `json:"description"`
	Quantity      float64 `json:"quantity"`
	Unit          string  `json:"unit"`
	CostUnitPrice float64 `json:"cost_unit_price"`
	UnitPrice     float64 `json:"unit_price"`
}

type CatalogItem struct {
	ID            uuid.UUID      `json:"id"`
	Type          string         `json:"type"`
	Description   string         `json:"description"`
	Unit          string         `json:"unit"`
	CostUnitPrice float64        `json:"cost_unit_price"`
	UnitPrice     float64        `json:"unit_price"`
	Children      []CatalogChild `json:"children"`
	CreatedAt     time.Time      `json:"created_at"`
}
