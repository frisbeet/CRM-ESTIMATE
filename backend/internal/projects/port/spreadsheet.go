package port

import (
	"bytes"
	"io"

	"github.com/myuser/app/internal/projects/domain"
)

type ExcelImporter interface {
	ImportFromReader(r io.Reader) (*domain.Project, error)
}

type ExcelExporter interface {
	ExportToBuffer(project *domain.Project) (*bytes.Buffer, error)
}
