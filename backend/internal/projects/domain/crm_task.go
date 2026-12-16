package domain

import (
	"time"

	"github.com/google/uuid"
)

type ProjectStageLog struct {
	ID         uuid.UUID `json:"id"`
	ProjectID  uuid.UUID `json:"project_id"`
	FromStage  string    `json:"from_stage"`
	ToStage    string    `json:"to_stage"`
	Reason     string    `json:"reason"`
	AuthorName string    `json:"author_name"`
	CreatedAt  time.Time `json:"created_at"`
}

type TaskChecklistItem struct {
	ID   string `json:"id"`
	Text string `json:"text"`
	Done bool   `json:"done"`
}

type ProjectTask struct {
	ID           uuid.UUID           `json:"id"`
	ProjectID    uuid.UUID           `json:"project_id"`
	SectionID    *uuid.UUID          `json:"section_id"`
	ItemID       *uuid.UUID          `json:"item_id"`
	ContractorID *uuid.UUID          `json:"contractor_id"`
	AssigneeRole string              `json:"assignee_role"`
	AssigneeName string              `json:"assignee_name"`
	Title        string              `json:"title"`
	Description  string              `json:"description"`
	Status       string              `json:"status"`   // todo, in_progress, review, done
	Priority     string              `json:"priority"` // normal, high, urgent
	DueDate      *string             `json:"due_date"` // YYYY-MM-DD
	Checklist    []TaskChecklistItem `json:"checklist"`
	Position     int                 `json:"position"`
	CreatedAt    time.Time           `json:"created_at"`
}

type ProjectFile struct {
	ID            uuid.UUID `json:"id"`
	ProjectID     uuid.UUID `json:"project_id"`
	Stage         string    `json:"stage"`
	Category      string    `json:"category"`
	VersionStatus string    `json:"version_status"`
	FileName      string    `json:"file_name"`
	StoredPath    string    `json:"-"`
	ContentType   string    `json:"content_type"`
	FileSize      int64     `json:"file_size"`
	Comment       string    `json:"comment"`
	CreatedAt     time.Time `json:"created_at"`
}

