package http

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

func (h *ProjectHandler) GetProjectSupplyOverview(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	items, err := h.repo.GetProjectSupplyOverview(c.Request.Context(), projectID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if items == nil {
		items = []*domain.SupplyItemOverview{}
	}
	c.JSON(http.StatusOK, items)
}

func (h *ProjectHandler) ListSupplyRequests(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	list, err := h.repo.ListSupplyRequests(c.Request.Context(), projectID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if list == nil {
		list = []*domain.SupplyRequest{}
	}
	c.JSON(http.StatusOK, list)
}

func (h *ProjectHandler) CreateSupplyRequest(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	var req struct {
		ItemID        uuid.UUID `json:"item_id"`
		SupplierName  string    `json:"supplier_name"`
		NeededByDate  *string   `json:"needed_by_date"`
		OrderedQty    float64   `json:"ordered_qty"`
		FactUnitPrice float64   `json:"fact_unit_price"`
		Status        string    `json:"status"`
		Note          string    `json:"note"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.ItemID == uuid.Nil || req.OrderedQty <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "item_id and ordered_qty > 0 are required"})
		return
	}
	status := strings.TrimSpace(req.Status)
	if status == "" {
		status = "ordered"
	}

	entity := &domain.SupplyRequest{
		ID:            uuid.New(),
		ProjectID:     projectID,
		ItemID:        req.ItemID,
		SupplierName:  strings.TrimSpace(req.SupplierName),
		NeededByDate:  req.NeededByDate,
		OrderedQty:    req.OrderedQty,
		FactUnitPrice: req.FactUnitPrice,
		Status:        status,
		Note:          strings.TrimSpace(req.Note),
		CreatedAt:     time.Now().UTC(),
	}

	if err := h.repo.CreateSupplyRequest(c.Request.Context(), entity); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, entity)
}

func (h *ProjectHandler) UpdateSupplyRequestStatus(c *gin.Context) {
	reqID, ok := parseUUID(c, "reqId", "invalid request id")
	if !ok {
		return
	}
	var req struct {
		Status string `json:"status"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Status) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "status is required"})
		return
	}
	if err := h.repo.UpdateSupplyRequestStatus(c.Request.Context(), reqID, req.Status); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *ProjectHandler) DeleteSupplyRequest(c *gin.Context) {
	reqID, ok := parseUUID(c, "reqId", "invalid request id")
	if !ok {
		return
	}
	if err := h.repo.DeleteSupplyRequest(c.Request.Context(), reqID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *ProjectHandler) ListSupplyDeliveries(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	var itemID *uuid.UUID
	if raw := strings.TrimSpace(c.Query("item_id")); raw != "" {
		if parsed, err := uuid.Parse(raw); err == nil {
			itemID = &parsed
		}
	}
	list, err := h.repo.ListSupplyDeliveries(c.Request.Context(), projectID, itemID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if list == nil {
		list = []*domain.SupplyDelivery{}
	}
	c.JSON(http.StatusOK, list)
}

func (h *ProjectHandler) CreateSupplyDelivery(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	var req struct {
		ItemID       uuid.UUID  `json:"item_id"`
		RequestID    *uuid.UUID `json:"request_id"`
		DeliveryDate string     `json:"delivery_date"`
		DocNumber    string     `json:"doc_number"`
		SupplierName string     `json:"supplier_name"`
		Quantity     float64    `json:"quantity"`
		UnitPrice    float64    `json:"unit_price"`
		Note         string     `json:"note"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.ItemID == uuid.Nil || req.Quantity <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "item_id and quantity > 0 are required"})
		return
	}
	delDate := strings.TrimSpace(req.DeliveryDate)
	if delDate == "" {
		delDate = time.Now().Format("2006-01-02")
	}

	del := &domain.SupplyDelivery{
		ID:           uuid.New(),
		ProjectID:    projectID,
		ItemID:       req.ItemID,
		RequestID:    req.RequestID,
		DeliveryDate: delDate,
		DocNumber:    strings.TrimSpace(req.DocNumber),
		SupplierName: strings.TrimSpace(req.SupplierName),
		Quantity:     req.Quantity,
		UnitPrice:    req.UnitPrice,
		Note:         strings.TrimSpace(req.Note),
		CreatedAt:    time.Now().UTC(),
	}

	if err := h.repo.CreateSupplyDelivery(c.Request.Context(), del); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, del)
}

func (h *ProjectHandler) DeleteSupplyDelivery(c *gin.Context) {
	delID, ok := parseUUID(c, "delId", "invalid delivery id")
	if !ok {
		return
	}
	if err := h.repo.DeleteSupplyDelivery(c.Request.Context(), delID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}
