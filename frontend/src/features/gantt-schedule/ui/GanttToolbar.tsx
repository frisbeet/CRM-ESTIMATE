import { useState } from "react";
import type { Contractor } from "../../../types/estimate";

interface GanttToolbarProps {
  projectName: string;
  contractors: Contractor[];
  selectedContractorId: string;
  dayWidth: number;
  isCalculating: boolean;
  isSaving: boolean;
  pendingCount: number;
  isProjectLocked: boolean;
  onContractorChange: (id: string) => void;
  onDayWidthChange: (width: number) => void;
  onAutoCalculate: (startDate: string) => void;
  onApplyChanges: () => void;
  onDiscardChanges: () => void;
  onBackToProjects: () => void;
  onBackToEstimate: () => void;
}

export function GanttToolbar({
  projectName,
  contractors,
  selectedContractorId,
  dayWidth,
  isCalculating,
  isSaving,
  pendingCount,
  isProjectLocked,
  onContractorChange,
  onDayWidthChange,
  onAutoCalculate,
  onApplyChanges,
  onDiscardChanges,
  onBackToProjects,
  onBackToEstimate,
}: GanttToolbarProps) {
  const [baseStartDate, setBaseStartDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );

  return (
    <div style={{ marginBottom: 16 }}>
      {/* Верхняя строка навигации */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 12,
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

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontSize: 12,
            color: "#475569",
          }}
        >
          <span>👷 Трудочасы (Люди)</span>
          <span>📦 Материалы</span>
          <span>🚜 Механизмы</span>
          <span>💼 Накладные</span>
        </div>
      </div>

      {/* Панель управления, авторасчёта и применения изменений */}
      <div
        style={{
          padding: 14,
          backgroundColor: pendingCount > 0 ? "#fefce8" : "#f1f5f9",
          borderRadius: 8,
          border: pendingCount > 0 ? "1px solid #fde047" : "1px solid #e2e8f0",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 14,
        }}
      >
        <div>
          <h1 style={{ margin: "0 0 2px 0", fontSize: 20 }}>
            📅 График работ (Гант): {projectName}
          </h1>
          <div style={{ fontSize: 13, color: "#475569" }}>
            {pendingCount > 0
              ? `Есть несохранённые изменения по работам (${pendingCount} шт.) — нажмите «Применить»`
              : "Сроки строятся по работам; длительность рассчитывается из трудочасов бригады"}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          {pendingCount > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button
                disabled={isSaving}
                onClick={onApplyChanges}
                style={{
                  padding: "7px 14px",
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#fff",
                  backgroundColor: isSaving ? "#94a3b8" : "#16a34a",
                  border: "none",
                  borderRadius: 6,
                  cursor: isSaving ? "default" : "pointer",
                  boxShadow: "0 1px 2px rgba(0,0,0,0.1)",
                }}
              >
                {isSaving ? "Сохраняем..." : `✅ Применить (${pendingCount})`}
              </button>

              <button
                disabled={isSaving}
                onClick={onDiscardChanges}
                style={{
                  padding: "7px 12px",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#b91c1c",
                  backgroundColor: "#fee2e2",
                  border: "1px solid #fecaca",
                  borderRadius: 6,
                  cursor: isSaving ? "default" : "pointer",
                }}
              >
                ↩ Отменить
              </button>
            </div>
          )}

          <select
            value={selectedContractorId}
            onChange={(e) => onContractorChange(e.target.value)}
            style={{
              padding: "7px 10px",
              fontSize: 13,
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              backgroundColor: "#fff",
            }}
          >
            <option value="ALL">Все подрядчики</option>
            <option value="">— Без подрядчика —</option>
            {contractors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={dayWidth}
            onChange={(e) => onDayWidthChange(Number(e.target.value))}
            title="Масштаб временной шкалы"
            style={{
              padding: "7px 10px",
              fontSize: 13,
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              backgroundColor: "#fff",
            }}
          >
            <option value={42}>Масштаб: Дни (крупно)</option>
            <option value={28}>Масштаб: Дни (средне)</option>
            <option value={16}>Масштаб: Недели (компактно)</option>
          </select>

          {!isProjectLocked && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "4px 8px",
                backgroundColor: "#fff",
                border: "1px solid #cbd5e1",
                borderRadius: 6,
              }}
            >
              <span style={{ fontSize: 12, color: "#64748b" }}>Старт с:</span>
              <input
                type="date"
                value={baseStartDate}
                onChange={(e) => setBaseStartDate(e.target.value)}
                style={{
                  border: "none",
                  fontSize: 13,
                  color: "#0f172a",
                  outline: "none",
                }}
              />
              <button
                disabled={isCalculating || isSaving}
                onClick={() => onAutoCalculate(baseStartDate)}
                title="Рассчитать длительность всех работ по ресурсу «Люди» (чел.-ч) и выстроить последовательно"
                style={{
                  padding: "6px 12px",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#fff",
                  backgroundColor:
                    isCalculating || isSaving ? "#94a3b8" : "#2563eb",
                  border: "none",
                  borderRadius: 5,
                  cursor: isCalculating || isSaving ? "default" : "pointer",
                }}
              >
                {isCalculating ? "Считаем..." : "⚡ Авторасчёт по трудочасам"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
