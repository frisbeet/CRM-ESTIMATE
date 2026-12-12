package http

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

func (h *ProjectHandler) UpdateItemProgress(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid item id")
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
	itemID, ok := parseUUID(c, "id", "invalid item id")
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
