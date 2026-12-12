package http

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

type sectionNameRequest struct {
	Name string `json:"name"`
}

type reorderRequest struct {
	IDs []uuid.UUID `json:"ids"`
}

type batchMarkupRequest struct {
	IDs     []uuid.UUID `json:"ids"`
	Percent float64     `json:"percent"`
}

type updateItemRequest struct {
	Type          string  `json:"type"`
	Description   string  `json:"description"`
	Quantity      float64 `json:"quantity"`
	Unit          string  `json:"unit"`
	CostUnitPrice float64 `json:"cost_unit_price"`
	UnitPrice     float64 `json:"unit_price"`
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
	parentID, ok := parseUUID(c, "id", "invalid parent item id")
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

func (h *ProjectHandler) DuplicateItem(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid item id")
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
	var req reorderRequest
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
