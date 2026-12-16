import { useEffect, useMemo, useState } from "react";
import { estimateApi } from "../../../api/estimateApi";
import type {
  ActCandidate,
  Contractor,
  Project,
} from "../../../types/estimate";
import { formatMoney } from "../../../utils/estimateCalculations";

interface ActCreateModalProps {
  isOpen: boolean;
  project: Project;
  contractors: Contractor[];
  defaultTargetType: "client" | "contractor";
  existingActsCount: number;
  onClose: () => void;
  onCreated: () => void;
}

export function ActCreateModal({
  isOpen,
  project,
  contractors,
  defaultTargetType,
  existingActsCount,
  onClose,
  onCreated,
}: ActCreateModalProps) {
  const today = new Date().toISOString().slice(0, 10);
  const firstDayOfMonth = `${today.slice(0, 8)}01`;

  const [targetType, setTargetType] = useState<"client" | "contractor">(
    defaultTargetType,
  );
  const [contractorId, setContractorId] = useState<string>("");
  const [actNumber, setActNumber] = useState(`КС-2 №${existingActsCount + 1}`);
  const [actDate, setActDate] = useState(today);
  const [periodFrom, setPeriodFrom] = useState(firstDayOfMonth);
  const [periodTo, setPeriodTo] = useState(today);
  const [note, setNote] = useState("");

  const [candidates, setCandidates] = useState<ActCandidate[]>([]);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [customQuantities, setCustomQuantities] = useState<
    Record<string, number>
  >({});
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTargetType(defaultTargetType);
    setActNumber(`КС-2 №${existingActsCount + 1}`);
    if (
      defaultTargetType === "contractor" &&
      !contractorId &&
      contractors.length > 0
    ) {
      setContractorId(contractors[0].id);
    }
  }, [isOpen, defaultTargetType, existingActsCount]);

  useEffect(() => {
    if (!isOpen) return;
    if (targetType === "contractor" && !contractorId) {
      setCandidates([]);
      return;
    }

    setLoading(true);
    estimateApi
      .listActCandidates(project.id, {
        target_type: targetType,
        contractor_id: targetType === "contractor" ? contractorId : undefined,
        period_from: periodFrom,
        period_to: periodTo,
      })
      .then((list) => {
        setCandidates(list);
        const nextSel: Record<string, boolean> = {};
        const nextQty: Record<string, number> = {};
        list.forEach((c) => {
          nextSel[c.item_id] = true;
          nextQty[c.item_id] = c.available_qty;
        });
        setSelectedIds(nextSel);
        setCustomQuantities(nextQty);
      })
      .catch((err) => alert(err?.message || "Ошибка подбора позиций"))
      .finally(() => setLoading(false));
  }, [isOpen, project.id, targetType, contractorId, periodFrom, periodTo]);

  const filteredCandidates = useMemo(() => {
    if (typeFilter === "ALL") return candidates;
    return candidates.filter((c) => {
      const t = (c.item_type || "").toLowerCase();
      if (typeFilter === "WORK") return t === "работа";
      if (typeFilter === "MAT") return t === "материал";
      return t !== "работа" && t !== "материал";
    });
  }, [candidates, typeFilter]);

  const selectedItems = useMemo(
    () => candidates.filter((c) => selectedIds[c.item_id]),
    [candidates, selectedIds],
  );

  const subtotal = useMemo(() => {
    const sum = selectedItems.reduce((acc, c) => {
      const qty = customQuantities[c.item_id] ?? c.available_qty;
      return acc + qty * c.unit_price;
    }, 0);
    return Math.round(sum * 100) / 100;
  }, [selectedItems, customQuantities]);

  const vatRate = targetType === "client" ? project.vat_rate || 0 : 0;
  const vatAmount = Math.round(subtotal * (vatRate / 100) * 100) / 100;
  const grandTotal = Math.round((subtotal + vatAmount) * 100) / 100;

  if (!isOpen) return null;

  const handleToggleAllVisible = (checked: boolean) => {
    setSelectedIds((prev) => {
      const copy = { ...prev };
      filteredCandidates.forEach((c) => {
        copy[c.item_id] = checked;
      });
      return copy;
    });
  };

  const handleSubmit = async () => {
    if (selectedItems.length === 0) {
      alert("Выберите хотя бы одну позицию для включения в акт");
      return;
    }
    if (targetType === "contractor" && !contractorId) {
      alert("Выберите подрядчика");
      return;
    }

    setSaving(true);
    try {
      await estimateApi.createAct(project.id, {
        act_number: actNumber.trim() || "КС-2 №1",
        act_date: actDate,
        period_from: periodFrom,
        period_to: periodTo,
        target_type: targetType,
        contractor_id: targetType === "contractor" ? contractorId : null,
        vat_rate: vatRate,
        note,
        items: selectedItems.map((c) => ({
          item_id: c.item_id,
          estimate_number: c.estimate_number,
          item_type: c.item_type,
          description: c.description,
          unit: c.unit,
          quantity: customQuantities[c.item_id] ?? c.available_qty,
          unit_price: c.unit_price,
        })),
      });
      onCreated();
      onClose();
    } catch (err: any) {
      alert(err?.message || "Ошибка создания акта");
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
          maxWidth: 1020,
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
          }}
        >
          <h2 style={{ margin: 0, fontSize: 18 }}>
            📄 Формирование акта КС-2 / КС-3
          </h2>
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

        {/* Параметры акта */}
        <div
          style={{
            padding: "14px 20px",
            backgroundColor: "#f8fafc",
            borderBottom: "1px solid #e2e8f0",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
            gap: 12,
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
              Кому выставляется акт
            </label>
            <select
              value={targetType}
              onChange={(e) =>
                setTargetType(e.target.value as "client" | "contractor")
              }
              style={{
                width: "100%",
                padding: "6px 8px",
                borderRadius: 5,
                border: "1px solid #cbd5e1",
              }}
            >
              <option value="client">🏢 Заказчику (цены сметы)</option>
              <option value="contractor">👷 Подрядчику (себестоимость)</option>
            </select>
          </div>

          {targetType === "contractor" && (
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  color: "#475569",
                  marginBottom: 4,
                }}
              >
                Подрядчик
              </label>
              <select
                value={contractorId}
                onChange={(e) => setContractorId(e.target.value)}
                style={{
                  width: "100%",
                  padding: "6px 8px",
                  borderRadius: 5,
                  border: "1px solid #cbd5e1",
                }}
              >
                <option value="">— Выберите подрядчика —</option>
                {contractors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              style={{
                display: "block",
                fontSize: 12,
                color: "#475569",
                marginBottom: 4,
              }}
            >
              Номер акта
            </label>
            <input
              value={actNumber}
              onChange={(e) => setActNumber(e.target.value)}
              style={{
                width: "100%",
                padding: "6px 8px",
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
              Дата составления
            </label>
            <input
              type="date"
              value={actDate}
              onChange={(e) => setActDate(e.target.value)}
              style={{
                width: "100%",
                padding: "6px 8px",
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
              Период работ с
            </label>
            <input
              type="date"
              value={periodFrom}
              onChange={(e) => setPeriodFrom(e.target.value)}
              style={{
                width: "100%",
                padding: "6px 8px",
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
              Период работ по
            </label>
            <input
              type="date"
              value={periodTo}
              onChange={(e) => setPeriodTo(e.target.value)}
              style={{
                width: "100%",
                padding: "6px 8px",
                borderRadius: 5,
                border: "1px solid #cbd5e1",
              }}
            />
          </div>
        </div>

        {/* Фильтр по типу позиций */}
        <div
          style={{
            padding: "10px 20px",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", gap: 6 }}>
            {[
              { id: "ALL", label: "Все доступные" },
              { id: "WORK", label: "🔨 Работы" },
              { id: "MAT", label: "📦 Материалы" },
              { id: "OTHER", label: "🚜 Механизмы / Накладные" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setTypeFilter(tab.id)}
                style={{
                  padding: "4px 10px",
                  fontSize: 12,
                  fontWeight: typeFilter === tab.id ? 700 : 500,
                  backgroundColor:
                    typeFilter === tab.id ? "#2563eb" : "#f1f5f9",
                  color: typeFilter === tab.id ? "#fff" : "#334155",
                  border: "none",
                  borderRadius: 5,
                  cursor: "pointer",
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span style={{ fontSize: 12, color: "#64748b" }}>
            Снятые галочки не теряются — они останутся доступными для следующего
            акта
          </span>
        </div>

        {/* Таблица позиций-кандидатов */}
        <div style={{ flex: 1, overflowY: "auto", padding: "0 20px" }}>
          {loading ? (
            <div style={{ padding: 30, textAlign: "center", color: "#64748b" }}>
              Подбираем выполненные позиции за период...
            </div>
          ) : filteredCandidates.length === 0 ? (
            <div style={{ padding: 30, textAlign: "center", color: "#64748b" }}>
              Нет выполненных и незаактированных позиций за выбранный период.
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
                    borderBottom: "2px solid #e2e8f0",
                    textAlign: "left",
                    color: "#475569",
                    backgroundColor: "#fff",
                    position: "sticky",
                    top: 0,
                  }}
                >
                  <th style={{ padding: "8px 6px", width: 32 }}>
                    <input
                      type="checkbox"
                      checked={
                        filteredCandidates.length > 0 &&
                        filteredCandidates.every((c) => selectedIds[c.item_id])
                      }
                      onChange={(e) => handleToggleAllVisible(e.target.checked)}
                    />
                  </th>
                  <th style={{ padding: "8px 6px", width: 50 }}>№</th>
                  <th style={{ padding: "8px 6px" }}>Наименование / Раздел</th>
                  <th style={{ padding: "8px 6px", width: 65 }}>Ед.</th>
                  <th
                    style={{
                      padding: "8px 6px",
                      width: 90,
                      textAlign: "right",
                    }}
                  >
                    Доступно
                  </th>
                  <th
                    style={{
                      padding: "8px 6px",
                      width: 95,
                      textAlign: "right",
                    }}
                  >
                    В акт
                  </th>
                  <th
                    style={{
                      padding: "8px 6px",
                      width: 105,
                      textAlign: "right",
                    }}
                  >
                    Цена
                  </th>
                  <th
                    style={{
                      padding: "8px 6px",
                      width: 115,
                      textAlign: "right",
                    }}
                  >
                    Сумма
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredCandidates.map((c) => {
                  const checked = !!selectedIds[c.item_id];
                  const qty = customQuantities[c.item_id] ?? c.available_qty;
                  const rowSum = Math.round(qty * c.unit_price * 100) / 100;

                  return (
                    <tr
                      key={c.item_id}
                      style={{
                        borderBottom: "1px solid #f1f5f9",
                        backgroundColor: checked ? "#f0fdf4" : "#fff",
                      }}
                    >
                      <td style={{ padding: "8px 6px" }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedIds((prev) => ({
                              ...prev,
                              [c.item_id]: e.target.checked,
                            }))
                          }
                        />
                      </td>
                      <td style={{ padding: "8px 6px", color: "#64748b" }}>
                        {c.estimate_number}
                      </td>
                      <td style={{ padding: "8px 6px" }}>
                        <div style={{ fontWeight: 500 }}>{c.description}</div>
                        <div style={{ fontSize: 11, color: "#64748b" }}>
                          {c.section_name}
                          {c.parent_work_title
                            ? ` • ${c.parent_work_title}`
                            : ""}
                        </div>
                      </td>
                      <td style={{ padding: "8px 6px" }}>{c.unit}</td>
                      <td
                        style={{
                          padding: "8px 6px",
                          textAlign: "right",
                          color: "#475569",
                        }}
                      >
                        {c.available_qty}
                      </td>
                      <td style={{ padding: "8px 6px", textAlign: "right" }}>
                        <input
                          type="number"
                          step="0.01"
                          min={0.001}
                          max={c.available_qty}
                          disabled={!checked}
                          value={qty}
                          onChange={(e) => {
                            const val = Math.min(
                              c.available_qty,
                              Math.max(0, Number(e.target.value) || 0),
                            );
                            setCustomQuantities((prev) => ({
                              ...prev,
                              [c.item_id]: val,
                            }));
                          }}
                          style={{
                            width: 80,
                            padding: "3px 6px",
                            textAlign: "right",
                            border: "1px solid #cbd5e1",
                            borderRadius: 4,
                          }}
                        />
                      </td>
                      <td style={{ padding: "8px 6px", textAlign: "right" }}>
                        {formatMoney(c.unit_price)}
                      </td>
                      <td
                        style={{
                          padding: "8px 6px",
                          textAlign: "right",
                          fontWeight: 600,
                        }}
                      >
                        {formatMoney(rowSum)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Подвал с итогами */}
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
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Примечание к акту (необязательно)..."
            style={{
              width: 300,
              padding: "7px 10px",
              fontSize: 13,
              border: "1px solid #cbd5e1",
              borderRadius: 6,
            }}
          />

          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ textAlign: "right", fontSize: 13 }}>
              <div>
                Выбрано позиций: <strong>{selectedItems.length}</strong> | Без
                НДС: <strong>{formatMoney(subtotal)}</strong>
              </div>
              {vatRate > 0 && (
                <div style={{ color: "#475569" }}>
                  НДС ({vatRate}%): <strong>{formatMoney(vatAmount)}</strong>
                </div>
              )}
              <div style={{ fontSize: 16, fontWeight: 700, color: "#16a34a" }}>
                Итого в акт: {formatMoney(grandTotal)}
              </div>
            </div>

            <button
              disabled={saving || selectedItems.length === 0}
              onClick={handleSubmit}
              style={{
                padding: "9px 18px",
                fontSize: 14,
                fontWeight: 600,
                color: "#fff",
                backgroundColor:
                  saving || selectedItems.length === 0 ? "#94a3b8" : "#16a34a",
                border: "none",
                borderRadius: 6,
                cursor:
                  saving || selectedItems.length === 0 ? "default" : "pointer",
              }}
            >
              {saving ? "Формируем..." : "✅ Сформировать акт"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
