import { useState } from "react";
import { estimateApi } from "../../../api/estimateApi";
import type { Act } from "../../../types/estimate";
import { formatMoney } from "../../../utils/estimateCalculations";

interface ActDetailsModalProps {
  act: Act | null;
  projectName: string;
  previousActsTotal: number;
  onClose: () => void;
  onActUpdated: (updated: Act) => void;
}

export function ActDetailsModal({
  act,
  projectName,
  previousActsTotal,
  onClose,
  onActUpdated,
}: ActDetailsModalProps) {
  const [formView, setFormView] = useState<"ks2" | "ks3">("ks2");
  const [busy, setBusy] = useState(false);

  if (!act) return null;

  const isDraft = act.status === "draft";
  const items = act.items || [];

  const handleRemoveItem = async (actItemId: string) => {
    if (
      !window.confirm(
        "Убрать эту позицию из акта? Она останется доступной для следующих актов.",
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const updated = await estimateApi.removeActItem(act.id, actItemId);
      onActUpdated(updated);
    } catch (err: any) {
      alert(err?.message || "Не удалось удалить позицию");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSign = async () => {
    const nextStatus = isDraft ? "signed" : "draft";
    setBusy(true);
    try {
      await estimateApi.updateActStatus(act.id, nextStatus);
      onActUpdated({ ...act, status: nextStatus });
    } catch (err: any) {
      alert(err?.message || "Не удалось изменить статус");
    } finally {
      setBusy(false);
    }
  };

  const cumulativeTotal =
    Math.round((previousActsTotal + act.total_with_vat) * 100) / 100;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.55)",
        zIndex: 1300,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 960,
          maxHeight: "92vh",
          backgroundColor: "#fff",
          borderRadius: 10,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 20px 35px rgba(0,0,0,0.25)",
        }}
      >
        <div
          style={{
            padding: "14px 20px",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 18 }}>
              {act.act_number} от {act.act_date}
            </h2>
            <span
              style={{
                padding: "3px 10px",
                fontSize: 12,
                fontWeight: 700,
                borderRadius: 999,
                backgroundColor: isDraft ? "#fef3c7" : "#dcfce7",
                color: isDraft ? "#92400e" : "#166534",
              }}
            >
              {isDraft ? "📝 Черновик" : "✅ Подписан"}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              onClick={() => setFormView("ks2")}
              style={{
                padding: "6px 12px",
                fontSize: 13,
                fontWeight: formView === "ks2" ? 700 : 500,
                backgroundColor: formView === "ks2" ? "#2563eb" : "#f1f5f9",
                color: formView === "ks2" ? "#fff" : "#334155",
                border: "none",
                borderRadius: 6,
                cursor: "pointer",
              }}
            >
              Форма КС-2 (детально)
            </button>

            <button
              onClick={() => setFormView("ks3")}
              style={{
                padding: "6px 12px",
                fontSize: 13,
                fontWeight: formView === "ks3" ? 700 : 500,
                backgroundColor: formView === "ks3" ? "#2563eb" : "#f1f5f9",
                color: formView === "ks3" ? "#fff" : "#334155",
                border: "none",
                borderRadius: 6,
                cursor: "pointer",
              }}
            >
              Справка КС-3
            </button>

            <button
              onClick={() => window.print()}
              style={{
                padding: "6px 12px",
                fontSize: 13,
                fontWeight: 600,
                backgroundColor: "#f8fafc",
                border: "1px solid #cbd5e1",
                borderRadius: 6,
                cursor: "pointer",
              }}
            >
              🖨 Печать
            </button>

            <button
              onClick={onClose}
              style={{
                border: "none",
                background: "none",
                fontSize: 18,
                cursor: "pointer",
                marginLeft: 6,
              }}
            >
              ✕
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: 20 }}>
          <div
            style={{
              marginBottom: 16,
              padding: 12,
              backgroundColor: "#f8fafc",
              borderRadius: 6,
              border: "1px solid #e2e8f0",
              fontSize: 13,
              lineHeight: 1.6,
            }}
          >
            <div>
              <strong>Объект:</strong> {projectName}
            </div>
            <div>
              <strong>Контрагент:</strong>{" "}
              {act.target_type === "client"
                ? "Заказчик объекта (по ценам сметы)"
                : `Подрядчик: ${act.contractor_name || "Не указан"} (себестоимость)`}
            </div>
            <div>
              <strong>Отчётный период:</strong> с {act.period_from} по{" "}
              {act.period_to}
            </div>
            {act.note && (
              <div>
                <strong>Примечание:</strong> {act.note}
              </div>
            )}
          </div>

          {formView === "ks2" ? (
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
                    backgroundColor: "#f1f5f9",
                    borderBottom: "2px solid #cbd5e1",
                    textAlign: "left",
                  }}
                >
                  <th style={{ padding: 8, width: 55 }}>№ поз.</th>
                  <th style={{ padding: 8 }}>Наименование работ / затрат</th>
                  <th style={{ padding: 8, width: 70 }}>Ед. изм.</th>
                  <th style={{ padding: 8, width: 95, textAlign: "right" }}>
                    Кол-во
                  </th>
                  <th style={{ padding: 8, width: 115, textAlign: "right" }}>
                    Цена (₽)
                  </th>
                  <th style={{ padding: 8, width: 125, textAlign: "right" }}>
                    Стоимость (₽)
                  </th>
                  {isDraft && <th style={{ padding: 8, width: 44 }} />}
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={it.id} style={{ borderBottom: "1px solid #e2e8f0" }}>
                    <td style={{ padding: 8, color: "#64748b" }}>
                      {it.estimate_number}
                    </td>
                    <td style={{ padding: 8 }}>{it.description}</td>
                    <td style={{ padding: 8 }}>{it.unit}</td>
                    <td
                      style={{
                        padding: 8,
                        textAlign: "right",
                        fontWeight: 600,
                      }}
                    >
                      {it.quantity}
                    </td>
                    <td style={{ padding: 8, textAlign: "right" }}>
                      {formatMoney(it.unit_price)}
                    </td>
                    <td
                      style={{
                        padding: 8,
                        textAlign: "right",
                        fontWeight: 600,
                      }}
                    >
                      {formatMoney(it.total_cost)}
                    </td>
                    {isDraft && (
                      <td style={{ padding: 8, textAlign: "center" }}>
                        <button
                          disabled={busy}
                          onClick={() => handleRemoveItem(it.id)}
                          title="Убрать из этого акта (вернётся в доступные для следующего акта)"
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
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div>
              <h3 style={{ marginTop: 0, fontSize: 16 }}>
                Справка о стоимости выполненных работ и затрат (Форма КС-3)
              </h3>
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
                      backgroundColor: "#f1f5f9",
                      borderBottom: "2px solid #cbd5e1",
                      textAlign: "left",
                    }}
                  >
                    <th style={{ padding: 10 }}>
                      Наименование пусковых комплексов, этапов, объектов
                    </th>
                    <th style={{ padding: 10, width: 170, textAlign: "right" }}>
                      С начала строительства (₽)
                    </th>
                    <th style={{ padding: 10, width: 170, textAlign: "right" }}>
                      В том числе за отчётный период (₽)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: "1px solid #e2e8f0" }}>
                    <td style={{ padding: 10 }}>
                      Всего работ и затрат по объекту «{projectName}» (без НДС)
                    </td>
                    <td
                      style={{
                        padding: 10,
                        textAlign: "right",
                        fontWeight: 600,
                      }}
                    >
                      {formatMoney(previousActsTotal + act.total_amount)}
                    </td>
                    <td
                      style={{
                        padding: 10,
                        textAlign: "right",
                        fontWeight: 600,
                      }}
                    >
                      {formatMoney(act.total_amount)}
                    </td>
                  </tr>
                  {act.vat_rate > 0 && (
                    <tr style={{ borderBottom: "1px solid #e2e8f0" }}>
                      <td style={{ padding: 10 }}>
                        Сумма НДС ({act.vat_rate}%)
                      </td>
                      <td style={{ padding: 10, textAlign: "right" }}>—</td>
                      <td style={{ padding: 10, textAlign: "right" }}>
                        {formatMoney(act.vat_amount)}
                      </td>
                    </tr>
                  )}
                  <tr style={{ backgroundColor: "#f8fafc", fontWeight: 700 }}>
                    <td style={{ padding: 10 }}>Всего с учётом НДС</td>
                    <td style={{ padding: 10, textAlign: "right" }}>
                      {formatMoney(cumulativeTotal)}
                    </td>
                    <td
                      style={{
                        padding: 10,
                        textAlign: "right",
                        color: "#16a34a",
                      }}
                    >
                      {formatMoney(act.total_with_vat)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div
          style={{
            padding: "14px 20px",
            borderTop: "1px solid #e2e8f0",
            backgroundColor: "#f8fafc",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <button
            disabled={busy}
            onClick={handleToggleSign}
            style={{
              padding: "8px 16px",
              fontSize: 13,
              fontWeight: 600,
              color: isDraft ? "#fff" : "#92400e",
              backgroundColor: isDraft ? "#16a34a" : "#fef3c7",
              border: isDraft ? "none" : "1px solid #fde68a",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            {isDraft
              ? "✅ Подписать и зафиксировать акт"
              : "↩ Вернуть в черновик для правки"}
          </button>

          <div style={{ textAlign: "right", fontSize: 14 }}>
            <span>
              Итого без НДС: <strong>{formatMoney(act.total_amount)}</strong>
            </span>
            {act.vat_rate > 0 && (
              <span style={{ marginLeft: 14 }}>
                НДС ({act.vat_rate}%):{" "}
                <strong>{formatMoney(act.vat_amount)}</strong>
              </span>
            )}
            <strong style={{ marginLeft: 14, fontSize: 16, color: "#16a34a" }}>
              Всего: {formatMoney(act.total_with_vat)}
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
}
