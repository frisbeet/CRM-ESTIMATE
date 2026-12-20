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
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "DEFICIT" | "PURCHASED" | "OVERRUN"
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

  // Вычисляем честную экономию/перерасход по факту закупок для каждой строки
  const enrichedRows = useMemo(() => {
    return rows.map((r) => {
      const planUnitPrice =
        r.plan_qty > 0
          ? Math.round((r.plan_total_cost / r.plan_qty) * 100) / 100
          : 0;
      const factUnitPrice =
        r.delivered_qty > 0
          ? Math.round((r.delivered_cost / r.delivered_qty) * 100) / 100
          : 0;

      const isPurchased = r.delivered_qty > 0 || r.delivered_cost > 0;
      // Плановая стоимость за фактически купленное количество
      const plannedForDelivered = isPurchased
        ? Math.round(planUnitPrice * r.delivered_qty * 100) / 100
        : 0;
      // Положительное = экономия, отрицательное = перерасход
      const realVariance = isPurchased
        ? Math.round((plannedForDelivered - r.delivered_cost) * 100) / 100
        : 0;

      return {
        ...r,
        planUnitPrice,
        factUnitPrice,
        isPurchased,
        realVariance,
      };
    });
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedRows.filter((r) => {
      if (statusFilter === "DEFICIT" && r.delivered_qty >= r.plan_qty)
        return false;
      if (statusFilter === "PURCHASED" && !r.isPurchased) return false;
      if (
        statusFilter === "OVERRUN" &&
        r.qty_variance >= 0 &&
        r.realVariance >= 0
      ) {
        return false;
      }

      if (
        q &&
        !r.description.toLowerCase().includes(q) &&
        !r.parent_work_title.toLowerCase().includes(q) &&
        !r.section_name.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [enrichedRows, statusFilter, searchQuery]);

  const summary = useMemo(() => {
    let planTotal = 0;
    let deliveredTotal = 0;
    let netVariance = 0;
    let overrunItemsCount = 0;

    for (const r of filteredRows) {
      planTotal += r.plan_total_cost;
      deliveredTotal += r.delivered_cost;
      netVariance += r.realVariance;
      if (r.qty_variance < 0 || r.realVariance < 0) {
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
    <div style={{ padding: 20, width: "100%", boxSizing: "border-box" }}>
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
          🚚 Снабжение, закупки по чекам и контроль перерасхода: {project.name}
        </h1>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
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
              Потрачено по чекам / накладным (факт):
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
              Отклонение по купленным позициям (Экономия / Перерасход):
            </div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 700,
                color:
                  summary.deliveredTotal === 0
                    ? "#64748b"
                    : summary.netVariance >= 0
                      ? "#16a34a"
                      : "#dc2626",
              }}
            >
              {summary.deliveredTotal === 0
                ? "Закупки ещё не внесены"
                : summary.netVariance >= 0
                  ? `+${formatMoney(summary.netVariance)} (Экономия)`
                  : `${formatMoney(summary.netVariance)} (Перерасход)`}
            </div>
          </div>
        </div>
      </div>
      {/* Панель фильтров (единый список без деления на материалы/механизмы) */}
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
        <div style={{ fontSize: 13, color: "#475569" }}>
          Всего позиций в ведомости: <strong>{filteredRows.length}</strong> •
          Вносите чеки и УПД через кнопку <strong>«📦 Приход по чеку»</strong>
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
              setStatusFilter(
                e.target.value as "ALL" | "DEFICIT" | "PURCHASED" | "OVERRUN",
              )
            }
            style={{
              padding: "6px 10px",
              fontSize: 13,
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              backgroundColor: "#fff",
            }}
          >
            <option value="ALL">Все позиции</option>
            <option value="DEFICIT">⏳ Осталось закупить / завезти</option>
            <option value="PURCHASED">✅ Уже есть приход по чекам</option>
            <option value="OVERRUN">⚠ Перерасход / удорожание</option>
          </select>

          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="🔍 Поиск позиции или работы..."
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

      {/* Единая таблица снабжения (План из сметы ↔ Факт по чекам) */}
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
                <th style={{ padding: "8px 10px", width: 55 }}>№</th>
                <th style={{ padding: "8px 10px", minWidth: 240 }}>
                  Ресурс / Позиция сметы
                </th>
                <th
                  style={{
                    padding: "8px 10px",
                    width: 170,
                    textAlign: "right",
                  }}
                >
                  План (Смета)
                </th>
                <th
                  style={{
                    padding: "8px 10px",
                    width: 175,
                    textAlign: "right",
                  }}
                >
                  Факт (Приход по чеку)
                </th>
                <th
                  style={{
                    padding: "8px 10px",
                    width: 95,
                    textAlign: "right",
                  }}
                >
                  Расход / Ост.
                </th>
                <th
                  style={{
                    padding: "8px 10px",
                    width: 145,
                    textAlign: "right",
                  }}
                >
                  Экономия / Перерасход
                </th>
                <th
                  style={{
                    padding: "8px 10px",
                    width: 195,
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
                const isBudgetOverrun = r.realVariance < 0;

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
                        {r.work_start_date
                          ? ` • Срок: ${r.work_start_date}`
                          : ""}
                      </div>
                    </td>

                    {/* План: кол-во × плановая цена = плановый бюджет */}
                    <td
                      style={{
                        padding: "8px 10px",
                        textAlign: "right",
                        color: "#334155",
                      }}
                    >
                      <div style={{ fontWeight: 700, color: "#0f172a" }}>
                        {formatMoney(r.plan_total_cost)}
                      </div>
                      <div style={{ fontSize: 11, color: "#64748b" }}>
                        {r.plan_qty} {r.unit} × {formatMoney(r.planUnitPrice)}
                      </div>
                    </td>

                    {/* Факт закупки по чекам */}
                    <td
                      style={{
                        padding: "8px 10px",
                        textAlign: "right",
                      }}
                    >
                      {r.isPurchased ? (
                        <>
                          <div style={{ fontWeight: 700, color: "#1d4ed8" }}>
                            {formatMoney(r.delivered_cost)}
                          </div>
                          <div style={{ fontSize: 11, color: "#475569" }}>
                            {r.delivered_qty} {r.unit} ×{" "}
                            {formatMoney(r.factUnitPrice)}
                          </div>
                        </>
                      ) : (
                        <div style={{ fontSize: 12, color: "#94a3b8" }}>
                          {r.ordered_qty > 0
                            ? `Заказано: ${r.ordered_qty} ${r.unit}`
                            : "Не закупалось"}
                        </div>
                      )}
                    </td>

                    {/* Расход и остаток на складе */}
                    <td style={{ padding: "8px 10px", textAlign: "right" }}>
                      <div style={{ fontSize: 12, color: "#334155" }}>
                        Расх: <strong>{r.consumed_qty}</strong> {r.unit}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color:
                            r.stock_balance_qty < 0
                              ? "#dc2626"
                              : r.stock_balance_qty > 0
                                ? "#16a34a"
                                : "#64748b",
                        }}
                      >
                        Ост: {r.stock_balance_qty} {r.unit}
                      </div>
                    </td>

                    {/* Честная экономия или перерасход */}
                    <td
                      style={{
                        padding: "8px 10px",
                        textAlign: "right",
                        fontWeight: 700,
                        color: !r.isPurchased
                          ? "#94a3b8"
                          : r.realVariance >= 0
                            ? "#16a34a"
                            : "#dc2626",
                      }}
                    >
                      {!r.isPurchased ? (
                        <span style={{ fontWeight: 400, fontSize: 12 }}>
                          Ожидает закупки
                        </span>
                      ) : r.realVariance >= 0 ? (
                        `+${formatMoney(r.realVariance)}`
                      ) : (
                        formatMoney(r.realVariance)
                      )}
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
                          title="Внести приход по чеку или накладной (УПД)"
                          style={{
                            padding: "4px 8px",
                            fontSize: 12,
                            fontWeight: 700,
                            backgroundColor: "#dcfce7",
                            color: "#166534",
                            border: "1px solid #86efac",
                            borderRadius: 4,
                            cursor: "pointer",
                          }}
                        >
                          📦 Приход по чеку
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
                          📊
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
