package domain

import (
	"path/filepath"
	"strings"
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

	// CRM-воронка и участники цепочки
	Stage             string `json:"stage"`
	LeadSource        string `json:"lead_source"`
	ClientName        string `json:"client_name"`
	ClientPhone       string `json:"client_phone"`
	ObjectAddress     string `json:"object_address"`
	ManagerName       string `json:"manager_name"`
	DesignerName      string `json:"designer_name"`
	ArchitectName     string `json:"architect_name"`
	EstimatorName     string `json:"estimator_name"`
	ForemanName       string `json:"foreman_name"`
	SupplyManagerName string `json:"supply_manager_name"`

	// Комиссии и агентские расходы по объекту
	ManagerCommissionPercent  float64 `json:"manager_commission_percent"`
	ManagerCommissionAmount   float64 `json:"manager_commission_amount"`
	ReferralPartnerName       string  `json:"referral_partner_name"`
	ReferralCommissionPercent float64 `json:"referral_commission_percent"`
	ReferralCommissionAmount  float64 `json:"referral_commission_amount"`

	// Гарантийный период после сдачи объекта
	WarrantyStartDate *string `json:"warranty_start_date"`
	WarrantyMonths    int     `json:"warranty_months"`
	WarrantyEndDate   *string `json:"warranty_end_date"`
	StageNote         string  `json:"stage_note"`

	WorkCoeff     float64 `json:"work_coeff"`
	MaterialCoeff float64 `json:"material_coeff"`

}

func NewProjectFromFile(fileName string) *Project {
	name := strings.TrimSuffix(fileName, filepath.Ext(fileName))
	now := time.Now().UTC()

	return &Project{
		ID:             uuid.New(),
		Name:           name,
		SourceFileName: fileName,
		ImportStatus:   "processing",
		Status:         "draft",
		Stage:          "estimation",
		WarrantyMonths: 12,
		CreatedAt:      now,
		UpdatedAt:      now,
	}
}

func (p *Project) AddSection(sec *Section) {
	p.Sections = append(p.Sections, sec)
}
