import { useEffect, useMemo, useState } from "react";
import { supplyApi } from "../api/supplyApi";
import type { Project, SupplyItemOverview } from "../../../types/estimate";
import { formatMoney } from "../../../utils/estimateCalculations";
import { SupplyActionModal, type SupplyModalMode } from "./SupplyActionModal";

interface ProjectSupplyViewProps {
  project: Project;
  onBackToEstimate: () => void;
  onBackToProjects: () => void;
  onProjectChange: React.Dispatch<React.SetStateAction<Project | null>>;
}

export function ProjectSupplyView({
  project,
  onBackToEstimate,
  onBackToProjects,
  onProjectChange,
}: ProjectSupplyViewProps) {
  const [rows, setRows] = useState<SupplyItemOverview[]>([]);
  const [loading, setLoading] = useState(false);
  const [typeFilter, setTypeFilter] = useState<"ALL" | "MAT" | "MECH">("MAT");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "DEFICIT" | "OVERRUN"
  >("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [modalState, setModalState] = useState<{
    item: SupplyItemOverview | null;
    mode: SupplyModalMode;
  }>({ item: null, mode: "delivery" });

  const loadOverview = async () => {
    setLoading(true);
    try {
      const data = await supplyApi.getProjectSupplyOverview(project.id);
      setRows(data);
    } catch (err: any) {
      alert(err?.message || "Ошибка загрузки данных снабжения");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [project.id]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      const t = (r.item_type || "").toLowerCase();
      if (typeFilter === "MAT" && t !== "материал") return false;
      if (typeFilter === "MECH" && t === "материал") return false;

      if (statusFilter === "DEFICIT" && r.delivered_qty >= r.plan_qty)
        return false;
      if (
        statusFilter === "OVERRUN" &&
        r.qty_variance >= 0 &&
        r.budget_variance >= 0
      ) {
        return false;
      }

      if (
        q &&
        !r.description.toLowerCase().includes(q) &&
        !r.parent_work_title.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [rows, typeFilter, statusFilter, searchQuery]);

  const summary = useMemo(() => {
    let planTotal = 0;
    let deliveredTotal = 0;
    let netVariance = 0;
    let overrunItemsCount = 0;

    for (const r of filteredRows) {
      planTotal += r.plan_total_cost;
      deliveredTotal += r.delivered_cost;
      netVariance += r.budget_variance;
      if (r.qty_variance < 0 || r.budget_variance < 0) {
        overrunItemsCount++;
      }
    }

    return {
      planTotal: Math.round(planTotal * 100) / 100,
      deliveredTotal: Math.round(deliveredTotal * 100) / 100,
      netVariance: Math.round(netVariance * 100) / 100,
      overrunItemsCount,
    };
  }, [filteredRows]);

  return (
    <div style={{ padding: 20 }}>
      {/* Навигация */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={onBackToProjects}
            style={{
              padding: "8px 14px",
              fontSize: 14,
              cursor: "pointer",
              borderRadius: 6,
              border: "1px solid #cbd5e1",
              backgroundColor: "#f8fafc",
            }}
          >
            ← К списку проектов
          </button>

          <button
            onClick={onBackToEstimate}
            style={{
              padding: "8px 14px",
              fontSize: 14,
              fontWeight: 600,
              color: "#1e40af",
              cursor: "pointer",
              borderRadius: 6,
              border: "1px solid #bfdbfe",
              backgroundColor: "#eff6ff",
            }}
          >
            📝 Вернуться в смету
          </button>
        </div>

        {summary.overrunItemsCount > 0 && (
          <div
            style={{
              padding: "6px 12px",
              fontSize: 13,
              fontWeight: 600,
              color: "#b91c1c",
              backgroundColor: "#fee2e2",
              border: "1px solid #fecaca",
              borderRadius: 6,
            }}
          >
            ⚠ Позиций с перерасходом / удорожанием: {summary.overrunItemsCount}{" "}
            шт.
          </div>
        )}
      </div>

      {/* Сводная карточка экономики снабжения */}
      <div
        style={{
          padding: 18,
          marginBottom: 16,
          backgroundColor: "#f1f5f9",
          borderRadius: 8,
          border: "1px solid #e2e8f0",
        }}
      >
        <h1 style={{ margin: "0 0 12px 0", fontSize: 21 }}>
          🚚 Снабжение, склад и контроль перерасхода: {project.name}
        </h1>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(215px, 1fr))",
            gap: 12,
          }}
        >
          <div
            style={{
              padding: 12,
              backgroundColor: "#fff",
              borderRadius: 6,
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: 12, color: "#64748b" }}>
              Бюджет по смете (себестоимость):
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#0f172a" }}>
              {formatMoney(summary.planTotal)}
            </div>
          </div>

          <div
            style={{
              padding: 12,
              backgroundColor: "#fff",
              borderRadius: 6,
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: 12, color: "#64748b" }}>
              Завезено на объект (факт закупки):
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#2563eb" }}>
              {formatMoney(summary.deliveredTotal)}
            </div>
          </div>

          <div
            style={{
              padding: 12,
              backgroundColor: "#fff",
              borderRadius: 6,
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: 12, color: "#64748b" }}>
              Финансовый итог (Экономия / Перерасход):
            </div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 700,
                color: summary.netVariance >= 0 ? "#16a34a" : "#dc2626",
              }}
            >
              {summary.netVariance >= 0
                ? `+${formatMoney(summary.netVariance)} (Экономия)`
                : `${formatMoney(summary.netVariance)} (Перерасход)`}
            </div>
          </div>
        </div>
      </div>

      {/* Панель фильтров */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 14,
          padding: "10px 14px",
          backgroundColor: "#fff",
          border: "1px solid #e2e8f0",
          borderRadius: 8,
        }}
      >
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[
            { id: "MAT", label: "📦 Материалы" },
            { id: "MECH", label: "🚜 Механизмы и прочее" },
            { id: "ALL", label: "📋 Все ресурсы" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTypeFilter(t.id as "ALL" | "MAT" | "MECH")}
              style={{
                padding: "6px 12px",
                fontSize: 13,
                fontWeight: typeFilter === t.id ? 700 : 500,
                backgroundColor: typeFilter === t.id ? "#2563eb" : "#f1f5f9",
                color: typeFilter === t.id ? "#fff" : "#334155",
                border: "none",
                borderRadius: 6,
                cursor: "pointer",
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | "DEFICIT" | "OVERRUN")
            }
            style={{
              padding: "6px 10px",
              fontSize: 13,
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              backgroundColor: "#fff",
            }}
          >
            <option value="ALL">Все статусы</option>
            <option value="DEFICIT">⏳ Недопоставка (нужно завезти)</option>
            <option value="OVERRUN">⚠ Только перерасход / удорожание</option>
          </select>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="🔍 Поиск материала или работы..."
            style={{
              width: 240,
              padding: "6px 10px",
              fontSize: 13,
              border: "1px solid #cbd5e1",
              borderRadius: 6,
            }}
          />
        </div>
      </div>

      {/* Таблица снабжения */}
      <div
        style={{
          backgroundColor: "#fff",
          border: "1px solid #e2e8f0",
          borderRadius: 8,
          overflowX: "auto",
        }}
      >
        {loading ? (
          <div style={{ padding: 24, textAlign: "center", color: "#64748b" }}>
            Загружаем ведомость снабжения...
          </div>
        ) : filteredRows.length === 0 ? (
          <div style={{ padding: 30, textAlign: "center", color: "#64748b" }}>
            По выбранным фильтрам позиций не найдено.
          </div>
        ) : (
          <table
            style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}
          >
            <thead>
              <tr
                style={{
                  backgroundColor: "#f8fafc",
                  borderBottom: "2px solid #e2e8f0",
                  textAlign: "left",
                  color: "#475569",
                }}
              >
                <th style={{ padding: "8px 10px", width: 50 }}>№</th>
                <th style={{ padding: "8px 10px" }}>Ресурс / Работа</th>
                <th style={{ padding: "8px 10px", width: 100 }}>Срок (Гант)</th>
                <th
                  style={{ padding: "8px 10px", width: 95, textAlign: "right" }}
                >
                  План
                </th>
                <th
                  style={{ padding: "8px 10px", width: 95, textAlign: "right" }}
                >
                  Заказано
                </th>
                <th
                  style={{
                    padding: "8px 10px",
                    width: 100,
                    textAlign: "right",
                  }}
                >
                  Поставлено
                </th>
                <th
                  style={{
                    padding: "8px 10px",
                    width: 100,
                    textAlign: "right",
                  }}
                >
                  Расход
                </th>
                <th
                  style={{ padding: "8px 10px", width: 95, textAlign: "right" }}
                >
                  Остаток
                </th>
                <th
                  style={{
                    padding: "8px 10px",
                    width: 135,
                    textAlign: "right",
                  }}
                >
                  Экономия / Перерасход
                </th>
                <th
                  style={{
                    padding: "8px 10px",
                    width: 175,
                    textAlign: "right",
                  }}
                >
                  Действия
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((r) => {
                const isQtyOverrun = r.qty_variance < 0;
                const isBudgetOverrun = r.budget_variance < 0;
                const isStockNegative = r.stock_balance_qty < 0;

                return (
                  <tr
                    key={r.item_id}
                    style={{
                      borderBottom: "1px solid #f1f5f9",
                      backgroundColor:
                        isQtyOverrun || isBudgetOverrun ? "#fef2f2" : "#fff",
                    }}
                  >
                    <td style={{ padding: "8px 10px", color: "#64748b" }}>
                      {r.estimate_number}
                    </td>

                    <td style={{ padding: "8px 10px" }}>
                      <div style={{ fontWeight: 600, color: "#0f172a" }}>
                        {r.description}
                      </div>
                      <div style={{ fontSize: 11, color: "#64748b" }}>
                        {r.section_name} • Работа: {r.parent_work_title}
                      </div>
                    </td>

                    <td style={{ padding: "8px 10px", fontSize: 12 }}>
                      {r.work_start_date || (
                        <span style={{ color: "#94a3b8" }}>не задан</span>
                      )}
                    </td>

                    <td
                      style={{
                        padding: "8px 10px",
                        textAlign: "right",
                        color: "#475569",
                      }}
                    >
                      {r.plan_qty} {r.unit}
                    </td>

                    <td
                      style={{
                        padding: "8px 10px",
                        textAlign: "right",
                        color: "#0369a1",
                      }}
                    >
                      {r.ordered_qty} {r.unit}
                    </td>

                    <td
                      style={{
                        padding: "8px 10px",
                        textAlign: "right",
                        fontWeight: 600,
                      }}
                    >
                      {r.delivered_qty} {r.unit}
                    </td>

                    <td style={{ padding: "8px 10px", textAlign: "right" }}>
                      <div
                        style={{
                          fontWeight: 600,
                          color: isQtyOverrun ? "#dc2626" : "#0f172a",
                        }}
                      >
                        {r.consumed_qty} {r.unit}
                      </div>
                      {isQtyOverrun && (
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            color: "#b91c1c",
                            backgroundColor: "#fee2e2",
                            padding: "1px 4px",
                            borderRadius: 3,
                          }}
                        >
                          ПЕРЕРАСХОД
                        </span>
                      )}
                    </td>

                    <td
                      style={{
                        padding: "8px 10px",
                        textAlign: "right",
                        fontWeight: 700,
                        color: isStockNegative
                          ? "#dc2626"
                          : r.stock_balance_qty > 0
                            ? "#16a34a"
                            : "#64748b",
                      }}
                    >
                      {r.stock_balance_qty} {r.unit}
                    </td>

                    <td
                      style={{
                        padding: "8px 10px",
                        textAlign: "right",
                        fontWeight: 700,
                        color: r.budget_variance >= 0 ? "#16a34a" : "#dc2626",
                      }}
                    >
                      {r.budget_variance >= 0
                        ? `+${formatMoney(r.budget_variance)}`
                        : formatMoney(r.budget_variance)}
                    </td>

                    <td style={{ padding: "8px 10px", textAlign: "right" }}>
                      <div style={{ display: "inline-flex", gap: 4 }}>
                        <button
                          onClick={() =>
                            setModalState({ item: r, mode: "order" })
                          }
                          title="Создать заявку на закупку поставщику"
                          style={{
                            padding: "4px 7px",
                            fontSize: 12,
                            backgroundColor: "#e0f2fe",
                            color: "#0369a1",
                            border: "1px solid #bae6fd",
                            borderRadius: 4,
                            cursor: "pointer",
                          }}
                        >
                          🛒
                        </button>

                        <button
                          onClick={() =>
                            setModalState({ item: r, mode: "delivery" })
                          }
                          title="Оприходовать поставку на объект (УПД)"
                          style={{
                            padding: "4px 7px",
                            fontSize: 12,
                            fontWeight: 600,
                            backgroundColor: "#dcfce7",
                            color: "#166534",
                            border: "1px solid #bbf7d0",
                            borderRadius: 4,
                            cursor: "pointer",
                          }}
                        >
                          📦 Приход
                        </button>

                        <button
                          onClick={() =>
                            setModalState({ item: r, mode: "consume" })
                          }
                          title="Списать фактический расход в прогресс работ"
                          style={{
                            padding: "4px 7px",
                            fontSize: 12,
                            backgroundColor: "#f1f5f9",
                            color: "#334155",
                            border: "1px solid #cbd5e1",
                            borderRadius: 4,
                            cursor: "pointer",
                          }}
                        >
                          📊 Расход
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <SupplyActionModal
        projectId={project.id}
        item={modalState.item}
        initialMode={modalState.mode}
        onClose={() => setModalState({ item: null, mode: "delivery" })}
        onSuccess={(progressSync) => {
          loadOverview();
          if (progressSync) {
            onProjectChange((prev) => {
              if (!prev?.sections) return prev;
              return {
                ...prev,
                sections: prev.sections.map((sec) => ({
                  ...sec,
                  items: (sec.items || []).map((it) =>
                    it.id === progressSync.itemId
                      ? {
                          ...it,
                          completed_quantity: progressSync.completedQuantity,
                        }
                      : it,
                  ),
                })),
              };
            });
          }
        }}
      />
    </div>
  );
}
