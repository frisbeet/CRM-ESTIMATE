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
	cfg := config.Load()

	pool, err := database.NewPostgresPool(cfg.DBUrl)
	if err != nil {
		log.Fatalf("failed to connect to database: %v", err)
	}
	defer pool.Close()

	repo := postgres.NewPostgresProjectRepository(pool)
	excelImporter := excel.NewImporter()
	excelExporter := excel.NewExporter()

	importUC := usecase.NewImportExcelUsecase(repo, excelImporter)
	handler := projecthttp.NewProjectHandler(importUC, repo, excelExporter)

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

	handler.RegisterRoutes(router)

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

	<-ctx.Done()
	log.Println("✅ Server exited properly")
}
