package http

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/adapter/excel"
	"github.com/myuser/app/internal/projects/domain"
	"github.com/myuser/app/internal/projects/usecase"
	"github.com/stretchr/testify/require"
)

type mockProjectRepo struct {
	markupCalled bool
	lastPercent  float64
}

func (m *mockProjectRepo) CreateProject(ctx context.Context, p *domain.Project) error { return nil }
func (m *mockProjectRepo) UpdateImportStatus(ctx context.Context, id uuid.UUID, status string) error {
	return nil
}
func (m *mockProjectRepo) SaveSectionsAndItems(ctx context.Context, p *domain.Project) error {
	return nil
}
func (m *mockProjectRepo) ListProjects(ctx context.Context) ([]*domain.Project, error) {
	return nil, nil
}
func (m *mockProjectRepo) GetProjectByID(ctx context.Context, id uuid.UUID) (*domain.Project, error) {
	return &domain.Project{ID: id, Name: "Test Project"}, nil
}
func (m *mockProjectRepo) DeleteProject(ctx context.Context, id uuid.UUID) error   { return nil }
func (m *mockProjectRepo) CreateItem(ctx context.Context, item *domain.Item) error { return nil }
func (m *mockProjectRepo) UpdateItem(ctx context.Context, item *domain.Item) error { return nil }
func (m *mockProjectRepo) DeleteItem(ctx context.Context, id uuid.UUID) error      { return nil }
func (m *mockProjectRepo) CreateSection(ctx context.Context, section *domain.Section) error {
	return nil
}
func (m *mockProjectRepo) UpdateSection(ctx context.Context, id uuid.UUID, name string) error {
	return nil
}
func (m *mockProjectRepo) DeleteSection(ctx context.Context, id uuid.UUID) error { return nil }
func (m *mockProjectRepo) ReorderSections(ctx context.Context, projectID uuid.UUID, sectionIDs []uuid.UUID) error {
	return nil
}
func (m *mockProjectRepo) ReorderItems(ctx context.Context, sectionID uuid.UUID, itemIDs []uuid.UUID) error {
	return nil
}
func (m *mockProjectRepo) ApplyProjectMarkup(ctx context.Context, projectID uuid.UUID, markupPercent float64) error {
	m.markupCalled = true
	m.lastPercent = markupPercent
	return nil
}
func (m *mockProjectRepo) ApplySectionMarkup(ctx context.Context, sectionID uuid.UUID, markupPercent float64) error {
	return nil
}
func (m *mockProjectRepo) ApplyItemsMarkup(ctx context.Context, itemIDs []uuid.UUID, markupPercent float64) error {
	return nil
}
func (m *mockProjectRepo) DeleteItems(ctx context.Context, itemIDs []uuid.UUID) error { return nil }
func (m *mockProjectRepo) DuplicateSection(ctx context.Context, sectionID uuid.UUID) (*domain.Section, error) {
	return &domain.Section{ID: uuid.New(), Name: "Копия раздела"}, nil
}
func (m *mockProjectRepo) DuplicateItem(ctx context.Context, itemID uuid.UUID) ([]*domain.Item, error) {
	return []*domain.Item{{ID: uuid.New(), Description: "Копия работы"}}, nil
}

func TestImportExcelEndpoint(t *testing.T) {
	gin.SetMode(gin.TestMode)

	body := &bytes.Buffer{}
	writer := multipart.NewWriter(body)

	file, err := os.Open("../../../../testdata/Смета_Гектаро_АЛТ_101789_Добрые_горы_1_очередь_Кессон_для_скважины.xlsx")
	require.NoError(t, err)
	defer file.Close()

	part, err := writer.CreateFormFile("file", "smeta.xlsx")
	require.NoError(t, err)
	_, err = io.Copy(part, file)
	require.NoError(t, err)
	require.NoError(t, writer.Close())

	req := httptest.NewRequest(http.MethodPost, "/projects/import-excel", body)
	req.Header.Set("Content-Type", writer.FormDataContentType())

	w := httptest.NewRecorder()

	repo := &mockProjectRepo{}
	importer := excel.NewImporter()
	exporter := excel.NewExporter()
	uc := usecase.NewImportExcelUsecase(repo, importer)
	handler := NewProjectHandler(uc, repo, exporter)

	router := gin.New()
	router.POST("/projects/import-excel", handler.ImportExcel)

	router.ServeHTTP(w, req)

	require.Equal(t, http.StatusCreated, w.Code)
}

func TestApplyProjectMarkupEndpoint(t *testing.T) {
	gin.SetMode(gin.TestMode)

	repo := &mockProjectRepo{}
	uc := usecase.NewImportExcelUsecase(repo, excel.NewImporter())
	handler := NewProjectHandler(uc, repo, excel.NewExporter())

	router := gin.New()
	router.POST("/projects/:id/markup", handler.ApplyProjectMarkup)

	projectID := uuid.New()
	payload, _ := json.Marshal(map[string]any{"percent": 40})
	req := httptest.NewRequest(http.MethodPost, "/projects/"+projectID.String()+"/markup", bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")

	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	require.Equal(t, http.StatusOK, w.Code)
	require.True(t, repo.markupCalled)
	require.Equal(t, float64(40), repo.lastPercent)
}
