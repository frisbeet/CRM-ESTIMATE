package port

import (
	"context"

	"github.com/myuser/app/internal/projects/domain"

	"github.com/google/uuid"
)

type ProjectRepository interface {

	// Создание проекта (когда файл загружается)
	CreateProject(ctx context.Context, project *domain.Project) error

	// Обновление статуса импорта
	UpdateImportStatus(ctx context.Context, projectID uuid.UUID, status string) error

	// Сохранение разделов и элементов (bulk insert)
	SaveSectionsAndItems(ctx context.Context, project *domain.Project) error

	// Получение списка проектов
	ListProjects(ctx context.Context) ([]*domain.Project, error)

	// Получение проекта по ID
	GetProjectByID(ctx context.Context, id uuid.UUID) (*domain.Project, error)

	CreateItem(ctx context.Context, item *domain.Item) error

	UpdateItem(ctx context.Context, item *domain.Item) error

	DeleteProject(ctx context.Context, id uuid.UUID) error

	CreateSection(ctx context.Context, section *domain.Section) error

	DeleteItem(ctx context.Context, id uuid.UUID) error

	UpdateSection(ctx context.Context, id uuid.UUID, name string) error

	DeleteSection(ctx context.Context, id uuid.UUID) error

	ReorderSections(ctx context.Context, projectID uuid.UUID, sectionIDs []uuid.UUID) error

	ReorderItems(ctx context.Context, sectionID uuid.UUID, itemIDs []uuid.UUID) error

	ApplyProjectMarkup(ctx context.Context, projectID uuid.UUID, markupPercent float64) error

	ApplySectionMarkup(ctx context.Context, sectionID uuid.UUID, markupPercent float64) error

	ApplyItemsMarkup(ctx context.Context, itemIDs []uuid.UUID, markupPercent float64) error

	DeleteItems(ctx context.Context, itemIDs []uuid.UUID) error

	DuplicateSection(ctx context.Context, sectionID uuid.UUID) (*domain.Section, error)

	DuplicateItem(ctx context.Context, itemID uuid.UUID) ([]*domain.Item, error)

	UpdateProjectVat(ctx context.Context, projectID uuid.UUID, vatRate float64) error

	ListCatalogItems(ctx context.Context, search string) ([]*domain.CatalogItem, error)
	SaveItemToCatalog(ctx context.Context, itemID uuid.UUID) (*domain.CatalogItem, error)
	DeleteCatalogItem(ctx context.Context, catalogID uuid.UUID) error
	InsertCatalogItemToSection(ctx context.Context, sectionID, catalogID uuid.UUID, parentID *uuid.UUID) ([]*domain.Item, error)
	ListContractors(ctx context.Context) ([]*domain.Contractor, error)
	CreateContractor(ctx context.Context, c *domain.Contractor) error
	DeleteContractor(ctx context.Context, id uuid.UUID) error
	UpdateItemProgress(ctx context.Context, itemID uuid.UUID, completedQty float64) error
	UpdateContractor(ctx context.Context, c *domain.Contractor) error
	AssignContractorToItems(ctx context.Context, itemIDs []uuid.UUID, contractorID *uuid.UUID) error
	ListItemProgress(ctx context.Context, itemID uuid.UUID) ([]*domain.ProgressEntry, error)
	AddItemProgressEntry(ctx context.Context, entry *domain.ProgressEntry) (float64, error)
	DeleteItemProgressEntry(ctx context.Context, entryID uuid.UUID) (uuid.UUID, float64, error)
	SetItemClosed(ctx context.Context, itemID uuid.UUID, isClosed bool, closedDate *string) error
	UpdateProjectStatus(ctx context.Context, projectID uuid.UUID, status string) error
	// График работ (диаграмма Ганта)
	UpdateItemSchedule(ctx context.Context, item *domain.Item) error
	AutoCalculateSchedule(ctx context.Context, projectID uuid.UUID, defaultStartDate string) error
	ListItemDependencies(ctx context.Context, projectID uuid.UUID) ([]*domain.ItemDependency, error)
	CreateItemDependency(ctx context.Context, dep *domain.ItemDependency) error
	DeleteItemDependency(ctx context.Context, depID uuid.UUID) error
	// Акты КС-2 и КС-3
	ListActs(ctx context.Context, projectID uuid.UUID, targetType string) ([]*domain.Act, error)
	GetActByID(ctx context.Context, actID uuid.UUID) (*domain.Act, error)
	ListActCandidates(ctx context.Context, projectID uuid.UUID, targetType string, contractorID *uuid.UUID, periodFrom, periodTo string) ([]*domain.ActCandidate, error)
	CreateAct(ctx context.Context, act *domain.Act) error
	RemoveActItem(ctx context.Context, actID, actItemID uuid.UUID) (*domain.Act, error)
	UpdateActItemQuantity(ctx context.Context, actID, actItemID uuid.UUID, quantity float64) (*domain.Act, error)
	UpdateActStatus(ctx context.Context, actID uuid.UUID, status string) error
	DeleteAct(ctx context.Context, actID uuid.UUID) error

	// Снабжение и склад
	GetProjectSupplyOverview(ctx context.Context, projectID uuid.UUID) ([]*domain.SupplyItemOverview, error)
	ListSupplyRequests(ctx context.Context, projectID uuid.UUID) ([]*domain.SupplyRequest, error)
	CreateSupplyRequest(ctx context.Context, req *domain.SupplyRequest) error
	UpdateSupplyRequestStatus(ctx context.Context, reqID uuid.UUID, status string) error
	DeleteSupplyRequest(ctx context.Context, reqID uuid.UUID) error
	ListSupplyDeliveries(ctx context.Context, projectID uuid.UUID, itemID *uuid.UUID) ([]*domain.SupplyDelivery, error)
	CreateSupplyDelivery(ctx context.Context, del *domain.SupplyDelivery) error
	DeleteSupplyDelivery(ctx context.Context, delID uuid.UUID) error

	// CRM-воронка, комиссии, гарантия и задачи
	CreateLeadProject(ctx context.Context, p *domain.Project) error
	UpdateProjectCRM(ctx context.Context, p *domain.Project) error
	TransitionProjectStage(ctx context.Context, projectID uuid.UUID, toStage, reason, authorName string, warrantyStart *string, warrantyMonths int) (*domain.Project, error)
	ListProjectStageLogs(ctx context.Context, projectID uuid.UUID) ([]*domain.ProjectStageLog, error)
	ListProjectTasks(ctx context.Context, projectID uuid.UUID) ([]*domain.ProjectTask, error)
	CreateProjectTask(ctx context.Context, t *domain.ProjectTask) error
	UpdateProjectTask(ctx context.Context, t *domain.ProjectTask) error
	DeleteProjectTask(ctx context.Context, taskID uuid.UUID) error
	GenerateTasksFromSchedule(ctx context.Context, projectID uuid.UUID) (int, error)

	// Файлы, чертежи, фото по этапам и импорт сметы в существующий проект
	AddProjectFile(ctx context.Context, f *domain.ProjectFile) error
	ListProjectFiles(ctx context.Context, projectID uuid.UUID) ([]*domain.ProjectFile, error)
	GetProjectFileByID(ctx context.Context, fileID uuid.UUID) (*domain.ProjectFile, error)
	DeleteProjectFile(ctx context.Context, fileID uuid.UUID) error
	ImportSectionsIntoProject(ctx context.Context, projectID uuid.UUID, sections []*domain.Section, workCoeff, materialCoeff float64) error

	// Пользователи, авторизация и персональные задачи
	EnsureDefaultAdmin(ctx context.Context, passwordHash string) error
	GetUserByLogin(ctx context.Context, login string) (*domain.User, error)
	GetUserByID(ctx context.Context, id uuid.UUID) (*domain.User, error)
	ListUsers(ctx context.Context) ([]*domain.User, error)
	CreateUser(ctx context.Context, u *domain.User) error
	UpdateUser(ctx context.Context, u *domain.User) error
	ListMyTasks(ctx context.Context, userID uuid.UUID, fullName string) ([]*domain.MyTaskItem, error)
	UpdateProjectFileStatus(ctx context.Context, fileID uuid.UUID, versionStatus string) error

    // Дефектовка / Смета 2007: глобальные коэффициенты проекта и параметры строки
	UpdateProjectCoeffs(ctx context.Context, projectID uuid.UUID, workCoeff, materialCoeff float64) error
	UpdateItemDefectovka(ctx context.Context, itemID uuid.UUID, coeff float64, note string, isPercentOfWorks bool) error
	DeleteUser(ctx context.Context, id uuid.UUID) error


}

