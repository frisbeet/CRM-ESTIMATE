package http

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

func (h *ProjectHandler) ListActs(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	acts, err := h.repo.ListActs(c.Request.Context(), projectID, c.Query("target_type"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if acts == nil {
		acts = []*domain.Act{}
	}
	c.JSON(http.StatusOK, acts)
}

func (h *ProjectHandler) GetAct(c *gin.Context) {
	actID, ok := parseUUID(c, "actId", "invalid act id")
	if !ok {
		return
	}
	act, err := h.repo.GetActByID(c.Request.Context(), actID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, act)
}

func (h *ProjectHandler) ListActCandidates(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	targetType := c.DefaultQuery("target_type", "client")
	periodFrom := c.DefaultQuery("period_from", "2000-01-01")
	periodTo := c.DefaultQuery("period_to", time.Now().Format("2006-01-02"))

	var contractorID *uuid.UUID
	if rawCid := strings.TrimSpace(c.Query("contractor_id")); rawCid != "" {
		if parsed, err := uuid.Parse(rawCid); err == nil {
			contractorID = &parsed
		}
	}

	candidates, err := h.repo.ListActCandidates(c.Request.Context(), projectID, targetType, contractorID, periodFrom, periodTo)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if candidates == nil {
		candidates = []*domain.ActCandidate{}
	}
	c.JSON(http.StatusOK, candidates)
}

func (h *ProjectHandler) CreateAct(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	var req struct {
		ActNumber    string            `json:"act_number"`
		ActDate      string            `json:"act_date"`
		PeriodFrom   string            `json:"period_from"`
		PeriodTo     string            `json:"period_to"`
		TargetType   string            `json:"target_type"`
		ContractorID *uuid.UUID        `json:"contractor_id"`
		VatRate      float64           `json:"vat_rate"`
		Note         string            `json:"note"`
		Items        []*domain.ActItem `json:"items"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.Items) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "at least one item is required"})
		return
	}
	actNum := strings.TrimSpace(req.ActNumber)
	if actNum == "" {
		actNum = "КС-2 №1"
	}
	today := time.Now().Format("2006-01-02")
	if req.ActDate == "" {
		req.ActDate = today
	}
	if req.PeriodFrom == "" {
		req.PeriodFrom = today
	}
	if req.PeriodTo == "" {
		req.PeriodTo = today
	}

	act := &domain.Act{
		ID:           uuid.New(),
		ProjectID:    projectID,
		ActNumber:    actNum,
		ActDate:      req.ActDate,
		PeriodFrom:   req.PeriodFrom,
		PeriodTo:     req.PeriodTo,
		TargetType:   req.TargetType,
		ContractorID: req.ContractorID,
		Status:       "draft",
		VatRate:      req.VatRate,
		Note:         strings.TrimSpace(req.Note),
		CreatedAt:    time.Now().UTC(),
		Items:        req.Items,
	}

	if err := h.repo.CreateAct(c.Request.Context(), act); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, act)
}

func (h *ProjectHandler) RemoveActItem(c *gin.Context) {
	actID, ok := parseUUID(c, "actId", "invalid act id")
	if !ok {
		return
	}
	actItemID, ok := parseUUID(c, "actItemId", "invalid act item id")
	if !ok {
		return
	}
	updated, err := h.repo.RemoveActItem(c.Request.Context(), actID, actItemID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, updated)
}

func (h *ProjectHandler) UpdateActItemQuantity(c *gin.Context) {
	actID, ok := parseUUID(c, "actId", "invalid act id")
	if !ok {
		return
	}
	actItemID, ok := parseUUID(c, "actItemId", "invalid act item id")
	if !ok {
		return
	}
	var req struct {
		Quantity float64 `json:"quantity"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.Quantity <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "quantity must be greater than 0"})
		return
	}
	updated, err := h.repo.UpdateActItemQuantity(c.Request.Context(), actID, actItemID, req.Quantity)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, updated)
}

func (h *ProjectHandler) UpdateActStatus(c *gin.Context) {
	actID, ok := parseUUID(c, "actId", "invalid act id")
	if !ok {
		return
	}
	var req struct {
		Status string `json:"status"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || (req.Status != "draft" && req.Status != "signed") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "status must be 'draft' or 'signed'"})
		return
	}
	if err := h.repo.UpdateActStatus(c.Request.Context(), actID, req.Status); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *ProjectHandler) DeleteAct(c *gin.Context) {
	actID, ok := parseUUID(c, "actId", "invalid act id")
	if !ok {
		return
	}
	if err := h.repo.DeleteAct(c.Request.Context(), actID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}
