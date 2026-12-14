package http

import (
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
)

type projectCRMRequest struct {
	Name                      string  `json:"name"`
	Stage                     string  `json:"stage"`
	LeadSource                string  `json:"lead_source"`
	ClientName                string  `json:"client_name"`
	ClientPhone               string  `json:"client_phone"`
	ObjectAddress             string  `json:"object_address"`
	ManagerName               string  `json:"manager_name"`
	DesignerName              string  `json:"designer_name"`
	ArchitectName             string  `json:"architect_name"`
	EstimatorName             string  `json:"estimator_name"`
	ForemanName               string  `json:"foreman_name"`
	SupplyManagerName         string  `json:"supply_manager_name"`
	ManagerCommissionPercent  float64 `json:"manager_commission_percent"`
	ManagerCommissionAmount   float64 `json:"manager_commission_amount"`
	ReferralPartnerName       string  `json:"referral_partner_name"`
	ReferralCommissionPercent float64 `json:"referral_commission_percent"`
	ReferralCommissionAmount  float64 `json:"referral_commission_amount"`
	StageNote                 string  `json:"stage_note"`
}

func (h *ProjectHandler) CreateLeadProject(c *gin.Context) {
	var req projectCRMRequest
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Name) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "project name is required"})
		return
	}
	now := time.Now().UTC()
	stage := strings.TrimSpace(req.Stage)
	if stage == "" {
		stage = "lead"
	}

	p := &domain.Project{
		ID:                        uuid.New(),
		Name:                      strings.TrimSpace(req.Name),
		ImportStatus:              "completed",
		Status:                    "draft",
		Stage:                     stage,
		LeadSource:                strings.TrimSpace(req.LeadSource),
		ClientName:                strings.TrimSpace(req.ClientName),
		ClientPhone:               strings.TrimSpace(req.ClientPhone),
		ObjectAddress:             strings.TrimSpace(req.ObjectAddress),
		ManagerName:               strings.TrimSpace(req.ManagerName),
		DesignerName:              strings.TrimSpace(req.DesignerName),
		ArchitectName:             strings.TrimSpace(req.ArchitectName),
		EstimatorName:             strings.TrimSpace(req.EstimatorName),
		ForemanName:               strings.TrimSpace(req.ForemanName),
		SupplyManagerName:         strings.TrimSpace(req.SupplyManagerName),
		ManagerCommissionPercent:  req.ManagerCommissionPercent,
		ManagerCommissionAmount:   req.ManagerCommissionAmount,
		ReferralPartnerName:       strings.TrimSpace(req.ReferralPartnerName),
		ReferralCommissionPercent: req.ReferralCommissionPercent,
		ReferralCommissionAmount:  req.ReferralCommissionAmount,
		WarrantyMonths:            12,
		StageNote:                 strings.TrimSpace(req.StageNote),
		CreatedAt:                 now,
		UpdatedAt:                 now,
	}

	if err := h.repo.CreateLeadProject(c.Request.Context(), p); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, p)
}

func (h *ProjectHandler) UpdateProjectCRM(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	var req projectCRMRequest
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Name) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "project name is required"})
		return
	}

	p := &domain.Project{
		ID:                        id,
		Name:                      strings.TrimSpace(req.Name),
		LeadSource:                strings.TrimSpace(req.LeadSource),
		ClientName:                strings.TrimSpace(req.ClientName),
		ClientPhone:               strings.TrimSpace(req.ClientPhone),
		ObjectAddress:             strings.TrimSpace(req.ObjectAddress),
		ManagerName:               strings.TrimSpace(req.ManagerName),
		DesignerName:              strings.TrimSpace(req.DesignerName),
		ArchitectName:             strings.TrimSpace(req.ArchitectName),
		EstimatorName:             strings.TrimSpace(req.EstimatorName),
		ForemanName:               strings.TrimSpace(req.ForemanName),
		SupplyManagerName:         strings.TrimSpace(req.SupplyManagerName),
		ManagerCommissionPercent:  req.ManagerCommissionPercent,
		ManagerCommissionAmount:   req.ManagerCommissionAmount,
		ReferralPartnerName:       strings.TrimSpace(req.ReferralPartnerName),
		ReferralCommissionPercent: req.ReferralCommissionPercent,
		ReferralCommissionAmount:  req.ReferralCommissionAmount,
		StageNote:                 strings.TrimSpace(req.StageNote),
	}

	if err := h.repo.UpdateProjectCRM(c.Request.Context(), p); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, p)
}

func (h *ProjectHandler) TransitionProjectStage(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	var req struct {
		ToStage        string  `json:"to_stage"`
		Reason         string  `json:"reason"`
		AuthorName     string  `json:"author_name"`
		WarrantyStart  *string `json:"warranty_start"`
		WarrantyMonths int     `json:"warranty_months"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.ToStage) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "to_stage is required"})
		return
	}
	updated, err := h.repo.TransitionProjectStage(
		c.Request.Context(), id, strings.TrimSpace(req.ToStage),
		strings.TrimSpace(req.Reason), strings.TrimSpace(req.AuthorName),
		req.WarrantyStart, req.WarrantyMonths,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, updated)
}

func (h *ProjectHandler) ListProjectStageLogs(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	logs, err := h.repo.ListProjectStageLogs(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if logs == nil {
		logs = []*domain.ProjectStageLog{}
	}
	c.JSON(http.StatusOK, logs)
}

func (h *ProjectHandler) ListProjectTasks(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	tasks, err := h.repo.ListProjectTasks(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if tasks == nil {
		tasks = []*domain.ProjectTask{}
	}
	c.JSON(http.StatusOK, tasks)
}

func (h *ProjectHandler) CreateProjectTask(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	var req domain.ProjectTask
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Title) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "task title is required"})
		return
	}
	req.ID = uuid.New()
	req.ProjectID = id
	req.Title = strings.TrimSpace(req.Title)
	if req.Status == "" {
		req.Status = "todo"
	}
	if req.Priority == "" {
		req.Priority = "normal"
	}
	req.CreatedAt = time.Now().UTC()

	if err := h.repo.CreateProjectTask(c.Request.Context(), &req); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusCreated, &req)
}

func (h *ProjectHandler) UpdateProjectTask(c *gin.Context) {
	taskID, ok := parseUUID(c, "taskId", "invalid task id")
	if !ok {
		return
	}
	var req domain.ProjectTask
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Title) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "task title is required"})
		return
	}
	req.ID = taskID
	req.Title = strings.TrimSpace(req.Title)
	if err := h.repo.UpdateProjectTask(c.Request.Context(), &req); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, &req)
}

func (h *ProjectHandler) DeleteProjectTask(c *gin.Context) {
	taskID, ok := parseUUID(c, "taskId", "invalid task id")
	if !ok {
		return
	}
	if err := h.repo.DeleteProjectTask(c.Request.Context(), taskID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *ProjectHandler) GenerateTasksFromSchedule(c *gin.Context) {
	id, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	createdCount, err := h.repo.GenerateTasksFromSchedule(c.Request.Context(), id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"created": createdCount})
}
