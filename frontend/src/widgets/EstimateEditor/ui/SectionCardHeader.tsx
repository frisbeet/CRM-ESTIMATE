import { useState } from "react";
import { formatMoney } from "../../../utils/estimateCalculations";

interface SectionCardHeaderProps {
  sectionId: string;
  sectionName: string;
  sectionIndex: number;
  itemsCount: number;
  effectiveCollapsed: boolean;
  isProjectLocked: boolean;
  isFiltering: boolean;
  parentWorkIds: string[];
  areAllWorksExpanded: boolean;
  sectionCost: number;
  sectionTotal: number;
  onDragStart: () => void;
  onToggleCollapse: (sectionId: string) => void;
  onToggleAllWorks: (workIds: string[], expand: boolean) => void;
  onRenameSection: (sectionId: string, newName: string) => void;
  onDuplicateSection: (sectionId: string) => void;
  onDeleteSection: (sectionId: string, sectionName: string) => void;
  onLockedAttempt: (message: string) => void;
}

export function SectionCardHeader({
  sectionId,
  sectionName,
  sectionIndex,
  itemsCount,
  effectiveCollapsed,
  isProjectLocked,
  isFiltering,
  parentWorkIds,
  areAllWorksExpanded,
  sectionCost,
  sectionTotal,
  onDragStart,
  onToggleCollapse,
  onToggleAllWorks,
  onRenameSection,
  onDuplicateSection,
  onDeleteSection,
  onLockedAttempt,
}: SectionCardHeaderProps) {
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState(sectionName);

  const handleSaveName = () => {
    const trimmed = draftName.trim();
    setIsEditingName(false);
    if (trimmed && trimmed !== sectionName) {
      onRenameSection(sectionId, trimmed);
    } else {
      setDraftName(sectionName);
    }
  };

  return (
    <div
      draggable={!isProjectLocked}
      onDragStart={onDragStart}
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 12,
        marginBottom: effectiveCollapsed ? 0 : 8,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          minWidth: 0,
          flexWrap: "wrap",
        }}
      >
        {!isProjectLocked && (
          <span
            style={{
              cursor: "grab",
              fontSize: 18,
              color: "#94a3b8",
              userSelect: "none",
            }}
            title="Потяните за шапку, чтобы поменять разделы местами"
          >
            ⠿
          </span>
        )}

        <button
          onClick={() => onToggleCollapse(sectionId)}
          title={effectiveCollapsed ? "Развернуть раздел" : "Свернуть раздел"}
          style={{
            width: 26,
            height: 26,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 5,
            border: "1px solid #cbd5e1",
            backgroundColor: "#f8fafc",
            color: "#0f172a",
            fontWeight: 700,
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          {effectiveCollapsed ? "▸" : "▾"}
        </button>

        {isEditingName && !isProjectLocked ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 17, fontWeight: 700 }}>
              Раздел {sectionIndex + 1}.
            </span>
            <input
              autoFocus
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={handleSaveName}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSaveName();
                if (e.key === "Escape") setIsEditingName(false);
              }}
              style={{
                fontSize: 17,
                fontWeight: 600,
                padding: "4px 8px",
                borderRadius: 4,
                border: "1px solid #2563eb",
                minWidth: 280,
              }}
            />
          </div>
        ) : (
          <h2
            onDoubleClick={() => {
              if (!isProjectLocked) {
                setDraftName(sectionName);
                setIsEditingName(true);
              } else {
                onLockedAttempt(
                  "Смета в статусе «В работе». Переключите на «В разработке», чтобы переименовать раздел.",
                );
              }
            }}
            style={{
              margin: 0,
              fontSize: 17,
              cursor: isProjectLocked ? "default" : "pointer",
            }}
          >
            Раздел {sectionIndex + 1}. {sectionName} {!isProjectLocked && "✎"}{" "}
            <span style={{ fontSize: 13, fontWeight: 400, color: "#64748b" }}>
              ({itemsCount} поз.)
            </span>
          </h2>
        )}

        {parentWorkIds.length > 0 && !isFiltering && (
          <button
            onClick={() =>
              onToggleAllWorks(parentWorkIds, !areAllWorksExpanded)
            }
            style={{
              padding: "3px 8px",
              fontSize: 12,
              fontWeight: 500,
              color: "#0369a1",
              backgroundColor: "#e0f2fe",
              border: "1px solid #bae6fd",
              borderRadius: 5,
              cursor: "pointer",
            }}
          >
            {areAllWorksExpanded
              ? "⊟ Свернуть ресурсы"
              : "⊞ Развернуть ресурсы"}
          </button>
        )}

        {!isProjectLocked && (
          <>
            <button
              onClick={() => onDuplicateSection(sectionId)}
              style={{
                padding: "3px 8px",
                fontSize: 12,
                color: "#334155",
                backgroundColor: "#f1f5f9",
                border: "1px solid #cbd5e1",
                borderRadius: 5,
                cursor: "pointer",
              }}
            >
              ⧉ Копия раздела
            </button>

            <button
              onClick={() => onDeleteSection(sectionId, sectionName)}
              style={{
                padding: "3px 8px",
                fontSize: 12,
                color: "#dc2626",
                backgroundColor: "#fee2e2",
                border: "1px solid #fecaca",
                borderRadius: 5,
                cursor: "pointer",
              }}
            >
              Удалить раздел
            </button>
          </>
        )}
      </div>

      <div style={{ fontSize: 14, whiteSpace: "nowrap", flexShrink: 0 }}>
        <span style={{ marginRight: 14, color: "#475569" }}>
          Себестоимость: <strong>{formatMoney(sectionCost)}</strong>
        </span>
        <span style={{ marginRight: 14 }}>
          Заказчику: <strong>{formatMoney(sectionTotal)}</strong>
        </span>
        <span style={{ color: "#16a34a" }}>
          Прибыль: <strong>{formatMoney(sectionTotal - sectionCost)}</strong>
        </span>
      </div>
    </div>
  );
}
