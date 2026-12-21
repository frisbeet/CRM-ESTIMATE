package excel

import (
	"fmt"
	"io"
	"math"
	"strconv"
	"strings"

	"github.com/myuser/app/internal/projects/domain"
	"github.com/xuri/excelize/v2"
)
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
		if optional {
			return 0, nil
		}
		return 0, fmt.Errorf("invalid %s at line %d", field, line)
	}
	if f < 0 {
		if optional {
			return 0, nil
		}
		return 0, fmt.Errorf("%s cannot be negative at line %d", field, line)
	}
	return f, nil
}

type Importer struct{}

func NewImporter() *Importer {
	return &Importer{}
}

func readSheetGrid(f *excelize.File, sheet string) ([][]string, error) {
	rows, err := f.GetRows(sheet)
	if err != nil {
		return nil, err
	}
	for rIdx := range rows {
		for cIdx := range rows[rIdx] {
			cellName, err := excelize.CoordinatesToCellName(cIdx+1, rIdx+1)
			if err != nil {
				continue
			}
			// Получаем сырое значение без форматирования (чтобы числа не ломались пробелами)
			rawVal, _ := f.GetCellValue(sheet, cellName, excelize.Options{RawCellValue: true})
			if strings.TrimSpace(rawVal) != "" {
				rows[rIdx][cIdx] = rawVal
				continue
			}
			// Если ячейка содержит формулу (например =12-4) с пустым кэшем — вычисляем её
			if formula, _ := f.GetCellFormula(sheet, cellName); formula != "" {
				if calc, err := f.CalcCellValue(sheet, cellName); err == nil && strings.TrimSpace(calc) != "" {
					rows[rIdx][cIdx] = calc
				}
			}
		}
	}
	return rows, nil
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

	// 1. Ищем лист «Дефектовка» (с маркерами razd / pr / mat)
	for _, sheet := range sheets {
		rows, err := readSheetGrid(f, sheet)
		if err != nil {
			continue
		}
		hasDefectovkaMarkers := false
		headerIdx := -1
		baseCol := 0
		for rIdx, row := range rows {
			for cIdx, cell := range row {
				val := strings.ToLower(strings.TrimSpace(cell))
				if val == "№ п/п" && strings.Contains(strings.ToLower(getCell(row, cIdx+1)), "наименование") && headerIdx == -1 {
					headerIdx = rIdx
					baseCol = cIdx
				}
				if val == "razd" || val == "pr" || val == "mat" {
					hasDefectovkaMarkers = true
				}
			}
		}
		if hasDefectovkaMarkers && headerIdx != -1 {
			return imp.importSmeta2007(rows, headerIdx, baseCol)
		}
	}

	// 2. Стандартный формат с заголовком «Тип»
	var targetRows [][]string
	headerRowIdx := -1
	colOffset := 0

	for _, sheet := range sheets {
		rows, err := readSheetGrid(f, sheet)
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
		return nil, fmt.Errorf("не найден заголовок таблицы («№ п/п» для Смета 2007 или «Тип»)")
	}

	project := domain.NewProjectFromFile("Imported Project")
	project.WorkCoeff = 1.7
	project.MaterialCoeff = 1.07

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
		if itemType == "" && strings.HasPrefix(strings.ToLower(description), "итого") {
			continue
		}

		if strings.EqualFold(itemType, "Раздел") {
			if description == "" {
				return nil, fmt.Errorf("empty section name at line %d", lineNumber)
			}
			sectionName := strings.TrimSpace(strings.TrimPrefix(description, "Раздел:"))
			section, err := domain.NewSection(project.ID, sectionName)
			if err != nil {
				return nil, err
			}
			project.AddSection(section)
			currentSection = section
			currentWorkItem = nil
			continue
		}

		if currentSection == nil {
			section, _ := domain.NewSection(project.ID, "Основной раздел")
			project.AddSection(section)
			currentSection = section
		}

		quantity, err := parseFloat(getCell(row, colOffset+2), lineNumber, "quantity", false)
		if err != nil {
			return nil, err
		}
		costUnitPrice, _ := parseFloat(getCell(row, colOffset+4), lineNumber, "cost unit price", true)
		costTotal, _ := parseFloat(getCell(row, colOffset+5), lineNumber, "cost total", true)
		unitPrice, _ := parseFloat(getCell(row, colOffset+6), lineNumber, "unit price", true)
		totalCost, _ := parseFloat(getCell(row, colOffset+7), lineNumber, "total cost", true)
		unit := strings.TrimSpace(getCell(row, colOffset+3))

		lowerType := strings.ToLower(strings.TrimSpace(itemType))
		isWorkRow := strings.HasPrefix(lowerType, "работ")

		initialTotal := totalCost
		if isWorkRow && unitPrice == 0 && totalCost > 0 {
			initialTotal = 0
		}

		item, err := domain.NewItem(currentSection.ID, itemType, description, quantity, unit, unitPrice, 0, initialTotal)
		if err != nil {
			return nil, err
		}

		item.TotalCost = totalCost
		item.CostUnitPrice = costUnitPrice
		item.CostTotal = costTotal
		if costUnitPrice > 0 && unitPrice > 0 {
			item.Coeff = math.Round((unitPrice/costUnitPrice)*10000) / 10000
		} else {
			item.Coeff = 1.0
		}

		if isWorkRow {
			item.Type = "Работа"
			item.ParentID = nil
			currentWorkItem = item
		} else if currentWorkItem != nil {
			parentID := currentWorkItem.ID
			item.ParentID = &parentID
			item.Description = strings.TrimSpace(strings.TrimPrefix(item.Description, "↳"))
		}

		currentSection.AddItem(item)
	}

	return project, nil
}

func (imp *Importer) importSmeta2007(rows [][]string, headerRowIdx, baseCol int) (*domain.Project, error) {
	projectTitle := "Смета 2007"
	if headerRowIdx > 0 {
		if t := strings.TrimSpace(getCell(rows[headerRowIdx-1], baseCol)); t != "" {
			projectTitle = t
		}
	}

	project := domain.NewProjectFromFile(projectTitle)
	project.WorkCoeff = 1.7
	project.MaterialCoeff = 1.07

	if len(rows) > 0 {
		if wc, err := parseFloat(getCell(rows[0], baseCol), 1, "work_coeff", true); err == nil && wc > 0 {
			project.WorkCoeff = wc
		}
	}
	if len(rows) > 1 {
		if mc, err := parseFloat(getCell(rows[1], baseCol), 2, "material_coeff", true); err == nil && mc > 0 {
			project.MaterialCoeff = mc
		}
	}

	colNum := baseCol
	colDesc := baseCol + 1
	colUnit := baseCol + 2
	colQty := baseCol + 3
	colCostPrice := baseCol + 4
	colCostTotal := baseCol + 5
	colK := baseCol + 7
	colSellPrice := baseCol + 8
	colSellTotal := baseCol + 9
	colNote := baseCol + 10
	colMarker := baseCol + 15

	var currentSection *domain.Section
	var currentWorkItem *domain.Item
	var sectionWorksCostSum float64

	for i := headerRowIdx + 1; i < len(rows); i++ {
		row := rows[i]
		lineNumber := i + 1
		marker := strings.ToLower(strings.TrimSpace(getCell(row, colMarker)))

		if marker == "endall" || marker == "itog" || marker == "smitog" {
			break
		}
		if marker == "shapka" || marker == "mr" || marker == "vps" || marker == "nps" ||
			marker == "irazd" || marker == "irazdp" || marker == "irazdm" || marker == "empt" {
			continue
		}

		numStr := strings.TrimSpace(getCell(row, colNum))
		desc := strings.TrimSpace(getCell(row, colDesc))
		if desc == "" {
			continue
		}

		if marker == "razd" || strings.HasPrefix(strings.ToLower(desc), "раздел:") {
			secName := strings.TrimSpace(strings.TrimPrefix(desc, "Раздел:"))
			section, err := domain.NewSection(project.ID, secName)
			if err != nil {
				return nil, err
			}
			project.AddSection(section)
			currentSection = section
			currentWorkItem = nil
			sectionWorksCostSum = 0
			continue
		}

		if marker != "pr" && marker != "mat" && marker != "meh" {
			continue
		}

		if currentSection == nil {
			section, _ := domain.NewSection(project.ID, "Раздел 1")
			project.AddSection(section)
			currentSection = section
			sectionWorksCostSum = 0
		}

		unit := strings.TrimSpace(getCell(row, colUnit))
		qty, _ := parseFloat(getCell(row, colQty), lineNumber, "qty", true)
		costPrice, _ := parseFloat(getCell(row, colCostPrice), lineNumber, "cost_price", true)
		costTotal, _ := parseFloat(getCell(row, colCostTotal), lineNumber, "cost_total", true)
		kVal, _ := parseFloat(getCell(row, colK), lineNumber, "coeff", true)
		sellPrice, _ := parseFloat(getCell(row, colSellPrice), lineNumber, "sell_price", true)
		sellTotal, _ := parseFloat(getCell(row, colSellTotal), lineNumber, "sell_total", true)
		note := strings.TrimSpace(getCell(row, colNote))

		itemType := "Работа"
		if marker == "mat" {
			itemType = "Материалы"
		} else if marker == "meh" {
			itemType = "Механизмы"
		}

		if kVal == 0 {
			if itemType == "Работа" {
				kVal = project.WorkCoeff
			} else {
				kVal = project.MaterialCoeff
			}
		}

		isPercentRow := strings.Contains(strings.ToLower(desc), "% от стоимости работ")
		if isPercentRow && costPrice == 0 && sectionWorksCostSum > 0 {
			costPrice = math.Round(sectionWorksCostSum*100) / 100
		}

		if costPrice == 0 && costTotal > 0 && qty > 0 {
			costPrice = math.Round((costTotal/qty)*1000) / 1000
		}
		if sellPrice == 0 && costPrice > 0 {
			sellPrice = math.Round(costPrice*kVal*100) / 100
		}
		if costTotal == 0 && costPrice > 0 && qty > 0 {
			costTotal = math.Round(costPrice*qty*100) / 100
		}
		if sellTotal == 0 && sellPrice > 0 && qty > 0 {
			sellTotal = math.Round(sellPrice*qty*100) / 100
		}

		if itemType == "Работа" && !isPercentRow {
			sectionWorksCostSum += costTotal
		}

		item, err := domain.NewItem(currentSection.ID, itemType, desc, qty, unit, sellPrice, 0, sellTotal)
		if err != nil {
			return nil, err
		}
		item.CostUnitPrice = costPrice
		item.CostTotal = costTotal
		item.UnitPrice = sellPrice
		item.TotalCost = sellTotal
		item.Coeff = kVal
		item.Note = note
		item.IsPercentOfWorks = isPercentRow

		isSubRow := strings.Contains(numStr, ",") || strings.Contains(numStr, ".")
		if itemType == "Работа" && !isSubRow {
			item.ParentID = nil
			currentWorkItem = item
		} else if currentWorkItem != nil {
			pid := currentWorkItem.ID
			item.ParentID = &pid
		}

		currentSection.AddItem(item)
	}

	return project, nil
}

