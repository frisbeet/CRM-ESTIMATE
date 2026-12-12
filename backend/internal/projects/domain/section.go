package domain

import (
	"github.com/google/uuid"
)

type Section struct {
	ID        uuid.UUID `json:"id"`
	ProjectID uuid.UUID `json:"project_id"`
	Name      string    `json:"name"`
	Items     []*Item   `json:"items"`
}

func NewSection(projectID uuid.UUID, name string) (*Section, error) {
	if name == "" {
		return nil, ErrEmptySectionName
	}

	return &Section{
		ID:        uuid.New(),
		ProjectID: projectID,
		Name:      name,
		Items:     []*Item{},
	}, nil
}

func (s *Section) AddItem(item *Item) {
	s.Items = append(s.Items, item)
}
