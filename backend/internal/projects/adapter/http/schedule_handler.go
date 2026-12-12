package http

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

func (h *ProjectHandler) UpdateItemSchedule(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid item id")
	if !ok {
		return
	}

	var req struct {
		StartDate     *string `json:"start_date"`
		EndDate       *string `json:"end_date"`
		DurationDays  *int    `json:"duration_days"`
		WorkersCount  int     `json:"workers_count"`
		ScheduleOrder *int    `json:"schedule_order"`
		IsMilestone   bool    `json:"is_milestone"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if req.WorkersCount <= 0 {
		req.WorkersCount = 1
	}

	if req.StartDate != nil && *req.StartDate != "" && req.DurationDays != nil && *req.DurationDays > 0 {
		if start, err := time.Parse("2006-01-02", *req.StartDate); err == nil {
			endStr := start.AddDate(0, 0, *req.DurationDays-1).Format("2006-01-02")
			req.EndDate = &endStr
		}
	}

	item := &domain.Item{
		ID:            id,
		StartDate:     req.StartDate,
		EndDate:       req.EndDate,
		DurationDays:  req.DurationDays,
		WorkersCount:  req.WorkersCount,
		ScheduleOrder: req.ScheduleOrder,
		IsMilestone:   req.IsMilestone,
	}

	if err := h.repo.UpdateItemSchedule(c.Request.Context(), item); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, item)
}

func (h *ProjectHandler) AutoCalculateSchedule(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}

	var req struct {
		StartDate string `json:"start_date"`
	}
	_ = c.ShouldBindJSON(&req)

	startDate := strings.TrimSpace(req.StartDate)
	if startDate == "" {
		startDate = time.Now().Format("2006-01-02")
	}

	if err := h.repo.AutoCalculateSchedule(c.Request.Context(), projectID, startDate); err != nil {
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

func (h *ProjectHandler) ListItemDependencies(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}

	deps, err := h.repo.ListItemDependencies(c.Request.Context(), projectID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if deps == nil {
		deps = []*domain.ItemDependency{}
	}
	c.JSON(http.StatusOK, deps)
}

func (h *ProjectHandler) CreateItemDependency(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}

	var req struct {
		PredecessorID  uuid.UUID `json:"predecessor_id"`
		SuccessorID    uuid.UUID `json:"successor_id"`
		DependencyType string    `json:"dependency_type"`
		LagDays        int       `json:"lag_days"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.PredecessorID == uuid.Nil || req.SuccessorID == uuid.Nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "predecessor_id and successor_id are required"})
		return
	}
	if req.PredecessorID == req.SuccessorID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "item cannot depend on itself"})
		return
	}
	depType := strings.TrimSpace(req.DependencyType)
	if depType == "" {
		depType = "FS"
	}

	dep := &domain.ItemDependency{
		ID:             uuid.New(),
		ProjectID:      projectID,
		PredecessorID:  req.PredecessorID,
		SuccessorID:    req.SuccessorID,
		DependencyType: depType,
		LagDays:        req.LagDays,
	}

	if err := h.repo.CreateItemDependency(c.Request.Context(), dep); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, dep)
}

func (h *ProjectHandler) DeleteItemDependency(c *gin.Context) {
	depID, ok := parseUUID(c, "depId", "invalid dependency id")
	if !ok {
		return
	}

	if err := h.repo.DeleteItemDependency(c.Request.Context(), depID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.Status(http.StatusNoContent)
}
