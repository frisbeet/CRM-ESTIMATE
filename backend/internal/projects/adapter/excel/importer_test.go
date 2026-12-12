package excel

import (
	"bytes"
	"os"
	"testing"

	"github.com/stretchr/testify/require"
)

func TestImporter_ImportFromReader_Success(t *testing.T) {
	file, err := os.Open("../../../../testdata/Смета_Гектаро_АЛТ_101789_Добрые_горы_1_очередь_Кессон_для_скважины.xlsx")
	require.NoError(t, err)
	defer file.Close()

	importer := NewImporter()
	project, err := importer.ImportFromReader(file)

	require.NoError(t, err)
	require.NotNil(t, project)
	require.NotEmpty(t, project.Sections)

	section := project.Sections[0]
	require.NotEmpty(t, section.Name)
	require.NotEmpty(t, section.Items)

	item := section.Items[0]
	require.NotEmpty(t, item.Description)
	require.Greater(t, item.Quantity, float64(0))

	// Проверяем round-trip: экспорт -> обратный импорт
	exporter := NewExporter()
	buf, err := exporter.ExportToBuffer(project)
	require.NoError(t, err)
	require.NotNil(t, buf)

	reimported, err := importer.ImportFromReader(bytes.NewReader(buf.Bytes()))
	require.NoError(t, err)
	require.Len(t, reimported.Sections, len(project.Sections))
}
