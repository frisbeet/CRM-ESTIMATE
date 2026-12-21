package http

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/adapter/excel"
	"github.com/myuser/app/internal/projects/domain"
)

const uploadsBaseDir = "./uploads/projects"

func (h *ProjectHandler) UploadProjectFiles(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}

	form, err := c.MultipartForm()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid multipart form"})
		return
	}

	files := form.File["files"]
	if len(files) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "no files uploaded"})
		return
	}

	stage := strings.TrimSpace(c.PostForm("stage"))
	if stage == "" {
		stage = "lead"
	}
	category := strings.TrimSpace(c.PostForm("category"))
	if category == "" {
		category = "other"
	}

		versionStatus := strings.TrimSpace(c.PostForm("version_status"))
	if versionStatus == "" {
		versionStatus = "draft"
	}


	
	comment := strings.TrimSpace(c.PostForm("comment"))

	projectDir := filepath.Join(uploadsBaseDir, projectID.String())
	if err := os.MkdirAll(projectDir, 0o755); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create upload dir"})
		return
	}

	var uploaded []*domain.ProjectFile
	for _, fh := range files {
		fileID := uuid.New()
		safeName := filepath.Base(fh.Filename)
		storedPath := filepath.Join(projectDir, fmt.Sprintf("%s_%s", fileID.String(), safeName))

		if err := c.SaveUploadedFile(fh, storedPath); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}

		ct := fh.Header.Get("Content-Type")
		if ct == "" {
			ct = "application/octet-stream"
		}

		pf := &domain.ProjectFile{
			ID:            fileID,
			ProjectID:     projectID,
			Stage:         stage,
			Category:      category,
			VersionStatus: versionStatus,
			FileName:      safeName,
			StoredPath:    storedPath,
			ContentType:   ct,
			FileSize:      fh.Size,
			Comment:       comment,
			CreatedAt:     time.Now().UTC(),
		}


		if err := h.repo.AddProjectFile(c.Request.Context(), pf); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
			return
		}
		uploaded = append(uploaded, pf)
	}

	c.JSON(http.StatusCreated, uploaded)
}

func (h *ProjectHandler) ListProjectFiles(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	list, err := h.repo.ListProjectFiles(c.Request.Context(), projectID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	if list == nil {
		list = []*domain.ProjectFile{}
	}
	c.JSON(http.StatusOK, list)
}

func (h *ProjectHandler) DownloadProjectFile(c *gin.Context) {
	fileID, ok := parseUUID(c, "fileId", "invalid file id")
	if !ok {
		return
	}
	pf, err := h.repo.GetProjectFileByID(c.Request.Context(), fileID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "file not found"})
		return
	}
	c.Header("Content-Disposition", fmt.Sprintf("inline; filename=%q", pf.FileName))
	c.File(pf.StoredPath)
}

func (h *ProjectHandler) DeleteProjectFile(c *gin.Context) {
	fileID, ok := parseUUID(c, "fileId", "invalid file id")
	if !ok {
		return
	}
	pf, err := h.repo.GetProjectFileByID(c.Request.Context(), fileID)
	if err == nil && pf.StoredPath != "" {
		_ = os.Remove(pf.StoredPath)
	}
	if err := h.repo.DeleteProjectFile(c.Request.Context(), fileID); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *ProjectHandler) ImportExcelIntoExistingProject(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}

	fh, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "excel file is required"})
		return
	}

	f, err := fh.Open()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	defer f.Close()

	parsedProject, err := excel.NewImporter().ImportFromReader(f)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Ошибка разбора Excel: %v", err)})
		return
	}

	if err := h.repo.ImportSectionsIntoProject(
		c.Request.Context(),
		projectID,
		parsedProject.Sections,
		parsedProject.WorkCoeff,
		parsedProject.MaterialCoeff,
	); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	updatedProject, err := h.repo.GetProjectByID(c.Request.Context(), projectID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, updatedProject)
}

func (h *ProjectHandler) UpdateProjectFileStatus(c *gin.Context) {
	fileID, ok := parseUUID(c, "fileId", "invalid file id")
	if !ok {
		return
	}
	var req struct {
		VersionStatus string `json:"version_status"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.VersionStatus) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "version_status is required"})
		return
	}
	if err := h.repo.UpdateProjectFileStatus(c.Request.Context(), fileID, strings.TrimSpace(req.VersionStatus)); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.Status(http.StatusOK)
}

