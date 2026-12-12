package http

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

type contractorPayload struct {
	Name                 string `json:"name"`
	LegalName            string `json:"legal_name"`
	INN                  string `json:"inn"`
	KPP                  string `json:"kpp"`
	OGRN                 string `json:"ogrn"`
	LegalAddress         string `json:"legal_address"`
	BankName             string `json:"bank_name"`
	BIK                  string `json:"bik"`
	CheckingAccount      string `json:"checking_account"`
	CorrespondentAccount string `json:"correspondent_account"`
	DirectorName         string `json:"director_name"`
	DirectorPosition     string `json:"director_position"`
	Phone                string `json:"phone"`
	Specialty            string `json:"specialty"`
}

func (h *ProjectHandler) ListCatalog(c *gin.Context) {
	items, err := h.repo.ListCatalogItems(c.Request.Context(), c.Query("q"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if items == nil {
		items = []*domain.CatalogItem{}
	}
	c.JSON(http.StatusOK, items)
}

func (h *ProjectHandler) SaveItemToCatalog(c *gin.Context) {
	itemID, ok := parseUUID(c, "id", "invalid item id")
	if !ok {
		return
	}
	cat, err := h.repo.SaveItemToCatalog(c.Request.Context(), itemID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, cat)
}

func (h *ProjectHandler) DeleteCatalogItem(c *gin.Context) {
	id, ok := parseUUID(c, "catalogId", "invalid catalog id")
	if !ok {
		return
	}
	if err := h.repo.DeleteCatalogItem(c.Request.Context(), id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *ProjectHandler) InsertCatalogItemToSection(c *gin.Context) {
	sectionID, ok := parseUUID(c, "sectionId", "invalid section id")
	if !ok {
		return
	}
	var req struct {
		CatalogID uuid.UUID  `json:"catalog_id"`
		ParentID  *uuid.UUID `json:"parent_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.CatalogID == uuid.Nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "catalog_id is required"})
		return
	}
	created, err := h.repo.InsertCatalogItemToSection(c.Request.Context(), sectionID, req.CatalogID, req.ParentID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, created)
}

func (h *ProjectHandler) ListContractors(c *gin.Context) {
	list, err := h.repo.ListContractors(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if list == nil {
		list = []*domain.Contractor{}
	}
	c.JSON(http.StatusOK, list)
}

func (h *ProjectHandler) CreateContractor(c *gin.Context) {
	var req contractorPayload
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Name) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "contractor name is required"})
		return
	}
	dirPos := strings.TrimSpace(req.DirectorPosition)
	if dirPos == "" {
		dirPos = "Генеральный директор"
	}
	contractor := &domain.Contractor{
		ID:                   uuid.New(),
		Name:                 strings.TrimSpace(req.Name),
		LegalName:            strings.TrimSpace(req.LegalName),
		INN:                  strings.TrimSpace(req.INN),
		KPP:                  strings.TrimSpace(req.KPP),
		OGRN:                 strings.TrimSpace(req.OGRN),
		LegalAddress:         strings.TrimSpace(req.LegalAddress),
		BankName:             strings.TrimSpace(req.BankName),
		BIK:                  strings.TrimSpace(req.BIK),
		CheckingAccount:      strings.TrimSpace(req.CheckingAccount),
		CorrespondentAccount: strings.TrimSpace(req.CorrespondentAccount),
		DirectorName:         strings.TrimSpace(req.DirectorName),
		DirectorPosition:     dirPos,
		Phone:                strings.TrimSpace(req.Phone),
		Specialty:            strings.TrimSpace(req.Specialty),
		CreatedAt:            time.Now().UTC(),
	}
	if err := h.repo.CreateContractor(c.Request.Context(), contractor); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, contractor)
}

func (h *ProjectHandler) UpdateContractor(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid contractor id")
	if !ok {
		return
	}
	var req contractorPayload
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Name) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "contractor name is required"})
		return
	}
	contractor := &domain.Contractor{
		ID:                   id,
		Name:                 strings.TrimSpace(req.Name),
		LegalName:            strings.TrimSpace(req.LegalName),
		INN:                  strings.TrimSpace(req.INN),
		KPP:                  strings.TrimSpace(req.KPP),
		OGRN:                 strings.TrimSpace(req.OGRN),
		LegalAddress:         strings.TrimSpace(req.LegalAddress),
		BankName:             strings.TrimSpace(req.BankName),
		BIK:                  strings.TrimSpace(req.BIK),
		CheckingAccount:      strings.TrimSpace(req.CheckingAccount),
		CorrespondentAccount: strings.TrimSpace(req.CorrespondentAccount),
		DirectorName:         strings.TrimSpace(req.DirectorName),
		DirectorPosition:     strings.TrimSpace(req.DirectorPosition),
		Phone:                strings.TrimSpace(req.Phone),
		Specialty:            strings.TrimSpace(req.Specialty),
	}
	if err := h.repo.UpdateContractor(c.Request.Context(), contractor); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, contractor)
}

func (h *ProjectHandler) DeleteContractor(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid contractor id")
	if !ok {
		return
	}
	if err := h.repo.DeleteContractor(c.Request.Context(), id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *ProjectHandler) AssignContractorToItems(c *gin.Context) {
	var req struct {
		IDs          []uuid.UUID `json:"ids"`
		ContractorID *uuid.UUID  `json:"contractor_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ids list is required"})
		return
	}
	if err := h.repo.AssignContractorToItems(c.Request.Context(), req.IDs, req.ContractorID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}
