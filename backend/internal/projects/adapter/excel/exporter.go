package excel

import (
	"bytes"
	"fmt"
	"math"

	"github.com/myuser/app/internal/projects/domain"
	"github.com/xuri/excelize/v2"
)

type Exporter struct{}

func NewExporter() *Exporter {
	return &Exporter{}
}

func (exp *Exporter) ExportToBuffer(project *domain.Project) (*bytes.Buffer, error) {
	f := excelize.NewFile()
	defer f.Close()

	sheet := "Смета"
	idx, err := f.NewSheet(sheet)
	if err != nil {
		return nil, err
	}
	f.SetActiveSheet(idx)
	_ = f.DeleteSheet("Sheet1")

	headers := []string{
		"№",
		"Тип",
		"Работы и ресурсы",
		"Кол-во",
		"Ед. изм",
		"Себест. (ед.)",
		"Себестоимость",
		"Цена для заказчика",
		"Стоимость для заказчика",
	}

	headerStyle, _ := f.NewStyle(&excelize.Style{
		Font: &excelize.Font{Bold: true},
		Fill: excelize.Fill{Type: "pattern", Color: []string{"#E2E8F0"}, Pattern: 1},
	})
	sectionStyle, _ := f.NewStyle(&excelize.Style{
		Font: &excelize.Font{Bold: true},
		Fill: excelize.Fill{Type: "pattern", Color: []string{"#F1F5F9"}, Pattern: 1},
	})
	workStyle, _ := f.NewStyle(&excelize.Style{
		Font: &excelize.Font{Bold: true},
	})

	for colIdx, h := range headers {
		cell, _ := excelize.CoordinatesToCellName(colIdx+1, 1)
		_ = f.SetCellValue(sheet, cell, h)
		_ = f.SetCellStyle(sheet, cell, cell, headerStyle)
	}

	rowNum := 2
	var totalCostSum, clientTotalSum float64

	for secIdx, sec := range project.Sections {
		_ = f.SetCellValue(sheet, fmt.Sprintf("B%d", rowNum), "Раздел")
		_ = f.SetCellValue(sheet, fmt.Sprintf("C%d", rowNum), fmt.Sprintf("Раздел %d. %s", secIdx+1, sec.Name))
		_ = f.SetCellStyle(sheet, fmt.Sprintf("A%d", rowNum), fmt.Sprintf("I%d", rowNum), sectionStyle)
		rowNum++

		var works []*domain.Item
		for _, item := range sec.Items {
			if item.ParentID == nil {
				works = append(works, item)
			}
		}

		for workIdx, work := range works {
			var children []*domain.Item
			for _, item := range sec.Items {
				if item.ParentID != nil && *item.ParentID == work.ID {
					children = append(children, item)
				}
			}

			workCostTotal := work.CostTotal
			workClientTotal := work.TotalCost
			hasChildren := len(children) > 0

			if hasChildren {
				workCostTotal = 0
				workClientTotal = 0
				for _, ch := range children {
					workCostTotal += ch.CostTotal
					workClientTotal += ch.TotalCost
				}
			}

			_ = f.SetCellValue(sheet, fmt.Sprintf("A%d", rowNum), workIdx+1)
			_ = f.SetCellValue(sheet, fmt.Sprintf("B%d", rowNum), work.Type)
			_ = f.SetCellValue(sheet, fmt.Sprintf("C%d", rowNum), work.Description)
			_ = f.SetCellValue(sheet, fmt.Sprintf("D%d", rowNum), work.Quantity)
			_ = f.SetCellValue(sheet, fmt.Sprintf("E%d", rowNum), work.Unit)

			if hasChildren {
				_ = f.SetCellValue(sheet, fmt.Sprintf("F%d", rowNum), "—")
				_ = f.SetCellValue(sheet, fmt.Sprintf("H%d", rowNum), "—")
			} else {
				_ = f.SetCellValue(sheet, fmt.Sprintf("F%d", rowNum), work.CostUnitPrice)
				_ = f.SetCellValue(sheet, fmt.Sprintf("H%d", rowNum), work.UnitPrice)
			}

			_ = f.SetCellValue(sheet, fmt.Sprintf("G%d", rowNum), workCostTotal)
			_ = f.SetCellValue(sheet, fmt.Sprintf("I%d", rowNum), workClientTotal)
			_ = f.SetCellStyle(sheet, fmt.Sprintf("A%d", rowNum), fmt.Sprintf("I%d", rowNum), workStyle)

			totalCostSum += workCostTotal
			clientTotalSum += workClientTotal
			rowNum++

			for subIdx, sub := range children {
				_ = f.SetCellValue(sheet, fmt.Sprintf("A%d", rowNum), fmt.Sprintf("%d.%d", workIdx+1, subIdx+1))
				_ = f.SetCellValue(sheet, fmt.Sprintf("B%d", rowNum), sub.Type)
				_ = f.SetCellValue(sheet, fmt.Sprintf("C%d", rowNum), "   ↳ "+sub.Description)
				_ = f.SetCellValue(sheet, fmt.Sprintf("D%d", rowNum), sub.Quantity)
				_ = f.SetCellValue(sheet, fmt.Sprintf("E%d", rowNum), sub.Unit)
				_ = f.SetCellValue(sheet, fmt.Sprintf("F%d", rowNum), sub.CostUnitPrice)
				_ = f.SetCellValue(sheet, fmt.Sprintf("G%d", rowNum), sub.CostTotal)
				_ = f.SetCellValue(sheet, fmt.Sprintf("H%d", rowNum), sub.UnitPrice)
				_ = f.SetCellValue(sheet, fmt.Sprintf("I%d", rowNum), sub.TotalCost)
				rowNum++
			}
		}
	}

	rowNum++
	_ = f.SetCellValue(sheet, fmt.Sprintf("C%d", rowNum), "Итого по смете")
	_ = f.SetCellValue(sheet, fmt.Sprintf("G%d", rowNum), totalCostSum)
	_ = f.SetCellValue(sheet, fmt.Sprintf("I%d", rowNum), clientTotalSum)
	_ = f.SetCellStyle(sheet, fmt.Sprintf("A%d", rowNum), fmt.Sprintf("I%d", rowNum), headerStyle)

	if project.VatRate > 0 {
		vatAmount := math.Round(clientTotalSum*(project.VatRate/100.0)*100) / 100
		grandWithVat := clientTotalSum + vatAmount

		rowNum++
		_ = f.SetCellValue(sheet, fmt.Sprintf("C%d", rowNum), fmt.Sprintf("Налог / НДС (%.0f%%)", project.VatRate))
		_ = f.SetCellValue(sheet, fmt.Sprintf("I%d", rowNum), vatAmount)

		rowNum++
		_ = f.SetCellValue(sheet, fmt.Sprintf("C%d", rowNum), "Итого заказчику с учётом налога")
		_ = f.SetCellValue(sheet, fmt.Sprintf("I%d", rowNum), grandWithVat)
		_ = f.SetCellStyle(sheet, fmt.Sprintf("A%d", rowNum), fmt.Sprintf("I%d", rowNum), headerStyle)
	}

	_ = f.SetColWidth(sheet, "A", "A", 8)
	_ = f.SetColWidth(sheet, "B", "B", 14)
	_ = f.SetColWidth(sheet, "C", "C", 50)
	_ = f.SetColWidth(sheet, "D", "I", 18)

	var buf bytes.Buffer
	if err := f.Write(&buf); err != nil {
		return nil, err
	}
	return &buf, nil
}
