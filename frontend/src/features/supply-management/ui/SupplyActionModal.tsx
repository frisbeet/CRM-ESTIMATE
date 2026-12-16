import { useEffect, useState } from "react";
import { estimateApi } from "../../../api/estimateApi";
import type {
  SupplyDelivery,
  SupplyItemOverview,
} from "../../../types/estimate";
import { formatMoney } from "../../../utils/estimateCalculations";

export type SupplyModalMode = "order" | "delivery" | "consume";

interface SupplyActionModalProps {
  projectId: string;
  item: SupplyItemOverview | null;
  initialMode: SupplyModalMode;
  onClose: () => void;
  onSuccess: (updatedCompletedQty?: {
    itemId: string;
    completedQuantity: number;
  }) => void;
}

export function SupplyActionModal({
  projectId,
  item,
  initialMode,
  onClose,
  onSuccess,
}: SupplyActionModalProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [mode, setMode] = useState<SupplyModalMode>(initialMode);
  const [date, setDate] = useState(today);
  const [supplier, setSupplier] = useState("");
  const [docNumber, setDocNumber] = useState("");
  const [quantity, setQuantity] = useState<number>(0);
  const [unitPrice, setUnitPrice] = useState<number>(0);
  const [note, setNote] = useState("");
  const [deliveries, setDeliveries] = useState<SupplyDelivery[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!item) return;
    setMode(initialMode);
    setUnitPrice(item.plan_unit_price);
    setDocNumber("");
    setNote("");

    if (initialMode === "order") {
      setDate(item.work_start_date || today);
      setQuantity(
        Math.max(
          0,
          Math.round((item.plan_qty - item.ordered_qty) * 1000) / 1000,
        ) || item.plan_qty,
      );
    } else if (initialMode === "delivery") {
      setDate(today);
      setQuantity(
        Math.max(
          0,
          Math.round((item.plan_qty - item.delivered_qty) * 1000) / 1000,
        ) || 1,
      );
    } else {
      setDate(today);
      setQuantity(
        Math.max(
          0,
          Math.round((item.plan_qty - item.consumed_qty) * 1000) / 1000,
        ) || 1,
      );
    }

    estimateApi
      .listSupplyDeliveries(projectId, item.item_id)
      .then(setDeliveries)
      .catch(() => {});
  }, [item, initialMode, projectId]);

  if (!item) return null;

  const priceDiff =
    Math.round((item.plan_unit_price - unitPrice) * quantity * 100) / 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quantity <= 0) {
      alert("Укажите количество больше 0");
      return;
    }

    setSaving(true);
    try {
      if (mode === "order") {
        await estimateApi.createSupplyRequest(projectId, {
          item_id: item.item_id,
          supplier_name: supplier,
          needed_by_date: date || null,
          ordered_qty: quantity,
          fact_unit_price: unitPrice,
          status: "ordered",
          note,
        });
        onSuccess();
      } else if (mode === "delivery") {
        await estimateApi.createSupplyDelivery(projectId, {
          item_id: item.item_id,
          delivery_date: date || today,
          doc_number: docNumber,
          supplier_name: supplier,
          quantity,
          unit_price: unitPrice,
          note,
        });
        onSuccess();
      } else {
        const res = await estimateApi.addItemProgressEntry(
          item.item_id,
          date || today,
          quantity,
          note || "Списано через модуль снабжения",
        );
        onSuccess({
          itemId: item.item_id,
          completedQuantity: res.completed_quantity,
        });
      }
      onClose();
    } catch (err: any) {
      alert(err?.message || "Ошибка сохранения операции");
    } finally {
      setSaving(false);
    }
  };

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
          maxWidth: 680,
          maxHeight: "90vh",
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
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: 17 }}>{item.description}</h3>
            <div style={{ fontSize: 12, color: "#64748b" }}>
              План: {item.plan_qty} {item.unit} ×{" "}
              {formatMoney(item.plan_unit_price)} | Поставлено:{" "}
              {item.delivered_qty} | Израсходовано: {item.consumed_qty}
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              border: "none",
              background: "none",
              fontSize: 18,
              cursor: "pointer",
            }}
          >
            ✕
          </button>
        </div>

        {/* Переключатель режима операции */}
        <div
          style={{
            display: "flex",
            gap: 8,
            padding: "10px 20px",
            backgroundColor: "#f8fafc",
            borderBottom: "1px solid #e2e8f0",
          }}
        >
          {[
            { id: "delivery", label: "📦 Приход на объект (УПД)" },
            { id: "order", label: "🛒 Заказ поставщику" },
            { id: "consume", label: "📊 Списать в расход" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id as SupplyModalMode)}
              style={{
                padding: "6px 12px",
                fontSize: 13,
                fontWeight: mode === tab.id ? 700 : 500,
                backgroundColor: mode === tab.id ? "#2563eb" : "#fff",
                color: mode === tab.id ? "#fff" : "#334155",
                border: "1px solid #cbd5e1",
                borderRadius: 6,
                cursor: "pointer",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={handleSubmit}
          style={{ padding: 20, overflowY: "auto" }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 12,
              marginBottom: 12,
            }}
          >
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  color: "#475569",
                  marginBottom: 4,
                }}
              >
                {mode === "order"
                  ? "Требуется на объект к дате"
                  : "Дата операции"}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                style={{
                  width: "100%",
                  padding: "7px 9px",
                  borderRadius: 5,
                  border: "1px solid #cbd5e1",
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  color: "#475569",
                  marginBottom: 4,
                }}
              >
                Количество ({item.unit})
              </label>
              <input
                type="number"
                step="any"
                min={0.0001}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value) || 0)}
                style={{
                  width: "100%",
                  padding: "7px 9px",
                  borderRadius: 5,
                  border: "1px solid #cbd5e1",
                }}
              />
            </div>

            {mode !== "consume" && (
              <>
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: 12,
                      color: "#475569",
                      marginBottom: 4,
                    }}
                  >
                    Фактическая цена закупки за {item.unit} (₽)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(Number(e.target.value) || 0)}
                    style={{
                      width: "100%",
                      padding: "7px 9px",
                      borderRadius: 5,
                      border: "1px solid #cbd5e1",
                    }}
                  />
                </div>

                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: 12,
                      color: "#475569",
                      marginBottom: 4,
                    }}
                  >
                    Поставщик
                  </label>
                  <input
                    type="text"
                    value={supplier}
                    onChange={(e) => setSupplier(e.target.value)}
                    placeholder="Например: Петрович / Леруа"
                    style={{
                      width: "100%",
                      padding: "7px 9px",
                      borderRadius: 5,
                      border: "1px solid #cbd5e1",
                    }}
                  />
                </div>
              </>
            )}

            {mode === "delivery" && (
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 12,
                    color: "#475569",
                    marginBottom: 4,
                  }}
                >
                  Номер накладной / УПД
                </label>
                <input
                  type="text"
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value)}
                  placeholder="УПД №145"
                  style={{
                    width: "100%",
                    padding: "7px 9px",
                    borderRadius: 5,
                    border: "1px solid #cbd5e1",
                  }}
                />
              </div>
            )}

            <div
              style={{ gridColumn: mode === "delivery" ? "auto" : "1 / -1" }}
            >
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  color: "#475569",
                  marginBottom: 4,
                }}
              >
                Примечание
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Комментарий..."
                style={{
                  width: "100%",
                  padding: "7px 9px",
                  borderRadius: 5,
                  border: "1px solid #cbd5e1",
                }}
              />
            </div>
          </div>

          {mode !== "consume" && quantity > 0 && (
            <div
              style={{
                padding: 10,
                marginBottom: 14,
                borderRadius: 6,
                fontSize: 13,
                backgroundColor: priceDiff >= 0 ? "#f0fdf4" : "#fef2f2",
                color: priceDiff >= 0 ? "#166534" : "#b91c1c",
                border: `1px solid ${priceDiff >= 0 ? "#bbf7d0" : "#fecaca"}`,
              }}
            >
              Сумма операции:{" "}
              <strong>{formatMoney(quantity * unitPrice)}</strong> (
              {priceDiff >= 0
                ? `экономия на цене: +${formatMoney(priceDiff)}`
                : `удорожание от сметы: ${formatMoney(priceDiff)}`}
              )
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: "8px 14px",
                borderRadius: 6,
                border: "1px solid #cbd5e1",
                backgroundColor: "#f8fafc",
                cursor: "pointer",
              }}
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: "8px 16px",
                fontWeight: 600,
                color: "#fff",
                backgroundColor: "#16a34a",
                border: "none",
                borderRadius: 6,
                cursor: "pointer",
              }}
            >
              {saving ? "Сохраняем..." : "✅ Провести операцию"}
            </button>
          </div>

          {deliveries.length > 0 && (
            <div
              style={{
                marginTop: 18,
                borderTop: "1px solid #e2e8f0",
                paddingTop: 12,
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>
                История поставок на объект ({deliveries.length}):
              </div>
              {deliveries.map((d) => (
                <div
                  key={d.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 12,
                    padding: "5px 0",
                    borderBottom: "1px solid #f1f5f9",
                  }}
                >
                  <span>
                    {d.delivery_date} • {d.doc_number || "Без номера"} (
                    {d.supplier_name || "Поставщик не указан"})
                  </span>
                  <strong>
                    +{d.quantity} {item.unit} × {formatMoney(d.unit_price)} ={" "}
                    {formatMoney(d.total_cost)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
