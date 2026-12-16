import { createPortal } from "react-dom";
import type { Item } from "../../../types/estimate";
import { formatMoney } from "../../../utils/estimateCalculations";
import { useItemProgress } from "../model/useItemProgress";

interface ItemProgressModalProps {
  item: Item | null;
  onClose: () => void;
  onTotalUpdated: (itemId: string, newCompletedQty: number) => void;
  onClosedUpdated: (
    itemId: string,
    isClosed: boolean,
    closedDate: string | null,
  ) => void;
}

export function ItemProgressModal({
  item,
  onClose,
  onTotalUpdated,
  onClosedUpdated,
}: ItemProgressModalProps) {
  const p = useItemProgress({ item, onClose, onTotalUpdated, onClosedUpdated });

  if (!item) return null;

  return createPortal(
    <div
      onClick={(e) => {
        e.stopPropagation();
        if (!p.applying) onClose();
      }}
      onKeyDown={(e) => e.stopPropagation()}
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1100,
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 740,
          maxHeight: "90vh",
          backgroundColor: "#fff",
          borderRadius: 10,
          boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.15)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            padding: "14px 18px",
            borderBottom: "1px solid #e2e8f0",
            backgroundColor: "#f8fafc",
          }}
        >
          <div>
            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 2 }}>
              📅 Журнал поэтапного выполнения
            </div>
            <h3 style={{ margin: 0, fontSize: 16, color: "#0f172a" }}>
              {item.description}
            </h3>
          </div>
          <button
            type="button"
            disabled={p.applying}
            onClick={onClose}
            style={{
              width: 30,
              height: 30,
              borderRadius: 6,
              border: "1px solid #cbd5e1",
              backgroundColor: "#fff",
              cursor: "pointer",
              fontWeight: 700,
            }}
          >
            ✕
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 10,
            padding: "12px 18px",
            backgroundColor: p.isOverrun ? "#fef2f2" : "#eff6ff",
            borderBottom: "1px solid #dbeafe",
            fontSize: 13,
          }}
        >
          <div>
            <div style={{ color: "#64748b", fontSize: 11 }}>План по смете:</div>
            <strong>
              {p.planQty} {item.unit}
            </strong>
          </div>
          <div>
            <div style={{ color: "#64748b", fontSize: 11 }}>
              Выполнено всего:
            </div>
            <strong style={{ color: p.isOverrun ? "#dc2626" : "#16a34a" }}>
              {p.totalDone} {item.unit} ({p.totalPercent}%)
            </strong>
          </div>
          <div>
            <div style={{ color: "#64748b", fontSize: 11 }}>
              {p.isOverrun ? "Перерасход:" : "Остаток:"}
            </div>
            <strong style={{ color: p.isOverrun ? "#dc2626" : "#0f172a" }}>
              {p.isOverrun
                ? `+${Math.round((p.totalDone - p.planQty) * 1000) / 1000} ${item.unit}`
                : `${p.remainingQty} ${item.unit}`}
            </strong>
          </div>
          <div>
            <div style={{ color: "#64748b", fontSize: 11 }}>
              Закрыто на сумму:
            </div>
            <strong>
              {formatMoney(
                p.planQty > 0
                  ? Math.round(
                      (Number(item.total_cost) || 0) *
                        (p.totalDone / p.planQty) *
                        100,
                    ) / 100
                  : 0,
              )}
            </strong>
          </div>
        </div>

        {p.error && (
          <div
            style={{
              padding: "8px 18px",
              backgroundColor: "#fee2e2",
              color: "#b91c1c",
              fontSize: 13,
            }}
          >
            {p.error}
          </div>
        )}
        <form
          onSubmit={p.handleAddStageToDraft}
          style={{
            padding: "14px 18px",
            borderBottom: "1px solid #e2e8f0",
            backgroundColor: "#fff",
          }}
        >
          <div
            style={{
              fontSize: 13,
              fontWeight: 600,
              color: "#1e293b",
              marginBottom: 8,
            }}
          >
            + Добавить этап в список (сохранится после нажатия «Применить»)
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "140px 115px 100px 1fr auto",
              gap: 8,
              alignItems: "end",
            }}
          >
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 11,
                  color: "#64748b",
                  marginBottom: 3,
                }}
              >
                Дата этапа
              </label>
              <input
                type="date"
                required
                value={p.workDate}
                onChange={(e) => p.setWorkDate(e.target.value)}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "6px 8px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 5,
                  fontSize: 13,
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 11,
                  color: "#64748b",
                  marginBottom: 3,
                }}
              >
                Объём ({item.unit})
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={p.qtyInput}
                onChange={(e) => p.handleQtyChange(e.target.value)}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "6px 8px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 5,
                  fontSize: 13,
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 11,
                  color: "#64748b",
                  marginBottom: 3,
                }}
              >
                Процент (%)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="20%"
                value={p.percentInput}
                onChange={(e) => p.handlePercentChange(e.target.value)}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "6px 8px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 5,
                  fontSize: 13,
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 11,
                  color: "#64748b",
                  marginBottom: 3,
                }}
              >
                Комментарий (необязательно)
              </label>
              <input
                type="text"
                placeholder="Например: 1 этап, монтаж стояков"
                value={p.note}
                onChange={(e) => p.setNote(e.target.value)}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "6px 8px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 5,
                  fontSize: 13,
                }}
              />
            </div>

            <button
              type="submit"
              style={{
                padding: "7px 14px",
                fontSize: 13,
                fontWeight: 600,
                color: "#0369a1",
                backgroundColor: "#e0f2fe",
                border: "1px solid #bae6fd",
                borderRadius: 5,
                cursor: "pointer",
              }}
            >
              + В список
            </button>
          </div>
        </form>

        <div style={{ flex: 1, overflowY: "auto", padding: "12px 18px" }}>
          {p.loading ? (
            <div style={{ textAlign: "center", padding: 24, color: "#64748b" }}>
              Загрузка истории...
            </div>
          ) : p.logs.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: 28,
                color: "#64748b",
                fontSize: 13,
              }}
            >
              По этой позиции ещё нет этапов. Добавьте этап выше и нажмите
              «Применить».
            </div>
          ) : (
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
                  <th style={{ padding: "8px 10px", width: 125 }}>Дата</th>
                  <th style={{ padding: "8px 10px", width: 110 }}>Объём</th>
                  <th style={{ padding: "8px 10px", width: 90 }}>Доля (%)</th>
                  <th
                    style={{
                      padding: "8px 10px",
                      width: 130,
                      textAlign: "right",
                    }}
                  >
                    Сумма (₽)
                  </th>
                  <th style={{ padding: "8px 10px" }}>Комментарий</th>
                  <th
                    style={{
                      padding: "8px 10px",
                      width: 50,
                      textAlign: "center",
                    }}
                  ></th>
                </tr>
              </thead>
              <tbody>
                {p.logs.map((log) => {
                  const pct =
                    p.planQty > 0
                      ? Math.round((log.quantity / p.planQty) * 1000) / 10
                      : 0;
                  const stageMoney =
                    p.planQty > 0
                      ? Math.round(
                          (Number(item.total_cost) || 0) *
                            (log.quantity / p.planQty) *
                            100,
                        ) / 100
                      : 0;
                  return (
                    <tr
                      key={log.id}
                      style={{
                        borderBottom: "1px solid #f1f5f9",
                        backgroundColor: log.isNew ? "#f0f9ff" : "#fff",
                      }}
                    >
                      <td style={{ padding: "8px 10px", fontWeight: 600 }}>
                        {log.work_date}
                        {log.isNew && (
                          <span
                            style={{
                              marginLeft: 6,
                              padding: "1px 4px",
                              fontSize: 10,
                              borderRadius: 3,
                              backgroundColor: "#bae6fd",
                              color: "#0369a1",
                            }}
                          >
                            новый
                          </span>
                        )}
                      </td>
                      <td style={{ padding: "8px 10px" }}>
                        {log.quantity} {item.unit}
                      </td>
                      <td
                        style={{
                          padding: "8px 10px",
                          color: "#0369a1",
                          fontWeight: 600,
                        }}
                      >
                        {pct}%
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right" }}>
                        {formatMoney(stageMoney)}
                      </td>
                      <td style={{ padding: "8px 10px", color: "#475569" }}>
                        {log.note || "—"}
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "center" }}>
                        <button
                          type="button"
                          onClick={() => p.handleDeleteStageFromDraft(log)}
                          style={{
                            padding: "2px 6px",
                            fontSize: 12,
                            color: "#dc2626",
                            backgroundColor: "#fee2e2",
                            border: "1px solid #fecaca",
                            borderRadius: 4,
                            cursor: "pointer",
                          }}
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "10px 18px",
            borderTop: "1px solid #e2e8f0",
            backgroundColor: p.draftIsClosed ? "#f0fdf4" : "#fff",
          }}
        >
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 600,
              color: p.draftIsClosed ? "#166534" : "#334155",
            }}
          >
            <input
              type="checkbox"
              checked={p.draftIsClosed}
              onChange={(e) => p.setDraftIsClosed(e.target.checked)}
              style={{ width: 16, height: 16, cursor: "pointer" }}
            />
            <span>Позиция полностью завершена</span>
          </label>
          {p.draftIsClosed && (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 12, color: "#475569" }}>
                Дата завершения:
              </span>
              <input
                type="date"
                value={p.draftCloseDate}
                onChange={(e) => p.setDraftCloseDate(e.target.value)}
                style={{
                  padding: "5px 8px",
                  border: "1px solid #86efac",
                  borderRadius: 5,
                  fontSize: 13,
                }}
              />
            </div>
          )}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: 10,
            padding: "12px 18px",
            borderTop: "1px solid #e2e8f0",
            backgroundColor: "#f8fafc",
          }}
        >
          <button
            type="button"
            disabled={p.applying}
            onClick={onClose}
            style={{
              padding: "8px 16px",
              fontSize: 13,
              fontWeight: 600,
              color: "#475569",
              backgroundColor: "#fff",
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            Отменить
          </button>
          <button
            type="button"
            disabled={p.applying}
            onClick={p.handleApplyAll}
            style={{
              padding: "8px 18px",
              fontSize: 13,
              fontWeight: 600,
              color: "#fff",
              backgroundColor: "#2563eb",
              border: "none",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            {p.applying ? "Сохранение..." : "✓ Применить"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
