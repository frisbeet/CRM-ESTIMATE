package excel

import (
	"fmt"
	"io"
	"strconv"
	"strings"

	"github.com/myuser/app/internal/projects/domain"
	"github.com/xuri/excelize/v2"
)

type Importer struct{}

func NewImporter() *Importer {
	return &Importer{}
}

func (imp *Importer) ImportFromReader(r io.Reader) (*domain.Project, error) {
	f, err := excelize.OpenReader(r)
	if err != nil {
		return nil, fmt.Errorf("failed to open excel file: %w", err)
	}
	defer f.Close()

	sheets := f.GetSheetList()
	if len(sheets) == 0 {
		return nil, fmt.Errorf("excel file has no sheets")
	}

	var targetRows [][]string
	headerRowIdx := -1
	colOffset := 0

	for _, sheet := range sheets {
		rows, err := f.GetRows(sheet)
		if err != nil {
			continue
		}
		for rIdx, row := range rows {
			for cIdx, cell := range row {
				if strings.EqualFold(strings.TrimSpace(cell), "Тип") {
					targetRows = rows
					headerRowIdx = rIdx
					colOffset = cIdx
					break
				}
			}
			if headerRowIdx != -1 {
				break
			}
		}
		if headerRowIdx != -1 {
			break
		}
	}

	if headerRowIdx == -1 {
		return nil, fmt.Errorf("header row with 'Тип' not found in any sheet")
	}

	project := domain.NewProjectFromFile("Imported Project")
	var currentSection *domain.Section
	var currentWorkItem *domain.Item

	for i := headerRowIdx + 1; i < len(targetRows); i++ {
		row := targetRows[i]
		lineNumber := i + 1

		itemType := strings.TrimSpace(getCell(row, colOffset+0))
		description := strings.TrimSpace(getCell(row, colOffset+1))

		if itemType == "" && description == "" {
			continue
		}

		// Пропускаем итоговые строки (в том числе "Итого по смете")
		if itemType == "" && strings.HasPrefix(strings.ToLower(description), "итого") {
			continue
		}

		if strings.EqualFold(itemType, "Раздел") {
			if description == "" {
				return nil, fmt.Errorf("empty section name at line %d", lineNumber)
			}

			sectionName := strings.TrimPrefix(description, "Раздел:")
			sectionName = strings.TrimSpace(sectionName)

			section, err := domain.NewSection(project.ID, sectionName)
			if err != nil {
				return nil, fmt.Errorf("section validation error at line %d: %w", lineNumber, err)
			}

			project.AddSection(section)
			currentSection = section
			currentWorkItem = nil
			continue
		}

		if currentSection == nil {
			return nil, fmt.Errorf("item without section at line %d", lineNumber)
		}

		quantity, err := parseFloat(getCell(row, colOffset+2), lineNumber, "quantity", false)
		if err != nil {
			return nil, err
		}

		costUnitPrice, err := parseFloat(getCell(row, colOffset+4), lineNumber, "cost unit price", true)
		if err != nil {
			return nil, err
		}

		costTotal, err := parseFloat(getCell(row, colOffset+5), lineNumber, "cost total", true)
		if err != nil {
			return nil, err
		}

		unitPrice, err := parseFloat(getCell(row, colOffset+6), lineNumber, "unit price", true)
		if err != nil {
			return nil, err
		}

		totalCost, err := parseFloat(getCell(row, colOffset+7), lineNumber, "total cost", true)
		if err != nil {
			return nil, err
		}

		unit := strings.TrimSpace(getCell(row, colOffset+3))

		lowerType := strings.ToLower(strings.TrimSpace(itemType))
		isWorkRow := strings.HasPrefix(lowerType, "работ")

		// Если это родительская работа с агрегированным итогом (где UnitPrice = "—"),
		// передаём 0 в NewItem, чтобы не сработала ошибка quantity * 0 != totalCost
		initialTotalForValidation := totalCost
		if isWorkRow && unitPrice == 0 && totalCost > 0 {
			initialTotalForValidation = 0
		}

		item, err := domain.NewItem(
			currentSection.ID,
			itemType,
			description,
			quantity,
			unit,
			unitPrice,
			0,
			initialTotalForValidation,
		)
		if err != nil {
			return nil, fmt.Errorf("validation error at line %d: %w", lineNumber, err)
		}

		item.TotalCost = totalCost

		item.CostUnitPrice = costUnitPrice
		item.CostTotal = costTotal

		if isWorkRow {
			item.Type = "Работа"
			item.ParentID = nil
			currentWorkItem = item
		} else if currentWorkItem != nil {
			parentID := currentWorkItem.ID
			item.ParentID = &parentID
			// Убираем декоративный префикс "↳ ", если загружают экспортированный файл обратно
			item.Description = strings.TrimSpace(strings.TrimPrefix(item.Description, "↳"))
		}

		currentSection.AddItem(item)
	}

	return project, nil
}

func getCell(row []string, index int) string {
	if index < 0 || index >= len(row) {
		return ""
	}
	return row[index]
}

func parseFloat(value string, line int, field string, optional bool) (float64, error) {
	value = strings.ReplaceAll(value, ",", ".")
	value = strings.ReplaceAll(value, " ", "")
	value = strings.ReplaceAll(value, "\u00a0", "")
	value = strings.TrimSpace(value)

	if value == "" || value == "—" {
		if optional {
			return 0, nil
		}
		return 0, fmt.Errorf("empty %s at line %d", field, line)
	}

	f, err := strconv.ParseFloat(value, 64)
	if err != nil {
		return 0, fmt.Errorf("invalid %s at line %d", field, line)
	}

	if f < 0 {
		return 0, fmt.Errorf("%s cannot be negative at line %d", field, line)
	}

	return f, nil
}
