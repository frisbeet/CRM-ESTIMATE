import { useState } from "react";
import type { Contractor } from "../../../types/estimate";

interface SectionBulkActionsBarProps {
  selectedCount: number;
  contractors: Contractor[];
  onApplyMarkup: (percent: number) => Promise<void>;
  onAssignContractor: (contractorId: string | null) => Promise<void>;
  onDeleteSelected: () => Promise<void>;
}

export function SectionBulkActionsBar({
  selectedCount,
  contractors,
  onApplyMarkup,
  onAssignContractor,
  onDeleteSelected,
}: SectionBulkActionsBarProps) {
  const [batchMarkupInput, setBatchMarkupInput] = useState("40");
  const [batchContractorId, setBatchContractorId] = useState("");

  const handleApplyMarkupClick = async () => {
    const pct = Number(batchMarkupInput.replace(",", "."));
    if (isNaN(pct) || pct < -100 || selectedCount === 0) return;
    await onApplyMarkup(pct);
  };

  const handleAssignContractorClick = async () => {
    if (selectedCount === 0) return;
    await onAssignContractor(batchContractorId || null);
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "8px 12px",
        marginBottom: 8,
        backgroundColor: "#eff6ff",
        border: "1px solid #bfdbfe",
        borderRadius: 6,
      }}
    >
      <span style={{ fontSize: 13, fontWeight: 600, color: "#1e40af" }}>
        Выбрано позиций: {selectedCount}
      </span>

      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 13, color: "#1e3a8a" }}>Наценка:</span>
          <input
            type="number"
            value={batchMarkupInput}
            onChange={(e) => setBatchMarkupInput(e.target.value)}
            style={{
              width: 60,
              padding: "3px 6px",
              border: "1px solid #93c5fd",
              borderRadius: 4,
              fontSize: 13,
            }}
          />
          <span style={{ fontSize: 13, color: "#1e3a8a" }}>%</span>
          <button
            onClick={handleApplyMarkupClick}
            style={{
              padding: "4px 10px",
              fontSize: 13,
              fontWeight: 600,
              color: "#fff",
              backgroundColor: "#2563eb",
              border: "none",
              borderRadius: 4,
              cursor: "pointer",
            }}
          >
            Применить к выбранным
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 13, color: "#1e3a8a" }}>Подрядчик:</span>
          <select
            value={batchContractorId}
            onChange={(e) => setBatchContractorId(e.target.value)}
            style={{
              padding: "4px 8px",
              border: "1px solid #93c5fd",
              borderRadius: 4,
              fontSize: 13,
              backgroundColor: "#fff",
            }}
          >
            <option value="">— Снять подрядчика —</option>
            {contractors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            onClick={handleAssignContractorClick}
            style={{
              padding: "4px 10px",
              fontSize: 13,
              fontWeight: 600,
              color: "#fff",
              backgroundColor: "#059669",
              border: "none",
              borderRadius: 4,
              cursor: "pointer",
            }}
          >
            Назначить
          </button>
        </div>

        <button
          onClick={onDeleteSelected}
          style={{
            padding: "4px 10px",
            fontSize: 13,
            fontWeight: 600,
            color: "#dc2626",
            backgroundColor: "#fee2e2",
            border: "1px solid #fecaca",
            borderRadius: 4,
            cursor: "pointer",
          }}
        >
          Удалить выбранные
        </button>
      </div>
    </div>
  );
}
