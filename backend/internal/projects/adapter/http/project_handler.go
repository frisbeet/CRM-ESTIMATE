package http

import (
	"net/http"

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

func parseUUID(c *gin.Context, paramName, errMsg string) (uuid.UUID, bool) {
	id, err := uuid.Parse(c.Param(paramName))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": errMsg})
		return uuid.Nil, false
	}
	return id, true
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
