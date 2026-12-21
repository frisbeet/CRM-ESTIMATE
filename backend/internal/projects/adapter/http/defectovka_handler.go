package http

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

func (h *ProjectHandler) UpdateProjectCoeffs(c *gin.Context) {
	projectID, ok := parseUUID(c, "id", "invalid project id")
	if !ok {
		return
	}
	var req struct {
		WorkCoeff     float64 `json:"work_coeff"`
		MaterialCoeff float64 `json:"material_coeff"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.WorkCoeff <= 0 || req.MaterialCoeff <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Коэффициенты должны быть больше 0"})
		return
	}
	if err := h.repo.UpdateProjectCoeffs(c.Request.Context(), projectID, req.WorkCoeff, req.MaterialCoeff); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	updated, err := h.repo.GetProjectByID(c.Request.Context(), projectID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, updated)
}

func (h *ProjectHandler) UpdateItemDefectovka(c *gin.Context) {
	itemID, ok := parseUUID(c, "id", "invalid item id")
	if !ok {
		return
	}
	var req struct {
		Coeff            float64 `json:"coeff"`
		Note             string  `json:"note"`
		IsPercentOfWorks bool    `json:"is_percent_of_works"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.Coeff < 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Некорректные параметры строки дефектовки"})
		return
	}
	if err := h.repo.UpdateItemDefectovka(c.Request.Context(), itemID, req.Coeff, req.Note, req.IsPercentOfWorks); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"ok": true})
}
