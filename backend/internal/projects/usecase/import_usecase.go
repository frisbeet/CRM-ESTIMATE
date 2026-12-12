package usecase

import (
	"context"
	"io"

	"github.com/myuser/app/internal/projects/domain"
	"github.com/myuser/app/internal/projects/port"
)

type ImportExcelUsecase struct {
	repo     port.ProjectRepository
	importer port.ExcelImporter
}

func NewImportExcelUsecase(repo port.ProjectRepository, importer port.ExcelImporter) *ImportExcelUsecase {
	return &ImportExcelUsecase{
		repo:     repo,
		importer: importer,
	}
}

func (uc *ImportExcelUsecase) Import(
	ctx context.Context,
	r io.Reader,
	project *domain.Project,
) error {
	if err := uc.repo.CreateProject(ctx, project); err != nil {
		return err
	}

	parsedProject, err := uc.importer.ImportFromReader(r)
	if err != nil {
		uc.markFailed(ctx, project)
		return err
	}

	project.Sections = parsedProject.Sections

	if err := uc.repo.SaveSectionsAndItems(ctx, project); err != nil {
		uc.markFailed(ctx, project)
		return err
	}

	return uc.repo.UpdateImportStatus(ctx, project.ID, "completed")
}

func (uc *ImportExcelUsecase) markFailed(ctx context.Context, project *domain.Project) {
	// Используем WithoutCancel, чтобы статус обновился в БД, даже если HTTP-запрос отменён
	bgCtx := context.WithoutCancel(ctx)
	_ = uc.repo.UpdateImportStatus(bgCtx, project.ID, "failed")
}
