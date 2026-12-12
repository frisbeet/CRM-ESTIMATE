package http

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
	"github.com/myuser/app/internal/projects/port"
	"github.com/myuser/app/internal/projects/usecase"
)

type ProjectHandler struct {
	importUsecase *usecase.ImportExcelUsecase
	repo          port.ProjectRepository
	exporter      port.ExcelExporter
}

func NewProjectHandler(
	uc *usecase.ImportExcelUsecase,
	repo port.ProjectRepository,
	exporter port.ExcelExporter,
) *ProjectHandler {
	return &ProjectHandler{
		importUsecase: uc,
		repo:          repo,
		exporter:      exporter,
	}
}

func (h *ProjectHandler) ListProjects(c *gin.Context) {
	projects, err := h.repo.ListProjects(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	if projects == nil {
		projects = []*domain.Project{}
	}

	c.JSON(http.StatusOK, projects)
}

func (h *ProjectHandler) ImportExcel(c *gin.Context) {
	file, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "file is required"})
		return
	}

	src, err := file.Open()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "cannot open file"})
		return
	}
	defer src.Close()

	project := domain.NewProjectFromFile(file.Filename)

	if err := h.importUsecase.Import(c.Request.Context(), src, project); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"id":     project.ID,
		"name":   project.Name,
		"status": "completed",
	})
}

func (h *ProjectHandler) GetProject(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}

	project, err := h.repo.GetProjectByID(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, project)
}

func (h *ProjectHandler) DeleteProject(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}

	if err := h.repo.DeleteProject(c.Request.Context(), id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.Status(http.StatusNoContent)
}

type updateItemRequest struct {
	Type          string  `json:"type"`
	Description   string  `json:"description"`
	Quantity      float64 `json:"quantity"`
	Unit          string  `json:"unit"`
	CostUnitPrice float64 `json:"cost_unit_price"`
	UnitPrice     float64 `json:"unit_price"`
}

func (h *ProjectHandler) UpdateItem(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid item id")
	if !ok {
		return
	}

	var req updateItemRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if req.Quantity <= 0 || req.CostUnitPrice < 0 || req.UnitPrice < 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid quantity or price"})
		return
	}

	item := &domain.Item{
		ID:            id,
		Type:          req.Type,
		Description:   req.Description,
		Quantity:      req.Quantity,
		Unit:          req.Unit,
		CostUnitPrice: req.CostUnitPrice,
		CostTotal:     req.Quantity * req.CostUnitPrice,
		UnitPrice:     req.UnitPrice,
		TotalCost:     req.Quantity * req.UnitPrice,
	}

	if err := h.repo.UpdateItem(c.Request.Context(), item); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, item)
}

func (h *ProjectHandler) CreateItem(c *gin.Context) {
	sectionID, ok := parseUUID(c, "sectionId", "invalid section id")
	if !ok {
		return
	}

	item := &domain.Item{
		ID:          uuid.New(),
		SectionID:   sectionID,
		ParentID:    nil,
		Type:        "Работа",
		Description: "Новая работа",
		Quantity:    1,
		Unit:        "шт.",
	}

	if err := h.repo.CreateItem(c.Request.Context(), item); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, item)
}

func (h *ProjectHandler) CreateSubItem(c *gin.Context) {
	parentID, ok := parseUUID(c, "itemId", "invalid parent item id")
	if !ok {
		return
	}

	var req struct {
		SectionID uuid.UUID `json:"section_id"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.SectionID == uuid.Nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "section_id is required"})
		return
	}

	item := &domain.Item{
		ID:          uuid.New(),
		SectionID:   req.SectionID,
		ParentID:    &parentID,
		Type:        "Материал",
		Description: "Новый ресурс",
		Quantity:    1,
		Unit:        "шт.",
	}

	if err := h.repo.CreateItem(c.Request.Context(), item); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, item)
}

func (h *ProjectHandler) DeleteItem(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid item id")
	if !ok {
		return
	}

	if err := h.repo.DeleteItem(c.Request.Context(), id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.Status(http.StatusNoContent)
}

type sectionNameRequest struct {
	Name string `json:"name"`
}

func (h *ProjectHandler) CreateSection(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}

	var req sectionNameRequest
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Name) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "section name is required"})
		return
	}

	section := &domain.Section{
		ID:        uuid.New(),
		ProjectID: projectID,
		Name:      strings.TrimSpace(req.Name),
		Items:     []*domain.Item{},
	}

	if err := h.repo.CreateSection(c.Request.Context(), section); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, section)
}

func (h *ProjectHandler) UpdateSection(c *gin.Context) {
	id, ok := parseUUID(c, "sectionId", "invalid section id")
	if !ok {
		return
	}

	var req sectionNameRequest
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Name) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "section name is required"})
		return
	}

	trimmed := strings.TrimSpace(req.Name)
	if err := h.repo.UpdateSection(c.Request.Context(), id, trimmed); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"id": id, "name": trimmed})
}

func (h *ProjectHandler) DeleteSection(c *gin.Context) {
	id, ok := parseUUID(c, "sectionId", "invalid section id")
	if !ok {
		return
	}

	if err := h.repo.DeleteSection(c.Request.Context(), id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.Status(http.StatusNoContent)
}

func (h *ProjectHandler) ExportExcel(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}

	project, err := h.repo.GetProjectByID(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "project not found"})
		return
	}

	buf, err := h.exporter.ExportToBuffer(project)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.Header("Content-Description", "File Transfer")
	c.Header("Content-Disposition", `attachment; filename="smeta_export.xlsx"`)
	c.Data(http.StatusOK, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buf.Bytes())
}

type reorderRequest struct {
	IDs []uuid.UUID `json:"ids"`
}

func (h *ProjectHandler) ReorderSections(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}

	var req reorderRequest
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ids list is required"})
		return
	}

	if err := h.repo.ReorderSections(c.Request.Context(), projectID, req.IDs); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.Status(http.StatusNoContent)
}

func (h *ProjectHandler) ReorderItems(c *gin.Context) {
	sectionID, ok := parseUUID(c, "sectionId", "invalid section id")
	if !ok {
		return
	}

	var req reorderRequest
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ids list is required"})
		return
	}

	if err := h.repo.ReorderItems(c.Request.Context(), sectionID, req.IDs); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.Status(http.StatusNoContent)
}

func parseUUID(c *gin.Context, paramName, errMsg string) (uuid.UUID, bool) {
	id, err := uuid.Parse(c.Param(paramName))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errMsg})
		return uuid.Nil, false
	}
	return id, true
}

type markupRequest struct {
	Percent float64 `json:"percent"`
}

func (h *ProjectHandler) ApplyProjectMarkup(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	var req markupRequest
	if err := c.ShouldBindJSON(&req); err != nil || req.Percent < -100 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid markup percent"})
		return
	}
	if err := h.repo.ApplyProjectMarkup(c.Request.Context(), projectID, req.Percent); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	project, err := h.repo.GetProjectByID(c.Request.Context(), projectID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, project)
}

func (h *ProjectHandler) ApplySectionMarkup(c *gin.Context) {
	sectionID, ok := parseUUID(c, "sectionId", "invalid section id")
	if !ok {
		return
	}
	var req markupRequest
	if err := c.ShouldBindJSON(&req); err != nil || req.Percent < -100 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid markup percent"})
		return
	}
	if err := h.repo.ApplySectionMarkup(c.Request.Context(), sectionID, req.Percent); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}

type batchMarkupRequest struct {
	IDs     []uuid.UUID `json:"ids"`
	Percent float64     `json:"percent"`
}

func (h *ProjectHandler) ApplyItemsMarkup(c *gin.Context) {
	var req batchMarkupRequest
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 || req.Percent < -100 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid ids or percent"})
		return
	}
	if err := h.repo.ApplyItemsMarkup(c.Request.Context(), req.IDs, req.Percent); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *ProjectHandler) DeleteItems(c *gin.Context) {
	var req reorderRequest // используем уже существующую структуру { IDs []uuid.UUID }
	if err := c.ShouldBindJSON(&req); err != nil || len(req.IDs) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ids list is required"})
		return
	}
	if err := h.repo.DeleteItems(c.Request.Context(), req.IDs); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *ProjectHandler) DuplicateSection(c *gin.Context) {
	id, ok := parseUUID(c, "sectionId", "invalid section id")
	if !ok {
		return
	}
	newSec, err := h.repo.DuplicateSection(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, newSec)
}

func (h *ProjectHandler) DuplicateItem(c *gin.Context) {
	id, ok := parseUUID(c, "itemId", "invalid item id")
	if !ok {
		return
	}
	createdItems, err := h.repo.DuplicateItem(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, createdItems)
}

type vatRequest struct {
	VatRate float64 `json:"vat_rate"`
}

func (h *ProjectHandler) UpdateProjectVat(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	var req vatRequest
	if err := c.ShouldBindJSON(&req); err != nil || req.VatRate < 0 || req.VatRate > 100 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid vat rate"})
		return
	}
	if err := h.repo.UpdateProjectVat(c.Request.Context(), id, req.VatRate); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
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
	itemID, ok := parseUUID(c, "itemId", "invalid item id")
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

func (h *ProjectHandler) UpdateItemProgress(c *gin.Context) {
	id, ok := parseUUID(c, "itemId", "invalid item id")
	if !ok {
		return
	}
	var req struct {
		CompletedQuantity float64 `json:"completed_quantity"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.CompletedQuantity < 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid completed_quantity"})
		return
	}
	if err := h.repo.UpdateItemProgress(c.Request.Context(), id, req.CompletedQuantity); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *ProjectHandler) CreateContractor(c *gin.Context) {
	var req struct {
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
	var req struct {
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

func (h *ProjectHandler) ListItemProgress(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid item id")
	if !ok {
		return
	}
	logs, err := h.repo.ListItemProgress(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if logs == nil {
		logs = []*domain.ProgressEntry{}
	}
	c.JSON(http.StatusOK, logs)
}

func (h *ProjectHandler) AddItemProgressEntry(c *gin.Context) {
	itemID, ok := parseUUID(c, "itemId", "invalid item id")
	if !ok {
		return
	}
	var req struct {
		WorkDate string  `json:"work_date"`
		Quantity float64 `json:"quantity"`
		Note     string  `json:"note"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.Quantity <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "quantity must be greater than 0"})
		return
	}
	workDate := strings.TrimSpace(req.WorkDate)
	if workDate == "" {
		workDate = time.Now().Format("2006-01-02")
	}

	entry := &domain.ProgressEntry{
		ID:        uuid.New(),
		ItemID:    itemID,
		WorkDate:  workDate,
		Quantity:  req.Quantity,
		Note:      strings.TrimSpace(req.Note),
		CreatedAt: time.Now().UTC(),
	}

	newTotal, err := h.repo.AddItemProgressEntry(c.Request.Context(), entry)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, gin.H{
		"entry":              entry,
		"completed_quantity": newTotal,
	})
}

func (h *ProjectHandler) DeleteItemProgressEntry(c *gin.Context) {
	logID, ok := parseUUID(c, "logId", "invalid log id")
	if !ok {
		return
	}
	itemID, newTotal, err := h.repo.DeleteItemProgressEntry(c.Request.Context(), logID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"item_id":            itemID,
		"completed_quantity": newTotal,
	})
}

func (h *ProjectHandler) SetItemClosed(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid item id")
	if !ok {
		return
	}
	var req struct {
		IsClosed   bool    `json:"is_closed"`
		ClosedDate *string `json:"closed_date"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid payload"})
		return
	}
	if err := h.repo.SetItemClosed(c.Request.Context(), id, req.IsClosed, req.ClosedDate); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *ProjectHandler) UpdateProjectStatus(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	var req struct {
		Status string `json:"status"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || (req.Status != "draft" && req.Status != "in_progress") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "status must be 'draft' or 'in_progress'"})
		return
	}
	if err := h.repo.UpdateProjectStatus(c.Request.Context(), id, req.Status); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}
