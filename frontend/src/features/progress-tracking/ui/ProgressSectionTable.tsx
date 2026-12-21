import type { Contractor, Item, Section } from "../../../types/estimate";
import { formatMoney } from "../../../utils/estimateCalculations";

interface ProgressSectionTableProps {
  section: Section;
  sectionIndex: number;
  selectedContractorId: string;
  searchQuery: string;
  contractorMap: Map<string, Contractor>;
  onOpenStages: (item: Item) => void;
}

export function ProgressSectionTable({
  section,
  sectionIndex,
  selectedContractorId,
  searchQuery,
  contractorMap,
  onOpenStages,
}: ProgressSectionTableProps) {
  const allItems = section.items || [];
  const q = searchQuery.trim().toLowerCase();

  // Только строительные работы (материалы и механизмы учитываются в Снабжении)
  const works = allItems
    .filter(
      (it) =>
        !it.parent_id && (it.type || "").toLowerCase().startsWith("работ"),
    )

    .map((item, idx) => ({ item, workNumber: idx + 1 }))
    .filter(({ item }) => {
      const contractorOk =
        selectedContractorId === "ALL" ||
        (item.contractor_id || "") === selectedContractorId;
      const textOk = !q || item.description.toLowerCase().includes(q);
      return contractorOk && textOk;
    });

  if (works.length === 0) return null;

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
              <th style={{ padding: "8px 10px" }}>Наименование работы</th>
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
                style={{ padding: "8px 10px", width: 175, textAlign: "right" }}
              >
                Прогресс и этапы
              </th>
            </tr>
          </thead>
          <tbody>
            {works.map(({ item, workNumber }) => {
              const planQty = Number(item.quantity) || 0;
              const doneQty = Number(item.completed_quantity) || 0;
              const percent = item.is_closed
                ? 100
                : planQty > 0
                  ? Math.round((doneQty / planQty) * 1000) / 10
                  : 0;
              const doneMoney = item.is_closed
                ? Number(item.total_cost) || 0
                : planQty > 0
                  ? Math.round(
                      (Number(item.total_cost) || 0) *
                        (doneQty / planQty) *
                        100,
                    ) / 100
                  : 0;

              const isOverrun = planQty > 0 && doneQty > planQty;
              const isFinished = Boolean(item.is_closed) || percent >= 100;

              const contractorName = item.contractor_id
                ? contractorMap.get(item.contractor_id)?.name || "—"
                : "—";

              return (
                <tr
                  key={item.id}
                  style={{
                    borderBottom: "1px solid #f1f5f9",
                    backgroundColor: isOverrun ? "#fef2f2" : "#fff",
                    fontWeight: 500,
                  }}
                >
                  <td style={{ padding: "8px 10px", color: "#64748b" }}>
                    {workNumber}
                  </td>

                  <td style={{ padding: "8px 10px", color: "#0f172a" }}>
                    <span>{item.description}</span>
                    {item.is_closed && doneQty < planQty && (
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

                      <button
                        onClick={() => onOpenStages(item)}
                        title="Открыть журнал этапов и отметить выполнение"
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
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
