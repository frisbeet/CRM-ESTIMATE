import type { Contractor, Item, Section } from "../../../types/estimate";
import { formatMoney } from "../../../utils/estimateCalculations";
import {
  buildOrderedProgressItems,
  matchesProgressTab,
  type ProgressCategoryTab,
} from "../model/progressItemsOrder";

interface ProgressSectionTableProps {
  section: Section;
  sectionIndex: number;
  activeTab: ProgressCategoryTab;
  selectedContractorId: string;
  searchQuery: string;
  contractorMap: Map<string, Contractor>;
  onOpenStages: (item: Item) => void;
}

export function ProgressSectionTable({
  section,
  sectionIndex,
  activeTab,
  selectedContractorId,
  searchQuery,
  contractorMap,
  onOpenStages,
}: ProgressSectionTableProps) {
  const allItems = section.items || [];
  const q = searchQuery.trim().toLowerCase();

  const orderedEntries = buildOrderedProgressItems(allItems);

  const filteredEntries = orderedEntries.filter((entry) => {
    const { item } = entry;
    if (!matchesProgressTab(entry, activeTab)) return false;

    const contractorOk =
      selectedContractorId === "ALL" ||
      (item.contractor_id || "") === selectedContractorId;
    const textOk = !q || item.description.toLowerCase().includes(q);
    return contractorOk && textOk;
  });

  if (filteredEntries.length === 0) return null;

  return (
    <div
      style={{
        marginBottom: 20,
        padding: 14,
        backgroundColor: "#fff",
        border: "1px solid #e2e8f0",
        borderRadius: 8,
      }}
    >
      <h3 style={{ margin: "0 0 12px 0", fontSize: 17, color: "#0f172a" }}>
        Раздел {sectionIndex + 1}. {section.name}
      </h3>

      <div style={{ overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 13,
          }}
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
              <th style={{ padding: "8px 10px" }}>Наименование</th>
              <th style={{ padding: "8px 10px", width: 170 }}>Подрядчик</th>
              <th style={{ padding: "8px 10px", width: 105 }}>План</th>
              <th style={{ padding: "8px 10px", width: 165 }}>
                Выполнено (факт)
              </th>
              <th style={{ padding: "8px 10px", width: 135 }}>Шкала</th>
              <th
                style={{ padding: "8px 10px", width: 125, textAlign: "right" }}
              >
                Закрыто (₽)
              </th>
              <th
                style={{ padding: "8px 10px", width: 225, textAlign: "right" }}
              >
                Прогресс и статус
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredEntries.map(
              ({ item, estimateNumber, isParentWork, parentWorkTitle }) => {
                const planQty = Number(item.quantity) || 0;

                let doneQty = Number(item.completed_quantity) || 0;
                let percent =
                  planQty > 0 ? Math.round((doneQty / planQty) * 1000) / 10 : 0;
                let doneMoney =
                  planQty > 0
                    ? Math.round(
                        (Number(item.total_cost) || 0) *
                          (doneQty / planQty) *
                          100,
                      ) / 100
                    : 0;

                if (isParentWork) {
                  const children = allItems.filter(
                    (c) => c.parent_id === item.id,
                  );
                  const sumPlan = children.reduce(
                    (s, c) => s + (Number(c.total_cost) || 0),
                    0,
                  );
                  const sumDone = children.reduce((s, c) => {
                    const cq = Number(c.quantity) || 0;
                    const cd = Number(c.completed_quantity) || 0;
                    return (
                      s + (cq > 0 ? (Number(c.total_cost) || 0) * (cd / cq) : 0)
                    );
                  }, 0);
                  doneMoney = Math.round(sumDone * 100) / 100;
                  percent =
                    sumPlan > 0
                      ? Math.round((sumDone / sumPlan) * 1000) / 10
                      : 0;
                  doneQty = Math.round(planQty * (percent / 100) * 100) / 100;
                }

                const isOverrun =
                  !isParentWork && planQty > 0 && doneQty > planQty;
                const isFinished = Boolean(item.is_closed) || percent >= 100;

                const contractorName = item.contractor_id
                  ? contractorMap.get(item.contractor_id)?.name || "—"
                  : "—";

                const indentLeft =
                  activeTab === "all" && item.parent_id ? 26 : 10;

                return (
                  <tr
                    key={item.id}
                    style={{
                      borderBottom: "1px solid #f1f5f9",
                      backgroundColor: isOverrun
                        ? "#fef2f2"
                        : activeTab === "all" && item.parent_id
                          ? "#fafaf9"
                          : "#fff",
                      fontWeight: isParentWork ? 600 : 400,
                    }}
                  >
                    <td style={{ padding: "8px 10px", color: "#64748b" }}>
                      {estimateNumber}
                    </td>

                    <td
                      style={{ padding: "8px 10px", paddingLeft: indentLeft }}
                    >
                      {activeTab === "all" && item.parent_id && (
                        <span style={{ color: "#94a3b8", marginRight: 6 }}>
                          ↳
                        </span>
                      )}
                      <span>{item.description}</span>

                      {activeTab !== "all" && parentWorkTitle && (
                        <div
                          style={{
                            fontSize: 11,
                            color: "#64748b",
                            marginTop: 2,
                          }}
                        >
                          Работа: {parentWorkTitle}
                        </div>
                      )}

                      {item.is_closed && percent < 100 && (
                        <span
                          style={{
                            marginLeft: 8,
                            padding: "1px 6px",
                            fontSize: 11,
                            fontWeight: 600,
                            borderRadius: 4,
                            backgroundColor: "#dcfce7",
                            color: "#166534",
                          }}
                        >
                          Завершена досрочно
                        </span>
                      )}
                    </td>

                    <td style={{ padding: "8px 10px", color: "#334155" }}>
                      {contractorName}
                    </td>

                    <td style={{ padding: "8px 10px", color: "#475569" }}>
                      {planQty} {item.unit}
                    </td>

                    <td style={{ padding: "8px 10px" }}>
                      {isParentWork ? (
                        <span style={{ color: "#64748b", fontSize: 12 }}>
                          по ресурсам ({doneQty} {item.unit})
                        </span>
                      ) : (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <span
                            style={{
                              fontWeight: 600,
                              color: isOverrun ? "#dc2626" : "#0f172a",
                            }}
                          >
                            {doneQty} {item.unit}
                          </span>
                          {isOverrun && (
                            <span
                              style={{
                                padding: "1px 5px",
                                fontSize: 10,
                                fontWeight: 700,
                                borderRadius: 4,
                                backgroundColor: "#fee2e2",
                                color: "#b91c1c",
                                border: "1px solid #fca5a5",
                              }}
                            >
                              ПЕРЕРАСХОД
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td style={{ padding: "8px 10px" }}>
                      <div
                        style={{
                          width: "100%",
                          height: 8,
                          backgroundColor: "#e2e8f0",
                          borderRadius: 999,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.min(100, percent)}%`,
                            height: "100%",
                            backgroundColor: isOverrun
                              ? "#dc2626"
                              : isFinished
                                ? "#16a34a"
                                : "#2563eb",
                            transition: "width 0.2s ease",
                          }}
                        />
                      </div>
                    </td>

                    <td
                      style={{
                        padding: "8px 10px",
                        textAlign: "right",
                        fontWeight: 600,
                        color: isOverrun ? "#dc2626" : "#0f172a",
                      }}
                    >
                      {formatMoney(doneMoney)}
                    </td>

                    <td style={{ padding: "8px 10px", textAlign: "right" }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "flex-end",
                          gap: 6,
                        }}
                      >
                        <span
                          style={{
                            minWidth: 46,
                            textAlign: "right",
                            fontWeight: 700,
                            fontSize: 13,
                            color: isOverrun
                              ? "#dc2626"
                              : isFinished
                                ? "#16a34a"
                                : "#0f172a",
                          }}
                        >
                          {percent}%
                        </span>

                        {!isParentWork ? (
                          <button
                            onClick={() => onOpenStages(item)}
                            title="Открыть журнал этапов и управление завершением"
                            style={{
                              padding: "4px 8px",
                              fontSize: 12,
                              fontWeight: 600,
                              color: "#0369a1",
                              backgroundColor: "#e0f2fe",
                              border: "1px solid #bae6fd",
                              borderRadius: 4,
                              cursor: "pointer",
                            }}
                          >
                            📅 Этапы
                          </button>
                        ) : (
                          <span
                            title="Прогресс этой работы складывается из её материалов, людей и механизмов"
                            style={{
                              padding: "3px 7px",
                              fontSize: 11,
                              color: "#64748b",
                              backgroundColor: "#f1f5f9",
                              borderRadius: 4,
                            }}
                          >
                            по ресурсам
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              },
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
