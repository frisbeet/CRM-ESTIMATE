package domain

import (
	"errors"
	"time"

	"github.com/google/uuid"
)

type Project struct {
	ID             uuid.UUID  `json:"id"`
	Name           string     `json:"name"`
	SourceFileName string     `json:"source_file_name"`
	ImportStatus   string     `json:"import_status"`
	Status         string     `json:"status"`
	VatRate        float64    `json:"vat_rate"`
	CreatedAt      time.Time  `json:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at"`
	Sections       []*Section `json:"sections,omitempty"`
}

func NewProjectFromFile(filename string) *Project {
	now := time.Now()

	return &Project{
		ID:             uuid.New(),
		Name:           filename,
		ImportStatus:   "processing",
		SourceFileName: filename,
		Sections:       []*Section{},
		CreatedAt:      now,
		UpdatedAt:      now,
	}
}

func (p *Project) ChangeStatus(status string) error {
	if status == "" {
		return errors.New("status cannot be empty")
	}

	p.ImportStatus = status
	p.UpdatedAt = time.Now()
	return nil
}

func (p *Project) AddSection(section *Section) {
	p.Sections = append(p.Sections, section)
	p.UpdatedAt = time.Now()
}
