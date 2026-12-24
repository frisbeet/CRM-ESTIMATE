package http

import "github.com/gin-gonic/gin"

// RegisterRoutes регистрирует все HTTP-маршруты домена проектов, смет, прогресса и графика работ
func (h *ProjectHandler) RegisterRoutes(router *gin.Engine) {
	// Проекты
	router.GET("/projects", h.ListProjects)
	router.GET("/projects/:id", h.GetProject)
	router.GET("/projects/:id/export-excel", h.ExportExcel)
	router.DELETE("/projects/:id", h.DeleteProject)
	router.POST("/projects/import-excel", h.ImportExcel)
	router.PUT("/projects/:id/vat", h.UpdateProjectVat)
	router.PUT("/projects/:id/status", h.UpdateProjectStatus)
	router.POST("/projects/:id/markup", h.ApplyProjectMarkup)

	// Разделы
	router.POST("/projects/:id/sections", h.CreateSection)
	router.PUT("/sections/:sectionId", h.UpdateSection)
	router.DELETE("/sections/:sectionId", h.DeleteSection)
	router.POST("/sections/:sectionId/duplicate", h.DuplicateSection)
	router.PUT("/projects/:id/sections/reorder", h.ReorderSections)
	router.POST("/sections/:sectionId/markup", h.ApplySectionMarkup)

	// Позиции и ресурсы
	router.POST("/sections/:sectionId/items", h.CreateItem)
	router.POST("/items/:id/subitems", h.CreateSubItem)
	router.PUT("/items/:id", h.UpdateItem)
	router.DELETE("/items/:id", h.DeleteItem)
	router.POST("/items/:id/duplicate", h.DuplicateItem)
	router.PUT("/sections/:sectionId/items/reorder", h.ReorderItems)
	router.POST("/items/batch-markup", h.ApplyItemsMarkup)
	router.POST("/items/batch-delete", h.DeleteItems)

	// Справочник расценок
	router.GET("/catalog", h.ListCatalog)
	router.POST("/items/:id/save-to-catalog", h.SaveItemToCatalog)
	router.DELETE("/catalog/:catalogId", h.DeleteCatalogItem)
	router.POST("/sections/:sectionId/insert-from-catalog", h.InsertCatalogItemToSection)

	// Подрядчики
	router.GET("/contractors", h.ListContractors)
	router.POST("/contractors", h.CreateContractor)
	router.PUT("/contractors/:id", h.UpdateContractor)
	router.DELETE("/contractors/:id", h.DeleteContractor)
	router.POST("/items/batch-contractor", h.AssignContractorToItems)

	// Прогресс выполнения работ
	router.PUT("/items/:id/progress", h.UpdateItemProgress)
	router.GET("/items/:id/progress-logs", h.ListItemProgress)
	router.POST("/items/:id/progress-logs", h.AddItemProgressEntry)
	router.DELETE("/progress-logs/:logId", h.DeleteItemProgressEntry)
	router.PUT("/items/:id/close", h.SetItemClosed)

	// График работ (диаграмма Ганта)
	router.PUT("/items/:id/schedule", h.UpdateItemSchedule)
	router.POST("/projects/:id/schedule/auto-calculate", h.AutoCalculateSchedule)
	router.GET("/projects/:id/dependencies", h.ListItemDependencies)
	router.POST("/projects/:id/dependencies", h.CreateItemDependency)
	router.DELETE("/dependencies/:depId", h.DeleteItemDependency)
	// Акты КС-2 и КС-3
	router.GET("/projects/:id/acts", h.ListActs)
	router.GET("/projects/:id/acts/candidates", h.ListActCandidates)
	router.POST("/projects/:id/acts", h.CreateAct)
	router.GET("/acts/:actId", h.GetAct)
	router.DELETE("/acts/:actId", h.DeleteAct)
	router.PUT("/acts/:actId/status", h.UpdateActStatus)
	router.PUT("/acts/:actId/items/:actItemId", h.UpdateActItemQuantity)
	router.DELETE("/acts/:actId/items/:actItemId", h.RemoveActItem)

	// Снабжение и склад
	router.GET("/projects/:id/supply/overview", h.GetProjectSupplyOverview)
	router.GET("/projects/:id/supply/requests", h.ListSupplyRequests)
	router.POST("/projects/:id/supply/requests", h.CreateSupplyRequest)
	router.PUT("/supply/requests/:reqId/status", h.UpdateSupplyRequestStatus)
	router.DELETE("/supply/requests/:reqId", h.DeleteSupplyRequest)
	router.GET("/projects/:id/supply/deliveries", h.ListSupplyDeliveries)
	router.POST("/projects/:id/supply/deliveries", h.CreateSupplyDelivery)
	router.DELETE("/supply/deliveries/:delId", h.DeleteSupplyDelivery)

	// CRM-воронка, комиссии, гарантия и канбан-задачи
	router.POST("/projects/lead", h.CreateLeadProject)
	router.PUT("/projects/:id/crm", h.UpdateProjectCRM)
	router.POST("/projects/:id/stage", h.TransitionProjectStage)
	router.GET("/projects/:id/stage-logs", h.ListProjectStageLogs)
	router.GET("/projects/:id/tasks", h.ListProjectTasks)
	router.POST("/projects/:id/tasks", h.CreateProjectTask)
	router.POST("/projects/:id/tasks/generate-from-schedule", h.GenerateTasksFromSchedule)
	router.PUT("/tasks/:taskId", h.UpdateProjectTask)
	router.DELETE("/tasks/:taskId", h.DeleteProjectTask)

	// Файлы, чертежи, фото по этапам и импорт сметы в существующий проект
	router.POST("/projects/:id/files", h.UploadProjectFiles)
	router.GET("/projects/:id/files", h.ListProjectFiles)
	router.GET("/files/:fileId", h.DownloadProjectFile)
	router.DELETE("/files/:fileId", h.DeleteProjectFile)
	router.POST("/projects/:id/import-excel", h.ImportExcelIntoExistingProject)
	// Авторизация, сотрудники и персональные задачи
	router.POST("/auth/login", h.Login)
	router.GET("/auth/me", h.GetMe)
	router.GET("/users", h.ListUsers)
	router.POST("/users", h.CreateUser)
	router.PUT("/users/:id", h.UpdateUser)
	router.GET("/tasks/my", h.ListMyTasks)
	router.PUT("/files/:fileId/status", h.UpdateProjectFileStatus)

		// Дефектовка / Смета 2007
	router.PUT("/projects/:id/coeffs", h.UpdateProjectCoeffs)
	router.PUT("/items/:id/defectovka", h.UpdateItemDefectovka)

	router.DELETE("/users/:id", h.DeleteUser)


}