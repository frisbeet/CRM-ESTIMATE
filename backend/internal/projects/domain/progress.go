package domain

import (
	"time"

	"github.com/google/uuid"
)

type ProgressEntry struct {
	ID        uuid.UUID `json:"id"`
	ItemID    uuid.UUID `json:"item_id"`
	WorkDate  string    `json:"work_date"` // формат YYYY-MM-DD
	Quantity  float64   `json:"quantity"`
	Note      string    `json:"note"`
	CreatedAt time.Time `json:"created_at"`
}
