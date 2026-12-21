package excel

import (
	"bytes"
	"fmt"
	"io"
	"math"
	"strings"
	"time"

	"github.com/myuser/app/internal/projects/domain"
	"github.com/xuri/excelize/v2"
)

type Exporter struct{}

func NewExporter() *Exporter {
	return &Exporter{}
}

func (exp *Exporter) ExportProjectToWriter(project *domain.Project, w io.Writer) error {
	f := excelize.NewFile()
	defer f.Close()
	_ = f.SetDefaultFont("Times New Roman")

	workCoeff := project.WorkCoeff
	if workCoeff <= 0 {
		workCoeff = 1.7
	}
	matCoeff := project.MaterialCoeff
	if matCoeff <= 0 {
		matCoeff = 1.07
	}

	thinBorders := []excelize.Border{
		{Type: "left", Color: "94A3B8", Style: 1},
		{Type: "right", Color: "94A3B8", Style: 1},
		{Type: "top", Color: "94A3B8", Style: 1},
		{Type: "bottom", Color: "94A3B8", Style: 1},
	}

	headerStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Family: "Times New Roman", Bold: true, Size: 10, Color: "0F172A"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#CBD5E1"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center", WrapText: true},
		Border:    thinBorders,
	})
	secStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Family: "Times New Roman", Bold: true, Size: 10, Color: "1E3A8A"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#DBEAFE"}, Pattern: 1},
		Alignment: &excelize.Alignment{Vertical: "center", WrapText: true},
		Border:    thinBorders,
	})
	workRowStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Family: "Times New Roman", Bold: true, Size: 10, Color: "0F172A"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#F1F5F9"}, Pattern: 1},
		Alignment: &excelize.Alignment{Vertical: "center", WrapText: true},
		Border:    thinBorders,
	})
	workNumStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Family: "Times New Roman", Bold: true, Size: 10, Color: "0F172A"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#F1F5F9"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "right", Vertical: "center"},
		NumFmt:    4,
		Border:    thinBorders,
	})
	matRowStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Family: "Times New Roman", Size: 10, Color: "1E293B"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#FFFFFF"}, Pattern: 1},
		Alignment: &excelize.Alignment{Vertical: "center", WrapText: true},
		Border:    thinBorders,
	})
	matNumStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Family: "Times New Roman", Size: 10, Color: "1E293B"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#FFFFFF"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "right", Vertical: "center"},
		NumFmt:    4,
		Border:    thinBorders,
	})
	mehRowStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Family: "Times New Roman", Size: 10, Color: "78350F"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#FEFCE8"}, Pattern: 1},
		Alignment: &excelize.Alignment{Vertical: "center", WrapText: true},
		Border:    thinBorders,
	})
	mehNumStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Family: "Times New Roman", Size: 10, Color: "78350F"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#FEFCE8"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "right", Vertical: "center"},
		NumFmt:    4,
		Border:    thinBorders,
	})
	secTotalStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Family: "Times New Roman", Bold: true, Size: 10, Color: "14532D"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#DCFCE7"}, Pattern: 1},
		Alignment: &excelize.Alignment{Vertical: "center"},
		NumFmt:    4,
		Border:    thinBorders,
	})
	subTotalStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Family: "Times New Roman", Size: 10, Color: "334155"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#F0FDF4"}, Pattern: 1},
		Alignment: &excelize.Alignment{Vertical: "center"},
		NumFmt:    4,
		Border:    thinBorders,
	})
	grandTotalStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Family: "Times New Roman", Bold: true, Size: 11, Color: "1E3A8A"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"#E0F2FE"}, Pattern: 1},
		Alignment: &excelize.Alignment{Vertical: "center"},
		NumFmt:    4,
		Border:    thinBorders,
	})
	boldStyle, _ := f.NewStyle(&excelize.Style{
		Font: &excelize.Font{Family: "Times New Roman", Bold: true, Size: 10},
	})
	boldNumStyle, _ := f.NewStyle(&excelize.Style{
		Font:   &excelize.Font{Family: "Times New Roman", Bold: true, Size: 10},
		NumFmt: 4,
	})
	centerTextStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Family: "Times New Roman", Bold: true, Size: 11},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center", WrapText: true},
	})
	subCenterStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Family: "Times New Roman", Bold: true, Size: 10},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
	})

	// ЛИСТ 1: Дефектовка №1
	shDef := "Дефектовка №1"
	f.SetSheetName("Sheet1", shDef)

	f.SetCellValue(shDef, "A1", workCoeff)
	f.SetCellValue(shDef, "B1", "Коэфф. для стоимости работ")
	f.SetCellValue(shDef, "C1", "Трудозатр, чел/час:")
	f.SetCellValue(shDef, "E1", 0)
	f.SetCellValue(shDef, "G1", "Работа")
	f.SetCellValue(shDef, "I1", "Материал")
	f.SetCellValue(shDef, "J1", "Всего")
	f.SetCellValue(shDef, "P1", "type")

	f.SetCellValue(shDef, "A2", matCoeff)
	f.SetCellValue(shDef, "B2", "Коэфф. для стоимости материалов")
	f.SetCellValue(shDef, "C2", "Мат-лы, тонн:")
	f.SetCellValue(shDef, "E2", 0)
	f.SetCellValue(shDef, "F2", "См. стоимость:")
	f.SetCellValue(shDef, "P2", "itogi")

	f.SetCellValue(shDef, "A3", 0)
	f.SetCellValue(shDef, "B3", "ВНС")
	f.SetCellValue(shDef, "C3", "Мусор, тонн:")
	f.SetCellValue(shDef, "E3", 0)
	f.SetCellValue(shDef, "F3", "План. затраты:")
	f.SetCellValue(shDef, "P3", "itogi")

	f.SetCellValue(shDef, "A4", 0)
	f.SetCellValue(shDef, "B4", "ЛНИ")
	f.SetCellValue(shDef, "F4", "УЧР / УЧП:")
	f.SetCellValue(shDef, "P4", "itogi")

	f.SetCellValue(shDef, "A5", project.Name)
	f.SetCellStyle(shDef, "A5", "A5", boldStyle)
	f.SetCellValue(shDef, "I5", "Столбцы сметы")
	f.SetCellValue(shDef, "P5", "ved")

	headersDef := []string{
		"№ п/п", "Наименование работ, материалов, затрат", "ед. изм.", "Кол-во",
		"Цена", "Стоимость", "", "k", "Сметная цена", "Сметная стоимость", "Примечание / КП",
	}
	for idx, h := range headersDef {
		cell, _ := excelize.CoordinatesToCellName(idx+1, 6)
		f.SetCellValue(shDef, cell, h)
	}
	f.SetCellStyle(shDef, "A6", "K6", headerStyle)
	f.SetCellValue(shDef, "P6", "shapka")

	colNums := []interface{}{1, 2, 3, 4, 5, 6, nil, nil, 5, 6, nil}
	for idx, num := range colNums {
		if num != nil {
			cell, _ := excelize.CoordinatesToCellName(idx+1, 7)
			f.SetCellValue(shDef, cell, num)
		}
	}
	f.SetCellStyle(shDef, "A7", "K7", headerStyle)
	f.SetCellValue(shDef, "P7", "shapka")

	row := 8
	var secPlanCells, secSellCells []string

	for sIdx, sec := range project.Sections {
		f.SetCellValue(shDef, fmt.Sprintf("A%d", row), sIdx+1)
		f.SetCellValue(shDef, fmt.Sprintf("B%d", row), "Раздел: "+sec.Name)
		f.SetCellValue(shDef, fmt.Sprintf("P%d", row), "razd")
		f.SetCellStyle(shDef, fmt.Sprintf("A%d", row), fmt.Sprintf("K%d", row), secStyle)
		row++

		firstDataRow := row
		workNum := 0

		writeDefRow := func(numLabel string, it *domain.Item) {
			marker := "pr"
			rStyle, nStyle := workRowStyle, workNumStyle
			defaultKFormula := "=$A$1"
			defaultKVal := workCoeff
			if it.Type == "Материалы" {
				marker = "mat"
				rStyle, nStyle = matRowStyle, matNumStyle
				defaultKFormula = "=$A$2"
				defaultKVal = matCoeff
			} else if it.Type == "Механизмы" {
				marker = "meh"
				rStyle, nStyle = mehRowStyle, mehNumStyle
				defaultKFormula = "=$A$2"
				defaultKVal = matCoeff
			}

			f.SetCellValue(shDef, fmt.Sprintf("A%d", row), numLabel)
			f.SetCellValue(shDef, fmt.Sprintf("B%d", row), it.Description)
			f.SetCellValue(shDef, fmt.Sprintf("C%d", row), it.Unit)
			f.SetCellValue(shDef, fmt.Sprintf("D%d", row), it.Quantity)
			f.SetCellValue(shDef, fmt.Sprintf("E%d", row), it.CostUnitPrice)
			_ = f.SetCellFormula(shDef, fmt.Sprintf("F%d", row), fmt.Sprintf("ROUND(E%d*ROUND(D%d,2),2)", row, row))
			f.SetCellValue(shDef, fmt.Sprintf("G%d", row), "дс")

			kVal := it.Coeff
			if kVal == 0 || math.Abs(kVal-defaultKVal) < 0.0001 {
				_ = f.SetCellFormula(shDef, fmt.Sprintf("H%d", row), defaultKFormula)
			} else {
				f.SetCellValue(shDef, fmt.Sprintf("H%d", row), kVal)
			}

			_ = f.SetCellFormula(shDef, fmt.Sprintf("I%d", row), fmt.Sprintf("ROUND(E%d*H%d,2)", row, row))
			_ = f.SetCellFormula(shDef, fmt.Sprintf("J%d", row), fmt.Sprintf("ROUND(I%d*ROUND(D%d,2),2)", row, row))
			f.SetCellValue(shDef, fmt.Sprintf("K%d", row), it.Note)
			f.SetCellValue(shDef, fmt.Sprintf("P%d", row), marker)

			f.SetCellStyle(shDef, fmt.Sprintf("A%d", row), fmt.Sprintf("K%d", row), rStyle)
			f.SetCellStyle(shDef, fmt.Sprintf("E%d", row), fmt.Sprintf("F%d", row), nStyle)
			f.SetCellStyle(shDef, fmt.Sprintf("I%d", row), fmt.Sprintf("J%d", row), nStyle)
			if len([]rune(it.Description)) > 55 {
				_ = f.SetRowHeight(shDef, row, 28)
			}
			row++
		}

		for _, it := range sec.Items {
			if it.ParentID != nil {
				continue
			}
			workNum++
			writeDefRow(fmt.Sprintf("%d", workNum), it)

			subNum := 0
			for _, ch := range sec.Items {
				if ch.ParentID == nil || *ch.ParentID != it.ID {
					continue
				}
				subNum++
				writeDefRow(fmt.Sprintf("%d,%d", workNum, subNum), ch)
			}
		}

		lastDataRow := row - 1
		if lastDataRow < firstDataRow {
			lastDataRow = firstDataRow
		}

		// Итоги по разделу формулами SUM и SUMIF
				irazdRow := row
		_ = f.MergeCell(shDef, fmt.Sprintf("H%d", row), fmt.Sprintf("I%d", row))
		f.SetCellValue(shDef, fmt.Sprintf("B%d", row), "Итого по разделу:")
		_ = f.SetCellFormula(shDef, fmt.Sprintf("F%d", row), fmt.Sprintf("SUM(F%d:F%d)", firstDataRow, lastDataRow))
		f.SetCellValue(shDef, fmt.Sprintf("H%d", row), "Итого по разделу:")
		_ = f.SetCellFormula(shDef, fmt.Sprintf("J%d", row), fmt.Sprintf("SUM(J%d:J%d)", firstDataRow, lastDataRow))
		f.SetCellValue(shDef, fmt.Sprintf("P%d", row), "irazd")
		f.SetCellStyle(shDef, fmt.Sprintf("A%d", row), fmt.Sprintf("K%d", row), secTotalStyle)
		secPlanCells = append(secPlanCells, fmt.Sprintf("F%d", row))
		secSellCells = append(secSellCells, fmt.Sprintf("J%d", row))
		row++

		irazdpRow := row
		_ = f.MergeCell(shDef, fmt.Sprintf("H%d", row), fmt.Sprintf("I%d", row))
		f.SetCellValue(shDef, fmt.Sprintf("B%d", row), "в т.ч. стоимость работ:")
		_ = f.SetCellFormula(shDef, fmt.Sprintf("F%d", row), fmt.Sprintf(`SUMIF(P%d:P%d,"pr",F%d:F%d)`, firstDataRow, lastDataRow, firstDataRow, lastDataRow))
		f.SetCellValue(shDef, fmt.Sprintf("H%d", row), "в т.ч. стоимость работ:")
		_ = f.SetCellFormula(shDef, fmt.Sprintf("J%d", row), fmt.Sprintf(`SUMIF(P%d:P%d,"pr",J%d:J%d)`, firstDataRow, lastDataRow, firstDataRow, lastDataRow))
		f.SetCellValue(shDef, fmt.Sprintf("P%d", row), "irazdp")
		f.SetCellStyle(shDef, fmt.Sprintf("A%d", row), fmt.Sprintf("K%d", row), subTotalStyle)
		row++

		_ = f.MergeCell(shDef, fmt.Sprintf("H%d", row), fmt.Sprintf("I%d", row))
		f.SetCellValue(shDef, fmt.Sprintf("B%d", row), "в т.ч. стоимость материалов:")
		_ = f.SetCellFormula(shDef, fmt.Sprintf("F%d", row), fmt.Sprintf("F%d-F%d", irazdRow, irazdpRow))
		f.SetCellValue(shDef, fmt.Sprintf("H%d", row), "в т.ч. стоимость материалов:")
		_ = f.SetCellFormula(shDef, fmt.Sprintf("J%d", row), fmt.Sprintf("J%d-J%d", irazdRow, irazdpRow))
		f.SetCellValue(shDef, fmt.Sprintf("P%d", row), "irazdm")
		f.SetCellStyle(shDef, fmt.Sprintf("A%d", row), fmt.Sprintf("K%d", row), subTotalStyle)
		row++
	}
		// Подвал ведомости и сметы с формулами
	lastTableRow := row - 1
	if lastTableRow < 8 {
		lastTableRow = 8
	}

	planSumFormula := "0"
	sellSumFormula := "0"
	if len(secPlanCells) > 0 {
		planSumFormula = fmt.Sprintf("SUM(%s)", strings.Join(secPlanCells, ","))
		sellSumFormula = fmt.Sprintf("SUM(%s)", strings.Join(secSellCells, ","))
	}

	itogRow := row
	_ = f.MergeCell(shDef, fmt.Sprintf("H%d", row), fmt.Sprintf("I%d", row))
	f.SetCellValue(shDef, fmt.Sprintf("B%d", row), "Итого по разделам:")
	_ = f.SetCellFormula(shDef, fmt.Sprintf("F%d", row), planSumFormula)
	f.SetCellValue(shDef, fmt.Sprintf("H%d", row), "Итого по разделам:")
	_ = f.SetCellFormula(shDef, fmt.Sprintf("J%d", row), sellSumFormula)
	f.SetCellValue(shDef, fmt.Sprintf("P%d", row), "itog")
	f.SetCellStyle(shDef, fmt.Sprintf("A%d", row), fmt.Sprintf("K%d", row), secTotalStyle)
	row++

	itogpRow := row
	_ = f.MergeCell(shDef, fmt.Sprintf("H%d", row), fmt.Sprintf("I%d", row))
	f.SetCellValue(shDef, fmt.Sprintf("B%d", row), "в т.ч. стоимость работ:")
	_ = f.SetCellFormula(shDef, fmt.Sprintf("F%d", row), fmt.Sprintf(`SUMIF(P8:P%d,"pr",F8:F%d)`, lastTableRow, lastTableRow))
	f.SetCellValue(shDef, fmt.Sprintf("H%d", row), "в т.ч. стоимость работ:")
	_ = f.SetCellFormula(shDef, fmt.Sprintf("J%d", row), fmt.Sprintf(`SUMIF(P8:P%d,"pr",J8:J%d)`, lastTableRow, lastTableRow))
	f.SetCellValue(shDef, fmt.Sprintf("P%d", row), "itogp")
	f.SetCellStyle(shDef, fmt.Sprintf("A%d", row), fmt.Sprintf("K%d", row), subTotalStyle)
	row++

	_ = f.MergeCell(shDef, fmt.Sprintf("H%d", row), fmt.Sprintf("I%d", row))
	f.SetCellValue(shDef, fmt.Sprintf("B%d", row), "в т.ч. стоимость материалов:")
	_ = f.SetCellFormula(shDef, fmt.Sprintf("F%d", row), fmt.Sprintf("F%d-F%d", itogRow, itogpRow))
	f.SetCellValue(shDef, fmt.Sprintf("H%d", row), "в т.ч. стоимость материалов:")
	_ = f.SetCellFormula(shDef, fmt.Sprintf("J%d", row), fmt.Sprintf("J%d-J%d", itogRow, itogpRow))
	f.SetCellValue(shDef, fmt.Sprintf("P%d", row), "itogm")
	f.SetCellStyle(shDef, fmt.Sprintf("A%d", row), fmt.Sprintf("K%d", row), subTotalStyle)
	row++

	nrRow := row
	f.SetCellValue(shDef, fmt.Sprintf("B%d", row), "Прочие расходы:")
	f.SetCellValue(shDef, fmt.Sprintf("D%d", row), 0)
	f.SetCellValue(shDef, fmt.Sprintf("F%d", row), 0)
	f.SetCellValue(shDef, fmt.Sprintf("P%d", row), "nr")
	row++

	f.SetCellValue(shDef, fmt.Sprintf("B%d", row), "Итого по ведомости:")
	_ = f.SetCellFormula(shDef, fmt.Sprintf("F%d", row), fmt.Sprintf("F%d+F%d", itogRow, nrRow))
	f.SetCellValue(shDef, fmt.Sprintf("P%d", row), "ived")
	f.SetCellStyle(shDef, fmt.Sprintf("A%d", row), fmt.Sprintf("K%d", row), secTotalStyle)
	row++

	f.SetCellValue(shDef, fmt.Sprintf("B%d", row), "Надбавки и скидки для сметы (Подвал сметы)")
	f.SetCellStyle(shDef, fmt.Sprintf("A%d", row), fmt.Sprintf("K%d", row), secStyle)
	row++

	smitograzdRow := row
	f.SetCellValue(shDef, fmt.Sprintf("B%d", row), "Итого по разделам:")
	_ = f.SetCellFormula(shDef, fmt.Sprintf("J%d", row), fmt.Sprintf("J%d", itogRow))
	f.SetCellValue(shDef, fmt.Sprintf("P%d", row), "smitograzd")
	f.SetCellStyle(shDef, fmt.Sprintf("A%d", row), fmt.Sprintf("K%d", row), grandTotalStyle)
	row++

	vatRate := project.VatRate
	smitogRow := row
	f.SetCellValue(shDef, fmt.Sprintf("B%d", row), "Всего по смете:")
	if vatRate > 0 {
		_ = f.SetCellFormula(shDef, fmt.Sprintf("J%d", row), fmt.Sprintf("ROUND(J%d*(1+%v/100),2)", smitograzdRow, vatRate))
	} else {
		_ = f.SetCellFormula(shDef, fmt.Sprintf("J%d", row), fmt.Sprintf("J%d", smitograzdRow))
	}
	f.SetCellValue(shDef, fmt.Sprintf("P%d", row), "smitog")
	f.SetCellStyle(shDef, fmt.Sprintf("A%d", row), fmt.Sprintf("K%d", row), grandTotalStyle)
	row++

	f.SetCellValue(shDef, fmt.Sprintf("B%d", row), "в том числе НДС:")
	if vatRate > 0 {
		_ = f.SetCellFormula(shDef, fmt.Sprintf("J%d", row), fmt.Sprintf("ROUND(J%d-J%d,2)", smitogRow, smitograzdRow))
	} else {
		f.SetCellValue(shDef, fmt.Sprintf("J%d", row), "не облагается")
	}
	f.SetCellValue(shDef, fmt.Sprintf("P%d", row), "nds")
	row++
	f.SetCellValue(shDef, fmt.Sprintf("P%d", row), "endall")

	// Формулы в шапке Дефектовка №1 (строки 2–4)
	_ = f.SetCellFormula(shDef, "G2", fmt.Sprintf("J%d", itogpRow))
	_ = f.SetCellFormula(shDef, "I2", "J2-G2")
	_ = f.SetCellFormula(shDef, "J2", fmt.Sprintf("J%d", smitogRow))

	_ = f.SetCellFormula(shDef, "G3", fmt.Sprintf("F%d", itogpRow))
	_ = f.SetCellFormula(shDef, "I3", "J3-G3")
	_ = f.SetCellFormula(shDef, "J3", fmt.Sprintf("F%d", itogRow))

	_ = f.SetCellFormula(shDef, "I4", "IF(J2=0,0,J4/J2)")
	_ = f.SetCellFormula(shDef, "J4", "ROUND(J2-J3,2)")

	f.SetCellStyle(shDef, "G1", "J1", headerStyle)
	f.SetCellStyle(shDef, "G2", "J3", boldNumStyle)
	f.SetCellStyle(shDef, "J4", "J4", grandTotalStyle)

	f.SetColWidth(shDef, "A", "A", 9)
	f.SetColWidth(shDef, "B", "B", 56)
	f.SetColWidth(shDef, "C", "C", 10)
	f.SetColWidth(shDef, "D", "D", 11)
	f.SetColWidth(shDef, "E", "G", 16)
	f.SetColWidth(shDef, "H", "H", 8)
	f.SetColWidth(shDef, "I", "J", 17)
	f.SetColWidth(shDef, "K", "K", 32)
	_ = f.SetColVisible(shDef, "P", false)

	// ЛИСТЫ 2, 3, 4: Смета №1 (Общая), Смета №1 (Работа), Смета №1 (Материалы)
	todayStr := time.Now().Format("02.01.2006")

	buildSixColSheet := func(sheetName, subtitle, mode string) {
		f.NewSheet(sheetName)

		f.SetCellValue(sheetName, "A1", "Утверждаю:")
		f.SetCellValue(sheetName, "D1", "Согласовано:")
		f.SetCellValue(sheetName, "A2", "Генеральный директор / Подрядчик")
		f.SetCellValue(sheetName, "D2", "Заказчик")
		f.SetCellValue(sheetName, "A3", "_______________________ / _______________________ /")
		f.SetCellValue(sheetName, "D3", "_______________________ / _______________________ /")
		f.SetCellValue(sheetName, "A4", "«___» ______________ 20__ г.              м.п.")
		f.SetCellValue(sheetName, "D4", "«___» ______________ 20__ г.              м.п.")

		_ = f.MergeCell(sheetName, "A5", "F5")
		f.SetCellValue(sheetName, "A5", "Смета № 1")
		f.SetCellStyle(sheetName, "A5", "F5", centerTextStyle)

		_ = f.MergeCell(sheetName, "A6", "F6")
		f.SetCellValue(sheetName, "A6", "на "+project.Name)
		f.SetCellStyle(sheetName, "A6", "F6", centerTextStyle)
		_ = f.SetRowHeight(sheetName, 6, 28)

		if subtitle != "" {
			_ = f.MergeCell(sheetName, "A7", "F7")
			f.SetCellValue(sheetName, "A7", subtitle)
			f.SetCellStyle(sheetName, "A7", "F7", subCenterStyle)
		}

		f.SetCellValue(sheetName, "A8", "Основание: Договор подряда № _____ от "+todayStr)
		f.SetCellValue(sheetName, "E9", "Сметная стоимость:")
		f.SetCellStyle(sheetName, "E9", "F9", boldNumStyle)

		cols := []string{"№ п/п", "Наименование работ, материалов, затрат", "Ед. изм.", "Кол-во", "Цена", "Стоимость"}
		for idx, h := range cols {
			cell, _ := excelize.CoordinatesToCellName(idx+1, 11)
			f.SetCellValue(sheetName, cell, h)
		}
		f.SetCellStyle(sheetName, "A11", "F11", headerStyle)
		_ = f.SetRowHeight(sheetName, 11, 24)

		for idx := 1; idx <= 6; idx++ {
			cell, _ := excelize.CoordinatesToCellName(idx, 12)
			f.SetCellValue(sheetName, cell, idx)
		}
		f.SetCellStyle(sheetName, "A12", "F12", headerStyle)

		r := 13
		var sheetSecCells []string

		for sIdx, sec := range project.Sections {
			hasItems := false
			for _, it := range sec.Items {
				if mode == "all" || (mode == "work" && it.Type == "Работа") || (mode == "mat" && it.Type != "Работа") {
					hasItems = true
					break
				}
			}
			if !hasItems {
				continue
			}

			f.SetCellValue(sheetName, fmt.Sprintf("A%d", r), sIdx+1)
			f.SetCellValue(sheetName, fmt.Sprintf("B%d", r), "Раздел: "+sec.Name)
			f.SetCellStyle(sheetName, fmt.Sprintf("A%d", r), fmt.Sprintf("F%d", r), secStyle)
			_ = f.SetRowHeight(sheetName, r, 22)
			r++

			secStartRow := r
			wNum := 0
			for _, it := range sec.Items {
				if it.ParentID != nil {
					continue
				}
				wNum++
				if mode == "all" || (mode == "work" && it.Type == "Работа") || (mode == "mat" && it.Type != "Работа") {
					rSt, nSt := workRowStyle, workNumStyle
					if it.Type != "Работа" {
						rSt, nSt = matRowStyle, matNumStyle
					}
					f.SetCellValue(sheetName, fmt.Sprintf("A%d", r), fmt.Sprintf("%d", wNum))
					f.SetCellValue(sheetName, fmt.Sprintf("B%d", r), it.Description)
					f.SetCellValue(sheetName, fmt.Sprintf("C%d", r), it.Unit)
					f.SetCellValue(sheetName, fmt.Sprintf("D%d", r), it.Quantity)
					f.SetCellValue(sheetName, fmt.Sprintf("E%d", r), it.UnitPrice)
					_ = f.SetCellFormula(sheetName, fmt.Sprintf("F%d", r), fmt.Sprintf("ROUND(E%d*ROUND(D%d,2),2)", r, r))
					f.SetCellStyle(sheetName, fmt.Sprintf("A%d", r), fmt.Sprintf("F%d", r), rSt)
					f.SetCellStyle(sheetName, fmt.Sprintf("E%d", r), fmt.Sprintf("F%d", r), nSt)
					if len([]rune(it.Description)) > 65 {
						_ = f.SetRowHeight(sheetName, r, 30)
					}
					r++
				}
				sNum := 0
				for _, ch := range sec.Items {
					if ch.ParentID == nil || *ch.ParentID != it.ID {
						continue
					}
					sNum++
					if mode == "all" || (mode == "work" && ch.Type == "Работа") || (mode == "mat" && ch.Type != "Работа") {
						f.SetCellValue(sheetName, fmt.Sprintf("A%d", r), fmt.Sprintf("%d,%d", wNum, sNum))
						f.SetCellValue(sheetName, fmt.Sprintf("B%d", r), ch.Description)
						f.SetCellValue(sheetName, fmt.Sprintf("C%d", r), ch.Unit)
						f.SetCellValue(sheetName, fmt.Sprintf("D%d", r), ch.Quantity)
						f.SetCellValue(sheetName, fmt.Sprintf("E%d", r), ch.UnitPrice)
						_ = f.SetCellFormula(sheetName, fmt.Sprintf("F%d", r), fmt.Sprintf("ROUND(E%d*ROUND(D%d,2),2)", r, r))
						f.SetCellStyle(sheetName, fmt.Sprintf("A%d", r), fmt.Sprintf("F%d", r), matRowStyle)
						f.SetCellStyle(sheetName, fmt.Sprintf("E%d", r), fmt.Sprintf("F%d", r), matNumStyle)
						if len([]rune(ch.Description)) > 65 {
							_ = f.SetRowHeight(sheetName, r, 30)
						}
						r++
					}
				}
			}

			secEndRow := r - 1
			if secEndRow < secStartRow {
				secEndRow = secStartRow
			}
						f.SetCellValue(sheetName, fmt.Sprintf("B%d", r), "Итого по разделу «"+sec.Name+"»:")
			_ = f.SetCellFormula(sheetName, fmt.Sprintf("F%d", r), fmt.Sprintf("SUM(F%d:F%d)", secStartRow, secEndRow))
			f.SetCellStyle(sheetName, fmt.Sprintf("A%d", r), fmt.Sprintf("F%d", r), secTotalStyle)
			sheetSecCells = append(sheetSecCells, fmt.Sprintf("F%d", r))
			r++
		}

		allSecFormula := "0"
		if len(sheetSecCells) > 0 {
			allSecFormula = fmt.Sprintf("SUM(%s)", strings.Join(sheetSecCells, ","))
		}

		subTotRow := r
		f.SetCellValue(sheetName, fmt.Sprintf("B%d", r), "Итого по разделам:")
		_ = f.SetCellFormula(sheetName, fmt.Sprintf("F%d", r), allSecFormula)
		f.SetCellStyle(sheetName, fmt.Sprintf("A%d", r), fmt.Sprintf("F%d", r), secTotalStyle)
		r++

		grandRow := r
		f.SetCellValue(sheetName, fmt.Sprintf("B%d", r), "Всего по смете:")
		if vatRate > 0 {
			_ = f.SetCellFormula(sheetName, fmt.Sprintf("F%d", r), fmt.Sprintf("ROUND(F%d*(1+%v/100),2)", subTotRow, vatRate))
		} else {
			_ = f.SetCellFormula(sheetName, fmt.Sprintf("F%d", r), fmt.Sprintf("F%d", subTotRow))
		}
		f.SetCellStyle(sheetName, fmt.Sprintf("A%d", r), fmt.Sprintf("F%d", r), grandTotalStyle)
		r++

		f.SetCellValue(sheetName, fmt.Sprintf("B%d", r), "в том числе НДС:")
		if vatRate > 0 {
			_ = f.SetCellFormula(sheetName, fmt.Sprintf("F%d", r), fmt.Sprintf("ROUND(F%d-F%d,2)", grandRow, subTotRow))
		} else {
			f.SetCellValue(sheetName, fmt.Sprintf("F%d", r), "не облагается")
		}
		f.SetCellStyle(sheetName, fmt.Sprintf("A%d", r), fmt.Sprintf("F%d", r), matRowStyle)

		_ = f.SetCellFormula(sheetName, "F9", fmt.Sprintf("F%d", grandRow))

		f.SetColWidth(sheetName, "A", "A", 9)
		f.SetColWidth(sheetName, "B", "B", 64)
		f.SetColWidth(sheetName, "C", "C", 10)
		f.SetColWidth(sheetName, "D", "D", 11)
		f.SetColWidth(sheetName, "E", "F", 16)
	}

	buildSixColSheet("Смета №1", "", "all")
	buildSixColSheet("Смета №1 (Работа)", "РАБОТА", "work")
	buildSixColSheet("Смета №1 (Материалы)", "МАТЕРИАЛ", "mat")

	// ЛИСТ 5: ФОТ
	shFot := "ФОТ"
	f.NewSheet(shFot)
	f.SetCellValue(shFot, "A1", "Утверждаю:")
	f.SetCellValue(shFot, "A2", "Руководитель / Подрядчик")
	f.SetCellValue(shFot, "A3", "_______________________ / _______________________ /")
	f.SetCellValue(shFot, "A4", "«___» ______________ 20__ г.              м.п.")
	f.SetCellValue(shFot, "B5", "Ведомость № 1")
	f.SetCellStyle(shFot, "B5", "B5", boldStyle)
	f.SetCellValue(shFot, "A6", "Фонд оплаты труда по объекту")
	f.SetCellValue(shFot, "A7", project.Name)
	f.SetCellStyle(shFot, "A6", "A7", boldStyle)

	fotCols := []string{"№ п/п", "Наименование работ", "Кол-во", "Ед. изм.", "Цена", "Стоимость"}
	for idx, h := range fotCols {
		cell, _ := excelize.CoordinatesToCellName(idx+1, 9)
		f.SetCellValue(shFot, cell, h)
	}
	f.SetCellStyle(shFot, "A9", "F9", headerStyle)

	for idx := 1; idx <= 6; idx++ {
		cell, _ := excelize.CoordinatesToCellName(idx, 10)
		f.SetCellValue(shFot, cell, idx)
	}
	f.SetCellStyle(shFot, "A10", "F10", headerStyle)

	rFot := 11
	var fotSecCells []string

	for sIdx, sec := range project.Sections {
		hasWorks := false
		for _, it := range sec.Items {
			if it.ParentID == nil && it.Type == "Работа" && !it.IsPercentOfWorks {
				hasWorks = true
				break
			}
		}
		if !hasWorks {
			continue
		}

		f.SetCellValue(shFot, fmt.Sprintf("A%d", rFot), sIdx+1)
		f.SetCellValue(shFot, fmt.Sprintf("B%d", rFot), "Раздел: "+sec.Name)
		f.SetCellStyle(shFot, fmt.Sprintf("A%d", rFot), fmt.Sprintf("F%d", rFot), secStyle)
		rFot++

		fotStartRow := rFot
		wNum := 0
		for _, it := range sec.Items {
			if it.ParentID != nil || it.Type != "Работа" || it.IsPercentOfWorks {
				continue
			}
			wNum++
			f.SetCellValue(shFot, fmt.Sprintf("A%d", rFot), wNum)
			f.SetCellValue(shFot, fmt.Sprintf("B%d", rFot), it.Description)
			f.SetCellValue(shFot, fmt.Sprintf("C%d", rFot), it.Quantity)
			f.SetCellValue(shFot, fmt.Sprintf("D%d", rFot), it.Unit)
			f.SetCellValue(shFot, fmt.Sprintf("E%d", rFot), it.CostUnitPrice)
			_ = f.SetCellFormula(shFot, fmt.Sprintf("F%d", rFot), fmt.Sprintf("ROUND(E%d*ROUND(C%d,2),2)", rFot, rFot))
			f.SetCellStyle(shFot, fmt.Sprintf("A%d", rFot), fmt.Sprintf("F%d", rFot), workRowStyle)
			f.SetCellStyle(shFot, fmt.Sprintf("E%d", rFot), fmt.Sprintf("F%d", rFot), workNumStyle)
			rFot++
		}

		fotEndRow := rFot - 1
		f.SetCellValue(shFot, fmt.Sprintf("B%d", rFot), "Итого по разделу «"+sec.Name+"»:")
		_ = f.SetCellFormula(shFot, fmt.Sprintf("F%d", rFot), fmt.Sprintf("SUM(F%d:F%d)", fotStartRow, fotEndRow))
		f.SetCellStyle(shFot, fmt.Sprintf("A%d", rFot), fmt.Sprintf("F%d", rFot), secTotalStyle)
		fotSecCells = append(fotSecCells, fmt.Sprintf("F%d", rFot))
		rFot++
	}

	fotAllFormula := "0"
	if len(fotSecCells) > 0 {
		fotAllFormula = fmt.Sprintf("SUM(%s)", strings.Join(fotSecCells, ","))
	}

	f.SetCellValue(shFot, fmt.Sprintf("B%d", rFot), "Всего по ведомости:")
	_ = f.SetCellFormula(shFot, fmt.Sprintf("F%d", rFot), fotAllFormula)
	f.SetCellStyle(shFot, fmt.Sprintf("A%d", rFot), fmt.Sprintf("F%d", rFot), grandTotalStyle)

	f.SetColWidth(shFot, "A", "A", 9)
	f.SetColWidth(shFot, "B", "B", 56)
	f.SetColWidth(shFot, "C", "D", 11)
	f.SetColWidth(shFot, "E", "F", 16)

	return f.Write(w)
}

func (exp *Exporter) ExportToBuffer(project *domain.Project) (*bytes.Buffer, error) {
	var buf bytes.Buffer
	if err := exp.ExportProjectToWriter(project, &buf); err != nil {
		return nil, err
	}
	return &buf, nil
}




