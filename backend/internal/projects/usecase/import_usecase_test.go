package usecase

import (
	"context"
	"errors"
	"io"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/myuser/app/internal/projects/domain"
	"github.com/stretchr/testify/require"
)

type mockImporter struct {
	project *domain.Project
	err     error
}

func (m *mockImporter) ImportFromReader(r io.Reader) (*domain.Project, error) {
	return m.project, m.err
}

type mockRepo struct {
	updateCalled bool
	lastStatus   string
	saveCalled   bool
}

func (m *mockRepo) CreateProject(ctx context.Context, p *domain.Project) error { return nil }
func (m *mockRepo) UpdateImportStatus(ctx context.Context, id uuid.UUID, status string) error {
	m.updateCalled = true
	m.lastStatus = status
	return nil
}
func (m *mockRepo) SaveSectionsAndItems(ctx context.Context, p *domain.Project) error {
	m.saveCalled = true
	return nil
}
func (m *mockRepo) ListProjects(ctx context.Context) ([]*domain.Project, error) { return nil, nil }
func (m *mockRepo) GetProjectByID(ctx context.Context, id uuid.UUID) (*domain.Project, error) {
	return nil, nil
}
func (m *mockRepo) DeleteProject(ctx context.Context, id uuid.UUID) error              { return nil }
func (m *mockRepo) CreateItem(ctx context.Context, item *domain.Item) error            { return nil }
func (m *mockRepo) UpdateItem(ctx context.Context, item *domain.Item) error            { return nil }
func (m *mockRepo) DeleteItem(ctx context.Context, id uuid.UUID) error                 { return nil }
func (m *mockRepo) CreateSection(ctx context.Context, section *domain.Section) error   { return nil }
func (m *mockRepo) UpdateSection(ctx context.Context, id uuid.UUID, name string) error { return nil }
func (m *mockRepo) DeleteSection(ctx context.Context, id uuid.UUID) error              { return nil }
func (m *mockRepo) ReorderSections(ctx context.Context, projectID uuid.UUID, sectionIDs []uuid.UUID) error {
	return nil
}
func (m *mockRepo) ReorderItems(ctx context.Context, sectionID uuid.UUID, itemIDs []uuid.UUID) error {
	return nil
}
func (m *mockRepo) ApplyProjectMarkup(ctx context.Context, projectID uuid.UUID, markupPercent float64) error {
	return nil
}
func (m *mockRepo) ApplySectionMarkup(ctx context.Context, sectionID uuid.UUID, markupPercent float64) error {
	return nil
}
func (m *mockRepo) ApplyItemsMarkup(ctx context.Context, itemIDs []uuid.UUID, markupPercent float64) error {
	return nil
}
func (m *mockRepo) DeleteItems(ctx context.Context, itemIDs []uuid.UUID) error { return nil }
func (m *mockRepo) DuplicateSection(ctx context.Context, sectionID uuid.UUID) (*domain.Section, error) {
	return nil, nil
}
func (m *mockRepo) DuplicateItem(ctx context.Context, itemID uuid.UUID) ([]*domain.Item, error) {
	return nil, nil
}

func TestImportUsecase_InvalidFile(t *testing.T) {
	repo := &mockRepo{}
	importer := &mockImporter{err: errors.New("invalid excel format")}
	uc := NewImportExcelUsecase(repo, importer)

	project := domain.NewProjectFromFile("test.xlsx")
	reader := io.NopCloser(strings.NewReader("invalid"))

	err := uc.Import(context.Background(), reader, project)

	require.Error(t, err)
	require.True(t, repo.updateCalled)
	require.Equal(t, "failed", repo.lastStatus)
	require.False(t, repo.saveCalled)
}

func TestImportUsecase_Success(t *testing.T) {
	repo := &mockRepo{}
	parsed := domain.NewProjectFromFile("parsed.xlsx")
	importer := &mockImporter{project: parsed}
	uc := NewImportExcelUsecase(repo, importer)

	project := domain.NewProjectFromFile("test.xlsx")
	err := uc.Import(context.Background(), strings.NewReader("dummy"), project)

	require.NoError(t, err)
	require.True(t, repo.saveCalled)
	require.Equal(t, "completed", repo.lastStatus)
}
