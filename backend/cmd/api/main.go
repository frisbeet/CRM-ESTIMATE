package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/myuser/app/internal/projects/adapter/excel"
	projecthttp "github.com/myuser/app/internal/projects/adapter/http"
	"github.com/myuser/app/internal/projects/adapter/postgres"
	"github.com/myuser/app/internal/projects/usecase"
	"github.com/myuser/app/internal/shared/config"
	"github.com/myuser/app/internal/shared/database"

	"github.com/gin-gonic/gin"
)

func main() {
	// 1️⃣ Загружаем конфигурацию
	cfg := config.Load()

	// 2️⃣ Подключаем PostgreSQL
	pool, err := database.NewPostgresPool(cfg.DBUrl)
	if err != nil {
		log.Fatalf("failed to connect to database: %v", err)
	}
	defer pool.Close()

	// 3️⃣ Инициализируем зависимости
	repo := postgres.NewPostgresProjectRepository(pool)
	excelImporter := excel.NewImporter()
	excelExporter := excel.NewExporter()

	importUC := usecase.NewImportExcelUsecase(repo, excelImporter)
	handler := projecthttp.NewProjectHandler(importUC, repo, excelExporter)

	// 4️⃣ Gin router + CORS для фронтенда
	router := gin.Default()
	router.Use(func(c *gin.Context) {
		c.Writer.Header().Set("Access-Control-Allow-Origin", "*")
		c.Writer.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	})

	router.GET("/projects", handler.ListProjects)
	router.GET("/projects/:id", handler.GetProject)
	router.GET("/projects/:id/export-excel", handler.ExportExcel)
	router.DELETE("/projects/:id", handler.DeleteProject)
	router.POST("/projects/import-excel", handler.ImportExcel)

	router.POST("/projects/:id/sections", handler.CreateSection)
	router.PUT("/sections/:sectionId", handler.UpdateSection)
	router.DELETE("/sections/:sectionId", handler.DeleteSection)
	router.PUT("/projects/:id/sections/reorder", handler.ReorderSections)

	router.POST("/sections/:sectionId/items", handler.CreateItem)
	router.POST("/items/:itemId/subitems", handler.CreateSubItem)
	router.PUT("/items/:id", handler.UpdateItem)
	router.DELETE("/items/:id", handler.DeleteItem)
	router.PUT("/sections/:sectionId/items/reorder", handler.ReorderItems)

	router.POST("/projects/:id/markup", handler.ApplyProjectMarkup)
	router.POST("/sections/:sectionId/markup", handler.ApplySectionMarkup)

	router.POST("/items/batch-markup", handler.ApplyItemsMarkup)
	router.POST("/items/batch-delete", handler.DeleteItems)

	router.POST("/sections/:sectionId/duplicate", handler.DuplicateSection)
	router.POST("/items/:itemId/duplicate", handler.DuplicateItem)

	router.PUT("/projects/:id/vat", handler.UpdateProjectVat)

	router.GET("/catalog", handler.ListCatalog)
	router.POST("/items/:itemId/save-to-catalog", handler.SaveItemToCatalog)
	router.DELETE("/catalog/:catalogId", handler.DeleteCatalogItem)
	router.POST("/sections/:sectionId/insert-from-catalog", handler.InsertCatalogItemToSection)

	router.GET("/contractors", handler.ListContractors)
	router.POST("/contractors", handler.CreateContractor)
	router.DELETE("/contractors/:id", handler.DeleteContractor)
	router.PUT("/items/:id/progress", handler.UpdateItemProgress)

	router.PUT("/contractors/:id", handler.UpdateContractor)
	router.POST("/items/batch-contractor", handler.AssignContractorToItems)

	router.GET("/items/:id/progress-logs", handler.ListItemProgress)
	router.POST("/items/:itemId/progress-logs", handler.AddItemProgressEntry)
	router.DELETE("/progress-logs/:logId", handler.DeleteItemProgressEntry)
	router.PUT("/items/:id/close", handler.SetItemClosed)
	router.PUT("/projects/:id/status", handler.UpdateProjectStatus)

	// 5️⃣ Graceful shutdown
	go func() {
		log.Printf("🚀 Server started on :%s\n", cfg.Port)
		if err := router.Run(":" + cfg.Port); err != nil {
			log.Fatalf("failed to start server: %v", err)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Println("🛑 Shutting down server...")

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	pool.Close()

	<-ctx.Done()
	log.Println("✅ Server exited properly")
}
