package domain

import (
	"time"

	"github.com/google/uuid"
)

type Contractor struct {
	ID                   uuid.UUID `json:"id"`
	Name                 string    `json:"name"`
	LegalName            string    `json:"legal_name"`
	INN                  string    `json:"inn"`
	KPP                  string    `json:"kpp"`
	OGRN                 string    `json:"ogrn"`
	LegalAddress         string    `json:"legal_address"`
	BankName             string    `json:"bank_name"`
	BIK                  string    `json:"bik"`
	CheckingAccount      string    `json:"checking_account"`
	CorrespondentAccount string    `json:"correspondent_account"`
	DirectorName         string    `json:"director_name"`
	DirectorPosition     string    `json:"director_position"`
	Phone                string    `json:"phone"`
	Specialty            string    `json:"specialty"`
	CreatedAt            time.Time `json:"created_at"`
}
