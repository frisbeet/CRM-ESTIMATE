import { useState } from "react";
import { formatMoney } from "../../../utils/estimateCalculations";

interface EstimateSummaryHeaderProps {
  projectName: string;
  sectionsCount: number;
  isInWork: boolean;
  hasExpandableWorks: boolean;
  areAllExpanded: boolean;
  onToggleAllWorks: () => void;
  grandCost: number;
  grandMargin: number;
  vatRate: number;
  vatAmount: number;
  grandTotalWithVat: number;
  onApplyGlobalMarkup: (markup: string) => void;
  onVatChange: (rate: number) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  typeFilter: string;
  onTypeFilterChange: (t: string) => void;
}

export function EstimateSummaryHeader({
  projectName,
  sectionsCount,
  isInWork,
  hasExpandableWorks,
  areAllExpanded,
  onToggleAllWorks,
  grandCost,
  grandMargin,
  vatRate,
  vatAmount,
  grandTotalWithVat,
  onApplyGlobalMarkup,
  onVatChange,
  searchQuery,
  onSearchChange,
  typeFilter,
  onTypeFilterChange,
}: EstimateSummaryHeaderProps) {
  const [globalMarkup, setGlobalMarkup] = useState("40");

  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 20,
          padding: 16,
          backgroundColor: "#f1f5f9",
          borderRadius: 8,
        }}
      >
        <div>
          <h1 style={{ margin: "0 0 6px 0", fontSize: 22 }}>{projectName}</h1>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ color: "#475569", fontSize: 14 }}>
              Разделов: {sectionsCount} • Двойной клик по ячейкам с ✎ для
              редактирования
            </span>

            {hasExpandableWorks && (
              <button
                onClick={onToggleAllWorks}
                style={{
                  padding: "4px 10px",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#0369a1",
                  backgroundColor: "#e0f2fe",
                  border: "1px solid #bae6fd",
                  borderRadius: 5,
                  cursor: "pointer",
                }}
              >
                {areAllExpanded
                  ? "⊟ Свернуть все ресурсы сметы"
                  : "⊞ Развернуть все ресурсы сметы"}
              </button>
            )}
          </div>
        </div>

        <div style={{ display: "flex", gap: 28, textAlign: "right" }}>
          <div>
            <div style={{ fontSize: 13, color: "#64748b" }}>Себестоимость:</div>
            <div style={{ fontSize: 20, fontWeight: 600, color: "#334155" }}>
              {formatMoney(grandCost)}
            </div>
          </div>

          {!isInWork && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                backgroundColor: "#fff",
                padding: "6px 10px",
                borderRadius: 6,
                border: "1px solid #cbd5e1",
              }}
            >
              <span style={{ fontSize: 13, color: "#475569" }}>
                Наценка на всё:
              </span>
              <input
                type="number"
                value={globalMarkup}
                onChange={(e) => setGlobalMarkup(e.target.value)}
                style={{
                  width: 64,
                  padding: "4px 6px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 4,
                  fontSize: 14,
                }}
              />
              <span style={{ fontSize: 13, color: "#475569" }}>%</span>
              <button
                onClick={() => onApplyGlobalMarkup(globalMarkup)}
                style={{
                  padding: "5px 10px",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#fff",
                  backgroundColor: "#2563eb",
                  border: "none",
                  borderRadius: 4,
                  cursor: "pointer",
                }}
              >
                Применить
              </button>
            </div>
          )}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              backgroundColor: "#fff",
              padding: "6px 10px",
              borderRadius: 6,
              border: "1px solid #cbd5e1",
            }}
          >
            <span style={{ fontSize: 13, color: "#475569" }}>Налог:</span>
            <select
              value={vatRate}
              onChange={(e) => onVatChange(Number(e.target.value))}
              style={{
                padding: "4px 6px",
                border: "1px solid #cbd5e1",
                borderRadius: 4,
                fontSize: 13,
                backgroundColor: "#f8fafc",
                cursor: "pointer",
              }}
            >
              <option value={0}>Без НДС</option>
              <option value={5}>УСН 5%</option>
              <option value={7}>УСН 7%</option>
              <option value={10}>НДС 10%</option>
              <option value={20}>НДС 20%</option>
              <option value={22}>НДС 22%</option>
            </select>
          </div>

          <div>
            <div style={{ fontSize: 13, color: "#64748b" }}>
              {vatRate > 0
                ? `Итого (с налогом ${vatRate}%):`
                : "Итого заказчику:"}
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, color: "#0f172a" }}>
              {formatMoney(grandTotalWithVat)}
            </div>
            {vatRate > 0 && (
              <div style={{ fontSize: 12, color: "#475569" }}>
                в т.ч. налог: {formatMoney(vatAmount)}
              </div>
            )}
          </div>

          <div>
            <div style={{ fontSize: 13, color: "#64748b" }}>
              Прибыль (маржа):
            </div>
            <div
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: grandMargin >= 0 ? "#16a34a" : "#dc2626",
              }}
            >
              {formatMoney(grandMargin)}
            </div>
          </div>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          marginBottom: 16,
          padding: "10px 14px",
          backgroundColor: "#fff",
          border: "1px solid #e2e8f0",
          borderRadius: 8,
        }}
      >
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="🔍 Поиск по названию работы или ресурса..."
          style={{
            flex: 1,
            padding: "7px 12px",
            fontSize: 14,
            border: "1px solid #cbd5e1",
            borderRadius: 6,
            outline: "none",
          }}
        />
        <select
          value={typeFilter}
          onChange={(e) => onTypeFilterChange(e.target.value)}
          style={{
            padding: "7px 12px",
            fontSize: 14,
            border: "1px solid #cbd5e1",
            borderRadius: 6,
            backgroundColor: "#f8fafc",
            cursor: "pointer",
          }}
        >
          <option value="ALL">Все типы</option>
          <option value="Работа">Только работы</option>
          <option value="Материал">Материал</option>
          <option value="Люди">Люди</option>
          <option value="Механизм">Механизм</option>
          <option value="Накладные">Накладные</option>
        </select>
        {(searchQuery.trim() !== "" || typeFilter !== "ALL") && (
          <button
            onClick={() => {
              onSearchChange("");
              onTypeFilterChange("ALL");
            }}
            style={{
              padding: "7px 12px",
              fontSize: 13,
              fontWeight: 600,
              color: "#475569",
              backgroundColor: "#f1f5f9",
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            ✕ Сбросить
          </button>
        )}
      </div>
    </>
  );
}
