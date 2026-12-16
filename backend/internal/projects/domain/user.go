package domain

import (
	"time"

	"github.com/google/uuid"
)

type User struct {
	ID           uuid.UUID `json:"id"`
	FullName     string    `json:"full_name"`
	Login        string    `json:"login"`
	Phone        string    `json:"phone"`
	Role         string    `json:"role"` // admin, manager, designer, architect, estimator, foreman, supply
	PasswordHash string    `json:"-"`
	IsActive     bool      `json:"is_active"`
	CreatedAt    time.Time `json:"created_at"`
}

// MyTaskItem — задача сотрудника с названием объекта для сводной доски «Мои задачи»
type MyTaskItem struct {
	ProjectTask
	ProjectName  string `json:"project_name"`
	ProjectStage string `json:"project_stage"`
}
