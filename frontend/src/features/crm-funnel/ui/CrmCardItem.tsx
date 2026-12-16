import type { Project } from "../../../types/estimate";
import { formatMoney } from "../../../utils/estimateCalculations";
import {
  getNextStageMeta,
  getPreviousStages,
  getResponsibleNameForStage,
  getWarrantyRemainingDays,
} from "../model/crmStages";

interface CrmCardItemProps {
  project: Project;
  onDragStart: (projectId: string) => void;
  onSelectProject: (projectId: string) => void;
  onOpenCard: (project: Project) => void;
  onOpenForward: (project: Project) => void;
  onOpenBackward: (project: Project) => void;
}

export function CrmCardItem({
  project: proj,
  onDragStart,
  onSelectProject,
  onOpenCard,
  onOpenForward,
  onOpenBackward,
}: CrmCardItemProps) {
  const agentCost =
    (proj.manager_commission_amount || 0) +
    (proj.referral_commission_amount || 0);
  const warrantyDays =
    proj.stage === "warranty"
      ? getWarrantyRemainingDays(proj.warranty_end_date)
      : null;
  const hasNext = Boolean(getNextStageMeta(proj.stage));
  const hasPrev = getPreviousStages(proj.stage).length > 0;

  return (
    <div
      draggable
      onDragStart={() => onDragStart(proj.id)}
      style={{
        padding: 10,
        backgroundColor: "#fff",
        borderRadius: 6,
        border: "1px solid #e2e8f0",
        boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
        cursor: "grab",
      }}
    >
      <div
        onClick={() => onSelectProject(proj.id)}
        style={{
          fontWeight: 700,
          fontSize: 13,
          color: "#0f172a",
          marginBottom: 4,
          cursor: "pointer",
        }}
      >
        {proj.name}
      </div>

      {proj.client_name && (
        <div style={{ fontSize: 12, color: "#334155" }}>
          👤 {proj.client_name}{" "}
          {proj.client_phone ? `(${proj.client_phone})` : ""}
        </div>
      )}

      {proj.lead_source && (
        <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
          📣 {proj.lead_source}
        </div>
      )}

      <div style={{ fontSize: 11, color: "#475569", marginTop: 4 }}>
        👷 {getResponsibleNameForStage(proj)}
      </div>

      {agentCost > 0 && (
        <div style={{ fontSize: 11, color: "#b45309", marginTop: 3 }}>
          💰 Комиссии/привод: {formatMoney(agentCost)}
        </div>
      )}

      {warrantyDays !== null && (
        <div
          style={{
            marginTop: 5,
            padding: "3px 6px",
            fontSize: 11,
            fontWeight: 700,
            borderRadius: 4,
            backgroundColor: warrantyDays <= 30 ? "#fef3c7" : "#e0e7ff",
            color: warrantyDays <= 30 ? "#92400e" : "#3730a3",
          }}
        >
          🛡️ Гарантия: осталось {Math.max(0, warrantyDays)} дн. (до{" "}
          {proj.warranty_end_date})
        </div>
      )}

      {proj.stage_note && (
        <div
          style={{
            marginTop: 5,
            padding: "4px 6px",
            fontSize: 11,
            backgroundColor: "#f8fafc",
            color: "#334155",
            borderLeft: "2px solid #2563eb",
            borderRadius: 3,
          }}
        >
          💬 {proj.stage_note}
        </div>
      )}

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 4,
          marginTop: 8,
          paddingTop: 6,
          borderTop: "1px solid #f1f5f9",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", gap: 4 }}>
          {hasPrev && (
            <button
              onClick={() => onOpenBackward(proj)}
              title="Вернуть на предыдущий этап на доработку"
              style={{
                padding: "3px 6px",
                fontSize: 11,
                color: "#c2410c",
                backgroundColor: "#ffedd5",
                border: "1px solid #fed7aa",
                borderRadius: 4,
                cursor: "pointer",
              }}
            >
              ↩
            </button>
          )}

          <button
            onClick={() => onOpenCard(proj)}
            title="Открыть карточку объекта, команду и комиссии"
            style={{
              padding: "3px 7px",
              fontSize: 11,
              backgroundColor: "#f8fafc",
              border: "1px solid #cbd5e1",
              borderRadius: 4,
              cursor: "pointer",
            }}
          >
            ⚙️
          </button>

          <button
            onClick={() => onSelectProject(proj.id)}
            style={{
              padding: "3px 7px",
              fontSize: 11,
              fontWeight: 600,
              color: "#1e40af",
              backgroundColor: "#eff6ff",
              border: "1px solid #bfdbfe",
              borderRadius: 4,
              cursor: "pointer",
            }}
          >
            Смета
          </button>
        </div>

        {hasNext && (
          <button
            onClick={() => onOpenForward(proj)}
            style={{
              padding: "3px 8px",
              fontSize: 11,
              fontWeight: 700,
              color: "#fff",
              backgroundColor: "#16a34a",
              border: "none",
              borderRadius: 4,
              cursor: "pointer",
            }}
          >
            Далее →
          </button>
        )}
      </div>
    </div>
  );
}
