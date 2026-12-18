import { useState } from "react";
import { crmApi } from "../../../features/crm-funnel/api/crmApi";
import {
  getNextStageMeta,
  getPreviousStages,
  getResponsibleNameForStage,
  getStageMeta,
} from "../../../features/crm-funnel/model/crmStages";
import { ProjectCrmModal } from "../../../features/crm-funnel/ui/ProjectCrmModal";
import { StageTransitionModal } from "../../../features/crm-funnel/ui/StageTransitionModal";
import type { Project, ProjectStage } from "../../../types/estimate";

interface EstimateCrmRibbonProps {
  project: Project;
  onProjectReload: () => void;
  onOpenTasks: () => void;
  onOpenSupply: () => void;
}

export function EstimateCrmRibbon({
  project,
  onProjectReload,
  onOpenTasks,
  onOpenSupply,
}: EstimateCrmRibbonProps) {
  const [isCardOpen, setIsCardOpen] = useState(false);
  const [transitionState, setTransitionState] = useState<{
    direction: "forward" | "backward";
    targetStage: ProjectStage;
  } | null>(null);

  const currentStage = getStageMeta(project.stage);
  const nextStage = getNextStageMeta(project.stage);
  const prevStages = getPreviousStages(project.stage);
  const responsible = getResponsibleNameForStage(project);

  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          padding: "8px 14px",
          marginBottom: 12,
          backgroundColor: currentStage.bg,
          border: `1px solid ${currentStage.color}`,
          borderRadius: 8,
          fontSize: 13,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <span
            style={{
              padding: "3px 10px",
              borderRadius: 999,
              backgroundColor: currentStage.color,
              color: "#fff",
              fontWeight: 700,
              fontSize: 12,
            }}
          >
            {currentStage.title}
          </span>
          <span style={{ color: "#1e293b" }}>
            Отв. на этапе: <strong>{responsible}</strong>
          </span>
          {project.client_name && (
            <span style={{ color: "#475569" }}>
              • Клиент: {project.client_name}
            </span>
          )}
        </div>

        <div
          style={{
            display: "flex",
            gap: 6,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <button
            type="button"
            onClick={() => setIsCardOpen(true)}
            style={{
              padding: "5px 10px",
              fontSize: 12,
              fontWeight: 600,
              backgroundColor: "#fff",
              color: "#0f172a",
              border: "1px solid #cbd5e1",
              borderRadius: 5,
              cursor: "pointer",
            }}
          >
            📋 Карточка / Команда
          </button>

          <button
            type="button"
            onClick={onOpenTasks}
            style={{
              padding: "5px 10px",
              fontSize: 12,
              fontWeight: 600,
              backgroundColor: "#fff",
              color: "#6d28d9",
              border: "1px solid #c4b5fd",
              borderRadius: 5,
              cursor: "pointer",
            }}
          >
            💬 Задачи и надзор
          </button>

          <button
            type="button"
            onClick={onOpenSupply}
            style={{
              padding: "5px 10px",
              fontSize: 12,
              fontWeight: 600,
              backgroundColor: "#fff",
              color: "#0369a1",
              border: "1px solid #bae6fd",
              borderRadius: 5,
              cursor: "pointer",
            }}
          >
            🚚 Снабжение
          </button>

          {prevStages.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setTransitionState({
                  direction: "backward",
                  targetStage: prevStages[prevStages.length - 1].id,
                })
              }
              style={{
                padding: "5px 10px",
                fontSize: 12,
                fontWeight: 600,
                backgroundColor: "#fff7ed",
                color: "#c2410c",
                border: "1px solid #fdba74",
                borderRadius: 5,
                cursor: "pointer",
              }}
            >
              ↩ На доработку
            </button>
          )}

          {nextStage && (
            <button
              type="button"
              onClick={() =>
                setTransitionState({
                  direction: "forward",
                  targetStage: nextStage.id,
                })
              }
              style={{
                padding: "5px 11px",
                fontSize: 12,
                fontWeight: 700,
                backgroundColor: "#16a34a",
                color: "#fff",
                border: "none",
                borderRadius: 5,
                cursor: "pointer",
              }}
            >
              ➡️ {nextStage.title}
            </button>
          )}
        </div>
      </div>

      <ProjectCrmModal
        isOpen={isCardOpen}
        project={project}
        onClose={() => setIsCardOpen(false)}
        onSaved={onProjectReload}
      />

      {transitionState && (
        <StageTransitionModal
          project={project}
          direction={transitionState.direction}
          initialTargetStage={transitionState.targetStage}
          onClose={() => setTransitionState(null)}
          onConfirm={async ({
            targetStage,
            comment,
            warrantyStart,
            warrantyMonths,
          }) => {
            try {
              await crmApi.transitionProjectStage(project.id, {
                to_stage: targetStage,
                reason: comment,
                warranty_start: warrantyStart,
                warranty_months: warrantyMonths,
              });
              setTransitionState(null);
              onProjectReload();
            } catch (err: any) {
              alert(err?.message || "Не удалось изменить этап");
            }
          }}
        />
      )}
    </>
  );
}
