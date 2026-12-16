import { useState } from "react";
import type { Project, ProjectStage } from "../../../types/estimate";
import {
  CRM_STAGES,
  getPreviousStages,
  getStageMeta,
} from "../model/crmStages";
import { ProjectFilesBlock } from "./ProjectFilesBlock";

interface StageTransitionModalProps {
  project: Project;
  direction: "forward" | "backward";
  initialTargetStage: ProjectStage;
  onClose: () => void;
  onConfirm: (params: {
    targetStage: ProjectStage;
    comment: string;
    warrantyStart?: string;
    warrantyMonths?: number;
  }) => Promise<void>;
}

export function StageTransitionModal({
  project,
  direction,
  initialTargetStage,
  onClose,
  onConfirm,
}: StageTransitionModalProps) {
  const currentMeta = getStageMeta(project.stage);
  const [targetStage, setTargetStage] =
    useState<ProjectStage>(initialTargetStage);
  const [comment, setComment] = useState(
    direction === "forward" ? currentMeta.quickOutcomes[0] || "" : "",
  );
  const [warrantyStart, setWarrantyStart] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [warrantyMonths, setWarrantyMonths] = useState(
    project.warranty_months || 12,
  );
  const [submitting, setSubmitting] = useState(false);

  const availableStages =
    direction === "forward"
      ? CRM_STAGES.filter((s) => s.order > currentMeta.order)
      : getPreviousStages(project.stage);

  const handleSubmit = async () => {
    if (direction === "backward" && !comment.trim()) {
      alert("При возврате на доработку обязательно укажите комментарий / ТЗ");
      return;
    }
    setSubmitting(true);
    try {
      await onConfirm({
        targetStage,
        comment: comment.trim(),
        warrantyStart: targetStage === "warranty" ? warrantyStart : undefined,
        warrantyMonths: targetStage === "warranty" ? warrantyMonths : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.55)",
        zIndex: 1400,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 540,
          maxHeight: "90vh",
          overflowY: "auto",
          backgroundColor: "#fff",
          borderRadius: 10,
          padding: 20,
        }}
      >
        <h3 style={{ marginTop: 0, fontSize: 17 }}>
          {direction === "forward"
            ? `➡️ Переход: «${getStageMeta(targetStage).title}»`
            : `↩ Возврат на доработку`}
        </h3>

        <div style={{ marginBottom: 12 }}>
          <label
            style={{
              display: "block",
              fontSize: 12,
              color: "#475569",
              marginBottom: 4,
            }}
          >
            {direction === "forward" ? "Следующий этап:" : "Вернуть на этап:"}
          </label>
          <select
            value={targetStage}
            onChange={(e) => setTargetStage(e.target.value as ProjectStage)}
            style={{
              width: "100%",
              padding: "7px 9px",
              borderRadius: 6,
              border: "1px solid #cbd5e1",
            }}
          >
            {availableStages.map((st) => (
              <option key={st.id} value={st.id}>
                {st.title} (отв.: {st.roleLabel})
              </option>
            ))}
          </select>
        </div>

        {direction === "forward" && currentMeta.quickOutcomes.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: "#475569", marginBottom: 6 }}>
              Быстрый итог текущего этапа:
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {currentMeta.quickOutcomes.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setComment(preset)}
                  style={{
                    padding: "4px 9px",
                    fontSize: 12,
                    borderRadius: 5,
                    border: "1px solid #cbd5e1",
                    backgroundColor: comment === preset ? "#dbeafe" : "#f8fafc",
                    color: "#1e3a8a",
                    cursor: "pointer",
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        )}

        {targetStage === "warranty" && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 10,
              marginBottom: 12,
              padding: 10,
              backgroundColor: "#eef2ff",
              borderRadius: 6,
            }}
          >
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  color: "#3730a3",
                  marginBottom: 4,
                }}
              >
                Дата сдачи (старт гарантии)
              </label>
              <input
                type="date"
                value={warrantyStart}
                onChange={(e) => setWarrantyStart(e.target.value)}
                style={{
                  width: "100%",
                  padding: 6,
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
                  color: "#3730a3",
                  marginBottom: 4,
                }}
              >
                Срок гарантии (мес.)
              </label>
              <select
                value={warrantyMonths}
                onChange={(e) => setWarrantyMonths(Number(e.target.value))}
                style={{
                  width: "100%",
                  padding: 6,
                  borderRadius: 5,
                  border: "1px solid #cbd5e1",
                }}
              >
                <option value={12}>12 мес. (1 год)</option>
                <option value={24}>24 мес. (2 года)</option>
                <option value={36}>36 мес. (3 года)</option>
                <option value={60}>60 мес. (5 лет)</option>
              </select>
            </div>
          </div>
        )}

        <div style={{ marginBottom: 12 }}>
          <label
            style={{
              display: "block",
              fontSize: 12,
              color: "#475569",
              marginBottom: 4,
            }}
          >
            {direction === "forward"
              ? "Комментарий / итог этапа для следующего участника:"
              : "Причина возврата / ТЗ на доработку *:"}
          </label>
          <textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={
              direction === "forward"
                ? "Например: Замер выполнен, высотные отметки и фото приложены"
                : "Например: Удешевить смету на 15%, заменить керамогранит и светильники"
            }
            style={{
              width: "100%",
              padding: 8,
              borderRadius: 6,
              border: "1px solid #cbd5e1",
            }}
          />
        </div>

        <div style={{ marginBottom: 14 }}>
          <ProjectFilesBlock
            projectId={project.id}
            currentStage={project.stage || "lead"}
            compact
          />
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button
            onClick={onClose}
            style={{
              padding: "7px 14px",
              borderRadius: 6,
              border: "1px solid #cbd5e1",
              backgroundColor: "#f8fafc",
              cursor: "pointer",
            }}
          >
            Отмена
          </button>
          <button
            disabled={submitting}
            onClick={handleSubmit}
            style={{
              padding: "7px 16px",
              fontWeight: 600,
              color: "#fff",
              backgroundColor: direction === "forward" ? "#16a34a" : "#ea580c",
              border: "none",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            {submitting
              ? "Сохраняем..."
              : direction === "forward"
                ? "✅ Перевести на этап"
                : "↩ Вернуть на доработку"}
          </button>
        </div>
      </div>
    </div>
  );
}
