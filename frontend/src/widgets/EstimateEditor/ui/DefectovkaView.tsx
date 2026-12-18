import { Fragment, useMemo, useState } from "react";
import { estimateApi } from "../../../api/estimateApi";
import type { Item, Project, Section } from "../../../types/estimate";
import { formatMoney } from "../../../utils/estimateCalculations";

interface DefectovkaViewProps {
  project: Project;
  isInWork: boolean;
  onProjectChange: React.Dispatch<React.SetStateAction<Project | null>>;
  onAddSection: (name: string) => Promise<void>;
  onAddWork: (sectionId: string) => Promise<void>;
  onAddSubItem: (
    workItem: Item,
    itemType: "Материалы" | "Механизмы",
  ) => Promise<void>;
  onUpdateItem: (item: Item) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
  onOpenItemAction: (item: Item, tab: "task" | "supply") => void;
}

type SheetMode =
  | "defectovka"
  | "smeta_all"
  | "smeta_work"
  | "smeta_mat"
  | "fot";

export function DefectovkaView({
  project,
  isInWork,
  onProjectChange,
  onAddSection,
  onAddWork,
  onAddSubItem,
  onUpdateItem,
  onDeleteItem,
  onOpenItemAction,
}: DefectovkaViewProps) {
  const [sheetMode, setSheetMode] = useState<SheetMode>("defectovka");
  const [workCoeff, setWorkCoeff] = useState<number>(project.work_coeff || 1.7);
  const [materialCoeff, setMaterialCoeff] = useState<number>(
    project.material_coeff || 1.07,
  );
  const [applyingCoeffs, setApplyingCoeffs] = useState(false);
  const [newSectionName, setNewSectionName] = useState("");

  const sections = project.sections || [];

  const summary = useMemo(() => {
    let planWork = 0;
    let planMat = 0;
    let sellWork = 0;
    let sellMat = 0;

    sections.forEach((sec) => {
      (sec.items || []).forEach((it) => {
        const isWork = it.type === "Работа";
        const pTotal =
          Number(it.cost_total) ||
          Math.round((it.cost_unit_price || 0) * it.quantity * 100) / 100;
        const sTotal =
          Number(it.total_cost) ||
          Math.round((it.unit_price || 0) * it.quantity * 100) / 100;
        if (isWork) {
          planWork += pTotal;
          sellWork += sTotal;
        } else {
          planMat += pTotal;
          sellMat += sTotal;
        }
      });
    });

    const planTotal = planWork + planMat;
    const sellTotal = sellWork + sellMat;
    const profit = sellTotal - planTotal;
    const marginPct =
      sellTotal > 0 ? Math.round((profit / sellTotal) * 10000) / 100 : 0;

    return {
      planWork,
      planMat,
      planTotal,
      sellWork,
      sellMat,
      sellTotal,
      profit,
      marginPct,
    };
  }, [sections]);

  const handleApplyGlobalCoeffs = async () => {
    if (isInWork) return;
    setApplyingCoeffs(true);
    try {
      const updated = await estimateApi.updateProjectCoeffs(
        project.id,
        workCoeff,
        materialCoeff,
      );
      onProjectChange(updated);
    } catch (err: any) {
      alert(err?.message || "Ошибка применения коэффициентов");
    } finally {
      setApplyingCoeffs(false);
    }
  };

  const handleCellBlur = async (
    sec: Section,
    item: Item,
    patch: {
      description?: string;
      unit?: string;
      quantity?: number;
      cost_unit_price?: number;
      coeff?: number;
      note?: string;
    },
  ) => {
    if (isInWork) return;
    const nextQty =
      patch.quantity !== undefined ? patch.quantity : item.quantity;
    const nextCostPrice =
      patch.cost_unit_price !== undefined
        ? patch.cost_unit_price
        : item.cost_unit_price;
    const nextCoeff =
      patch.coeff !== undefined
        ? patch.coeff
        : item.coeff || (item.type === "Работа" ? workCoeff : materialCoeff);
    const nextNote = patch.note !== undefined ? patch.note : item.note || "";

    const nextCostTotal = Math.round(nextQty * nextCostPrice * 100) / 100;
    const nextSellPrice = Math.round(nextCostPrice * nextCoeff * 100) / 100;
    const nextSellTotal = Math.round(nextQty * nextSellPrice * 100) / 100;

    const updatedItem: Item = {
      ...item,
      description:
        patch.description !== undefined ? patch.description : item.description,
      unit: patch.unit !== undefined ? patch.unit : item.unit,
      quantity: nextQty,
      cost_unit_price: nextCostPrice,
      cost_total: nextCostTotal,
      coeff: nextCoeff,
      unit_price: nextSellPrice,
      total_cost: nextSellTotal,
      note: nextNote,
    };

    onProjectChange((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        sections: (prev.sections || []).map((s) =>
          s.id === sec.id
            ? {
                ...s,
                items: (s.items || []).map((x) =>
                  x.id === item.id ? updatedItem : x,
                ),
              }
            : s,
        ),
      };
    });

    await onUpdateItem(updatedItem);
    await estimateApi.updateItemDefectovka(item.id, {
      coeff: nextCoeff,
      note: nextNote,
      is_percent_of_works: Boolean(item.is_percent_of_works),
    });
  };
  return (
    <div>
      {/* Верхняя панель управления «Смета 2007»: коэффициенты и матрица итогов 3×3 */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: 14,
          marginBottom: 14,
          padding: 14,
          backgroundColor: "#f8fafc",
          borderRadius: 8,
          border: "1px solid #cbd5e1",
        }}
      >
        <div>
          <div
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: "#0f172a",
              marginBottom: 8,
            }}
          >
            ⚙️ Коэффициенты наценки (Смета 2007)
          </div>
          <div
            style={{
              display: "flex",
              gap: 10,
              alignItems: "center",
              marginBottom: 8,
            }}
          >
            <input
              type="number"
              step="0.01"
              disabled={isInWork}
              value={workCoeff}
              onChange={(e) => setWorkCoeff(Number(e.target.value) || 1)}
              style={{
                width: 78,
                padding: "5px 8px",
                borderRadius: 5,
                border: "1px solid #94a3b8",
                fontWeight: 700,
              }}
            />
            <span style={{ fontSize: 13 }}>Коэфф. для стоимости работ</span>
          </div>
          <div
            style={{
              display: "flex",
              gap: 10,
              alignItems: "center",
              marginBottom: 10,
            }}
          >
            <input
              type="number"
              step="0.01"
              disabled={isInWork}
              value={materialCoeff}
              onChange={(e) => setMaterialCoeff(Number(e.target.value) || 1)}
              style={{
                width: 78,
                padding: "5px 8px",
                borderRadius: 5,
                border: "1px solid #94a3b8",
                fontWeight: 700,
              }}
            />
            <span style={{ fontSize: 13 }}>
              Коэфф. для стоимости материалов
            </span>
          </div>
          {!isInWork && (
            <button
              type="button"
              disabled={applyingCoeffs}
              onClick={handleApplyGlobalCoeffs}
              style={{
                padding: "6px 14px",
                fontSize: 12,
                fontWeight: 700,
                color: "#fff",
                backgroundColor: "#2563eb",
                border: "none",
                borderRadius: 6,
                cursor: "pointer",
              }}
            >
              {applyingCoeffs
                ? "Пересчёт..."
                : "🔄 Применить коэфф. ко всей смете"}
            </button>
          )}
        </div>

        {/* Матрица итогов 3×3: Работа | Материал | Всего */}
        <div
          style={{
            backgroundColor: "#fff",
            borderRadius: 6,
            border: "1px solid #cbd5e1",
            overflow: "hidden",
          }}
        >
          <table
            style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}
          >
            <thead>
              <tr
                style={{
                  backgroundColor: "#f1f5f9",
                  borderBottom: "1px solid #cbd5e1",
                }}
              >
                <th style={{ padding: "6px 10px", textAlign: "left" }}>
                  Показатель
                </th>
                <th style={{ padding: "6px 10px", textAlign: "right" }}>
                  Работа
                </th>
                <th style={{ padding: "6px 10px", textAlign: "right" }}>
                  Материал и мех.
                </th>
                <th style={{ padding: "6px 10px", textAlign: "right" }}>
                  Всего
                </th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                <td
                  style={{
                    padding: "6px 10px",
                    fontWeight: 700,
                    color: "#1e40af",
                  }}
                >
                  См. стоимость:
                </td>
                <td
                  style={{
                    padding: "6px 10px",
                    textAlign: "right",
                    fontWeight: 600,
                  }}
                >
                  {formatMoney(summary.sellWork)}
                </td>
                <td
                  style={{
                    padding: "6px 10px",
                    textAlign: "right",
                    fontWeight: 600,
                  }}
                >
                  {formatMoney(summary.sellMat)}
                </td>
                <td
                  style={{
                    padding: "6px 10px",
                    textAlign: "right",
                    fontWeight: 700,
                    color: "#1e40af",
                  }}
                >
                  {formatMoney(summary.sellTotal)}
                </td>
              </tr>
              <tr style={{ borderBottom: "1px solid #f1f5f9" }}>
                <td
                  style={{
                    padding: "6px 10px",
                    fontWeight: 600,
                    color: "#475569",
                  }}
                >
                  План. затраты:
                </td>
                <td style={{ padding: "6px 10px", textAlign: "right" }}>
                  {formatMoney(summary.planWork)}
                </td>
                <td style={{ padding: "6px 10px", textAlign: "right" }}>
                  {formatMoney(summary.planMat)}
                </td>
                <td
                  style={{
                    padding: "6px 10px",
                    textAlign: "right",
                    fontWeight: 600,
                  }}
                >
                  {formatMoney(summary.planTotal)}
                </td>
              </tr>
              <tr style={{ backgroundColor: "#f0fdf4" }}>
                <td
                  style={{
                    padding: "6px 10px",
                    fontWeight: 700,
                    color: "#15803d",
                  }}
                >
                  Прибыль / УЧР:
                </td>
                <td
                  style={{
                    padding: "6px 10px",
                    textAlign: "right",
                    color: "#15803d",
                  }}
                >
                  {formatMoney(summary.sellWork - summary.planWork)}
                </td>
                <td
                  style={{
                    padding: "6px 10px",
                    textAlign: "right",
                    color: "#15803d",
                  }}
                >
                  {formatMoney(summary.sellMat - summary.planMat)}
                </td>
                <td
                  style={{
                    padding: "6px 10px",
                    textAlign: "right",
                    fontWeight: 700,
                    color: "#15803d",
                  }}
                >
                  {formatMoney(summary.profit)} ({summary.marginPct}%)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Вкладки 5 ведомостей */}
      <div
        style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}
      >
        {[
          { id: "defectovka", label: "📋 Дефектовка (полная)" },
          { id: "smeta_all", label: "📄 Смета №1 (6-графка для Заказчика)" },
          { id: "smeta_work", label: "👷 Смета: Работа" },
          { id: "smeta_mat", label: "📦 Смета: Материалы и мех." },
          { id: "fot", label: "💰 Ведомость ФОТ (для прораба)" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSheetMode(tab.id as SheetMode)}
            style={{
              padding: "6px 12px",
              fontSize: 12,
              fontWeight: sheetMode === tab.id ? 700 : 500,
              backgroundColor: sheetMode === tab.id ? "#0f172a" : "#f1f5f9",
              color: sheetMode === tab.id ? "#fff" : "#334155",
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Таблица Дефектовки / Сметы 2007 */}
      <div
        style={{
          overflowX: "auto",
          border: "1px solid #cbd5e1",
          borderRadius: 8,
          backgroundColor: "#fff",
        }}
      >
        <table
          style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}
        >
          <thead>
            <tr
              style={{
                backgroundColor: "#e2e8f0",
                color: "#0f172a",
                borderBottom: "2px solid #94a3b8",
              }}
            >
              <th
                style={{ padding: "8px 8px", width: 65, textAlign: "center" }}
              >
                № п/п
              </th>
              <th
                style={{
                  padding: "8px 10px",
                  textAlign: "left",
                  minWidth: 280,
                }}
              >
                Наименование работ, материалов, затрат
              </th>
              <th
                style={{ padding: "8px 6px", width: 65, textAlign: "center" }}
              >
                Ед. изм.
              </th>
              <th style={{ padding: "8px 8px", width: 85, textAlign: "right" }}>
                Кол-во
              </th>
              {(sheetMode === "defectovka" || sheetMode === "fot") && (
                <>
                  <th
                    style={{
                      padding: "8px 8px",
                      width: 105,
                      textAlign: "right",
                    }}
                  >
                    {sheetMode === "fot" ? "Цена ФОТ" : "План. цена"}
                  </th>
                  <th
                    style={{
                      padding: "8px 8px",
                      width: 115,
                      textAlign: "right",
                    }}
                  >
                    {sheetMode === "fot" ? "Стоимость ФОТ" : "План. стоим."}
                  </th>
                </>
              )}
              {sheetMode === "defectovka" && (
                <th
                  style={{ padding: "8px 6px", width: 68, textAlign: "center" }}
                >
                  k
                </th>
              )}
              {sheetMode !== "fot" && (
                <>
                  <th
                    style={{
                      padding: "8px 8px",
                      width: 110,
                      textAlign: "right",
                    }}
                  >
                    Смет. цена
                  </th>
                  <th
                    style={{
                      padding: "8px 8px",
                      width: 120,
                      textAlign: "right",
                    }}
                  >
                    Смет. стоим.
                  </th>
                </>
              )}
              {sheetMode === "defectovka" && (
                <>
                  <th
                    style={{
                      padding: "8px 10px",
                      textAlign: "left",
                      minWidth: 180,
                    }}
                  >
                    Примечание / КП
                  </th>
                  <th
                    style={{
                      padding: "8px 6px",
                      width: 145,
                      textAlign: "right",
                    }}
                  >
                    Действия
                  </th>
                </>
              )}
            </tr>
          </thead>

          <tbody>
            {sections.map((sec, secIdx) => {
              const allItems = sec.items || [];
              const works = allItems.filter((i) => !i.parent_id);
              let secPlanSum = 0;
              let secSellSum = 0;

              const renderedRows = works.map((work, wIdx) => {
                const workNum = `${wIdx + 1}`;
                const children = allItems.filter(
                  (c) => c.parent_id === work.id,
                );

                const includeWork =
                  sheetMode === "defectovka" ||
                  sheetMode === "smeta_all" ||
                  sheetMode === "smeta_work" ||
                  (sheetMode === "fot" && !work.is_percent_of_works);
                if (includeWork) {
                  secPlanSum += Number(work.cost_total) || 0;
                  secSellSum += Number(work.total_cost) || 0;
                }

                const filteredChildren = children.filter(() => {
                  if (sheetMode === "smeta_work" || sheetMode === "fot")
                    return false;
                  return true;
                });

                filteredChildren.forEach((ch) => {
                  secPlanSum += Number(ch.cost_total) || 0;
                  secSellSum += Number(ch.total_cost) || 0;
                });

                return (
                  <Fragment key={work.id}>
                    {includeWork && (
                      <tr
                        style={{
                          borderBottom: "1px solid #e2e8f0",
                          backgroundColor: "#fff",
                          fontWeight: 600,
                        }}
                      >
                        <td
                          style={{
                            padding: "6px 8px",
                            textAlign: "center",
                            color: "#1e40af",
                          }}
                        >
                          {workNum}
                        </td>
                        <td style={{ padding: "6px 10px" }}>
                          {sheetMode === "defectovka" && !isInWork ? (
                            <input
                              defaultValue={work.description}
                              onBlur={(e) =>
                                e.target.value !== work.description &&
                                handleCellBlur(sec, work, {
                                  description: e.target.value,
                                })
                              }
                              style={{
                                width: "100%",
                                border: "1px solid transparent",
                                fontWeight: 600,
                                fontSize: 13,
                                padding: "2px 4px",
                              }}
                            />
                          ) : (
                            work.description
                          )}
                        </td>
                        <td style={{ padding: "6px 6px", textAlign: "center" }}>
                          {sheetMode === "defectovka" && !isInWork ? (
                            <input
                              defaultValue={work.unit}
                              onBlur={(e) =>
                                e.target.value !== work.unit &&
                                handleCellBlur(sec, work, {
                                  unit: e.target.value,
                                })
                              }
                              style={{
                                width: 52,
                                textAlign: "center",
                                border: "1px solid transparent",
                                fontSize: 13,
                              }}
                            />
                          ) : (
                            work.unit
                          )}
                        </td>
                        <td style={{ padding: "6px 8px", textAlign: "right" }}>
                          {sheetMode === "defectovka" && !isInWork ? (
                            <input
                              type="number"
                              step="0.01"
                              defaultValue={work.quantity}
                              onBlur={(e) =>
                                handleCellBlur(sec, work, {
                                  quantity: Number(e.target.value) || 0,
                                })
                              }
                              style={{
                                width: 72,
                                textAlign: "right",
                                border: "1px solid #e2e8f0",
                                borderRadius: 4,
                                padding: "2px 4px",
                              }}
                            />
                          ) : (
                            work.quantity
                          )}
                        </td>

                        {(sheetMode === "defectovka" ||
                          sheetMode === "fot") && (
                          <>
                            <td
                              style={{ padding: "6px 8px", textAlign: "right" }}
                            >
                              {sheetMode === "defectovka" && !isInWork ? (
                                <input
                                  type="number"
                                  step="0.01"
                                  defaultValue={work.cost_unit_price}
                                  onBlur={(e) =>
                                    handleCellBlur(sec, work, {
                                      cost_unit_price:
                                        Number(e.target.value) || 0,
                                    })
                                  }
                                  style={{
                                    width: 92,
                                    textAlign: "right",
                                    border: "1px solid #e2e8f0",
                                    borderRadius: 4,
                                    padding: "2px 4px",
                                  }}
                                />
                              ) : (
                                formatMoney(work.cost_unit_price)
                              )}
                            </td>
                            <td
                              style={{ padding: "6px 8px", textAlign: "right" }}
                            >
                              {formatMoney(work.cost_total)}
                            </td>
                          </>
                        )}

                        {sheetMode === "defectovka" && (
                          <td
                            style={{ padding: "6px 6px", textAlign: "center" }}
                          >
                            {!isInWork ? (
                              <input
                                type="number"
                                step="0.01"
                                defaultValue={work.coeff || workCoeff}
                                onBlur={(e) =>
                                  handleCellBlur(sec, work, {
                                    coeff: Number(e.target.value) || 1,
                                  })
                                }
                                style={{
                                  width: 54,
                                  textAlign: "center",
                                  border: "1px solid #cbd5e1",
                                  borderRadius: 4,
                                  padding: "2px 3px",
                                  fontWeight: 700,
                                  color: "#1e40af",
                                }}
                              />
                            ) : (
                              work.coeff || workCoeff
                            )}
                          </td>
                        )}

                        {sheetMode !== "fot" && (
                          <>
                            <td
                              style={{ padding: "6px 8px", textAlign: "right" }}
                            >
                              {formatMoney(work.unit_price)}
                            </td>
                            <td
                              style={{
                                padding: "6px 8px",
                                textAlign: "right",
                                color: "#1e40af",
                              }}
                            >
                              {formatMoney(work.total_cost)}
                            </td>
                          </>
                        )}

                        {sheetMode === "defectovka" && (
                          <>
                            <td style={{ padding: "6px 8px" }}>
                              {!isInWork ? (
                                <input
                                  defaultValue={work.note || ""}
                                  placeholder="Заметка / КП..."
                                  onBlur={(e) =>
                                    (e.target.value || "") !==
                                      (work.note || "") &&
                                    handleCellBlur(sec, work, {
                                      note: e.target.value,
                                    })
                                  }
                                  style={{
                                    width: "100%",
                                    border: "1px solid transparent",
                                    fontSize: 12,
                                    color: "#475569",
                                  }}
                                />
                              ) : (
                                <span
                                  style={{ fontSize: 12, color: "#475569" }}
                                >
                                  {work.note}
                                </span>
                              )}
                            </td>
                            <td
                              style={{
                                padding: "6px 6px",
                                whiteSpace: "nowrap",
                                textAlign: "right",
                              }}
                            >
                              <button
                                type="button"
                                title="Задать вопрос дизайнеру / проектировщику"
                                onClick={() => onOpenItemAction(work, "task")}
                                style={{
                                  marginRight: 4,
                                  padding: "2px 6px",
                                  fontSize: 11,
                                  backgroundColor: "#f3e8ff",
                                  color: "#6d28d9",
                                  border: "1px solid #d8b4fe",
                                  borderRadius: 4,
                                  cursor: "pointer",
                                }}
                              >
                                💬
                              </button>
                              {!isInWork && (
                                <>
                                  <button
                                    type="button"
                                    title="Добавить материал (1,1)"
                                    onClick={() =>
                                      onAddSubItem(work, "Материалы")
                                    }
                                    style={{
                                      marginRight: 4,
                                      padding: "2px 6px",
                                      fontSize: 11,
                                      backgroundColor: "#dcfce7",
                                      border: "1px solid #86efac",
                                      borderRadius: 4,
                                      cursor: "pointer",
                                    }}
                                  >
                                    +Мат
                                  </button>
                                  <button
                                    type="button"
                                    title="Добавить механизм"
                                    onClick={() =>
                                      onAddSubItem(work, "Механизмы")
                                    }
                                    style={{
                                      marginRight: 4,
                                      padding: "2px 6px",
                                      fontSize: 11,
                                      backgroundColor: "#fef3c7",
                                      border: "1px solid #fcd34d",
                                      borderRadius: 4,
                                      cursor: "pointer",
                                    }}
                                  >
                                    +Мех
                                  </button>
                                  <button
                                    type="button"
                                    title="Удалить работу"
                                    onClick={() => onDeleteItem(work.id)}
                                    style={{
                                      padding: "2px 6px",
                                      fontSize: 11,
                                      color: "#dc2626",
                                      backgroundColor: "#fee2e2",
                                      border: "none",
                                      borderRadius: 4,
                                      cursor: "pointer",
                                    }}
                                  >
                                    ✕
                                  </button>
                                </>
                              )}
                            </td>
                          </>
                        )}
                      </tr>
                    )}
                    {filteredChildren.map((ch, cIdx) => {
                      const subNum = `${workNum},${cIdx + 1}`;
                      return (
                        <tr
                          key={ch.id}
                          style={{
                            borderBottom: "1px solid #f1f5f9",
                            backgroundColor: "#fafaf9",
                          }}
                        >
                          <td
                            style={{
                              padding: "5px 8px",
                              textAlign: "center",
                              color: "#64748b",
                              fontSize: 12,
                            }}
                          >
                            {subNum}
                          </td>
                          <td style={{ padding: "5px 10px 5px 22px" }}>
                            {sheetMode === "defectovka" && !isInWork ? (
                              <input
                                defaultValue={ch.description}
                                onBlur={(e) =>
                                  e.target.value !== ch.description &&
                                  handleCellBlur(sec, ch, {
                                    description: e.target.value,
                                  })
                                }
                                style={{
                                  width: "100%",
                                  border: "1px solid transparent",
                                  backgroundColor: "transparent",
                                  fontSize: 13,
                                }}
                              />
                            ) : (
                              ch.description
                            )}
                          </td>
                          <td
                            style={{
                              padding: "5px 6px",
                              textAlign: "center",
                              color: "#475569",
                            }}
                          >
                            {sheetMode === "defectovka" && !isInWork ? (
                              <input
                                defaultValue={ch.unit}
                                onBlur={(e) =>
                                  e.target.value !== ch.unit &&
                                  handleCellBlur(sec, ch, {
                                    unit: e.target.value,
                                  })
                                }
                                style={{
                                  width: 52,
                                  textAlign: "center",
                                  border: "1px solid transparent",
                                  backgroundColor: "transparent",
                                  fontSize: 13,
                                }}
                              />
                            ) : (
                              ch.unit
                            )}
                          </td>
                          <td
                            style={{ padding: "5px 8px", textAlign: "right" }}
                          >
                            {sheetMode === "defectovka" && !isInWork ? (
                              <input
                                type="number"
                                step="0.01"
                                defaultValue={ch.quantity}
                                onBlur={(e) =>
                                  handleCellBlur(sec, ch, {
                                    quantity: Number(e.target.value) || 0,
                                  })
                                }
                                style={{
                                  width: 72,
                                  textAlign: "right",
                                  border: "1px solid #e2e8f0",
                                  borderRadius: 4,
                                  padding: "2px 4px",
                                }}
                              />
                            ) : (
                              ch.quantity
                            )}
                          </td>

                          {sheetMode === "defectovka" && (
                            <>
                              <td
                                style={{
                                  padding: "5px 8px",
                                  textAlign: "right",
                                }}
                              >
                                {!isInWork ? (
                                  <input
                                    type="number"
                                    step="0.01"
                                    defaultValue={ch.cost_unit_price}
                                    onBlur={(e) =>
                                      handleCellBlur(sec, ch, {
                                        cost_unit_price:
                                          Number(e.target.value) || 0,
                                      })
                                    }
                                    style={{
                                      width: 92,
                                      textAlign: "right",
                                      border: "1px solid #e2e8f0",
                                      borderRadius: 4,
                                      padding: "2px 4px",
                                    }}
                                  />
                                ) : (
                                  formatMoney(ch.cost_unit_price)
                                )}
                              </td>
                              <td
                                style={{
                                  padding: "5px 8px",
                                  textAlign: "right",
                                }}
                              >
                                {formatMoney(ch.cost_total)}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "center",
                                }}
                              >
                                {!isInWork ? (
                                  <input
                                    type="number"
                                    step="0.01"
                                    defaultValue={ch.coeff || materialCoeff}
                                    onBlur={(e) =>
                                      handleCellBlur(sec, ch, {
                                        coeff: Number(e.target.value) || 1,
                                      })
                                    }
                                    style={{
                                      width: 54,
                                      textAlign: "center",
                                      border: "1px solid #cbd5e1",
                                      borderRadius: 4,
                                      padding: "2px 3px",
                                      color: "#047857",
                                    }}
                                  />
                                ) : (
                                  ch.coeff || materialCoeff
                                )}
                              </td>
                            </>
                          )}

                          {sheetMode !== "fot" && (
                            <>
                              <td
                                style={{
                                  padding: "5px 8px",
                                  textAlign: "right",
                                }}
                              >
                                {formatMoney(ch.unit_price)}
                              </td>
                              <td
                                style={{
                                  padding: "5px 8px",
                                  textAlign: "right",
                                }}
                              >
                                {formatMoney(ch.total_cost)}
                              </td>
                            </>
                          )}

                          {sheetMode === "defectovka" && (
                            <>
                              <td style={{ padding: "5px 8px" }}>
                                {!isInWork ? (
                                  <input
                                    defaultValue={ch.note || ""}
                                    placeholder="Поставщик / ссылка / КП..."
                                    onBlur={(e) =>
                                      (e.target.value || "") !==
                                        (ch.note || "") &&
                                      handleCellBlur(sec, ch, {
                                        note: e.target.value,
                                      })
                                    }
                                    style={{
                                      width: "100%",
                                      border: "1px solid transparent",
                                      backgroundColor: "transparent",
                                      fontSize: 12,
                                      color: "#475569",
                                    }}
                                  />
                                ) : (
                                  <span
                                    style={{ fontSize: 12, color: "#475569" }}
                                  >
                                    {ch.note}
                                  </span>
                                )}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  whiteSpace: "nowrap",
                                  textAlign: "right",
                                }}
                              >
                                <button
                                  type="button"
                                  title="Заказать материал в снабжении"
                                  onClick={() => onOpenItemAction(ch, "supply")}
                                  style={{
                                    marginRight: 4,
                                    padding: "2px 6px",
                                    fontSize: 11,
                                    backgroundColor: "#e0f2fe",
                                    color: "#0369a1",
                                    border: "1px solid #bae6fd",
                                    borderRadius: 4,
                                    cursor: "pointer",
                                  }}
                                >
                                  🚚
                                </button>
                                <button
                                  type="button"
                                  title="Задать вопрос дизайнеру / проектировщику"
                                  onClick={() => onOpenItemAction(ch, "task")}
                                  style={{
                                    marginRight: 4,
                                    padding: "2px 6px",
                                    fontSize: 11,
                                    backgroundColor: "#f3e8ff",
                                    color: "#6d28d9",
                                    border: "1px solid #d8b4fe",
                                    borderRadius: 4,
                                    cursor: "pointer",
                                  }}
                                >
                                  💬
                                </button>
                                {!isInWork && (
                                  <button
                                    type="button"
                                    title="Удалить позицию"
                                    onClick={() => onDeleteItem(ch.id)}
                                    style={{
                                      padding: "2px 6px",
                                      fontSize: 11,
                                      color: "#dc2626",
                                      backgroundColor: "#fee2e2",
                                      border: "none",
                                      borderRadius: 4,
                                      cursor: "pointer",
                                    }}
                                  >
                                    ✕
                                  </button>
                                )}
                              </td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                  </Fragment>
                );
              });

              return (
                <Fragment key={sec.id}>
                  <tr
                    style={{
                      backgroundColor: "#f1f5f9",
                      borderTop: "2px solid #94a3b8",
                      borderBottom: "1px solid #cbd5e1",
                    }}
                  >
                    <td
                      style={{
                        padding: "8px 8px",
                        textAlign: "center",
                        fontWeight: 700,
                      }}
                    >
                      {secIdx + 1}
                    </td>
                    <td
                      colSpan={
                        sheetMode === "defectovka"
                          ? 8
                          : sheetMode === "fot"
                            ? 5
                            : 5
                      }
                      style={{
                        padding: "8px 10px",
                        fontWeight: 700,
                        color: "#0f172a",
                      }}
                    >
                      Раздел: {sec.name}
                    </td>
                    {sheetMode === "defectovka" && (
                      <td style={{ padding: "6px 6px", textAlign: "right" }}>
                        {!isInWork && (
                          <button
                            type="button"
                            onClick={() => onAddWork(sec.id)}
                            style={{
                              padding: "3px 8px",
                              fontSize: 11,
                              fontWeight: 700,
                              color: "#fff",
                              backgroundColor: "#16a34a",
                              border: "none",
                              borderRadius: 4,
                              cursor: "pointer",
                            }}
                          >
                            + Работа
                          </button>
                        )}
                      </td>
                    )}
                  </tr>

                  {renderedRows}

                  <tr
                    style={{
                      backgroundColor: "#f8fafc",
                      borderTop: "1px solid #cbd5e1",
                      borderBottom: "2px solid #94a3b8",
                      fontWeight: 700,
                    }}
                  >
                    <td
                      colSpan={4}
                      style={{ padding: "7px 10px", textAlign: "right" }}
                    >
                      Итого по разделу «{sec.name}»:
                    </td>
                    {(sheetMode === "defectovka" || sheetMode === "fot") && (
                      <>
                        <td />
                        <td style={{ padding: "7px 8px", textAlign: "right" }}>
                          {formatMoney(secPlanSum)}
                        </td>
                      </>
                    )}
                    {sheetMode === "defectovka" && <td />}
                    {sheetMode !== "fot" && (
                      <>
                        <td />
                        <td
                          style={{
                            padding: "7px 8px",
                            textAlign: "right",
                            color: "#1e40af",
                          }}
                        >
                          {formatMoney(secSellSum)}
                        </td>
                      </>
                    )}
                    {sheetMode === "defectovka" && <td colSpan={2} />}
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {sheetMode === "defectovka" && !isInWork && (
        <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
          <input
            value={newSectionName}
            onChange={(e) => setNewSectionName(e.target.value)}
            placeholder="Название нового раздела..."
            style={{
              width: 280,
              padding: "7px 10px",
              borderRadius: 6,
              border: "1px solid #cbd5e1",
            }}
          />
          <button
            type="button"
            onClick={async () => {
              if (!newSectionName.trim()) return;
              await onAddSection(newSectionName.trim());
              setNewSectionName("");
            }}
            style={{
              padding: "7px 14px",
              fontWeight: 600,
              color: "#fff",
              backgroundColor: "#2563eb",
              border: "none",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            + Добавить раздел
          </button>
        </div>
      )}
    </div>
  );
}
