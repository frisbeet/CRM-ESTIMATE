import { useMemo, useState } from "react";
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

function addMonthsToDateStr(dateStr: string, months: number): string {
  const base = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(base.getTime())) return "";
  const copy = new Date(base);
  copy.setMonth(copy.getMonth() + months);
  return copy.toISOString().slice(0, 10);
}

function diffMonthsBetween(startStr: string, endStr: string): number {
  const s = new Date(startStr);
  const e = new Date(endStr);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 12;
  const months =
    (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth());
  return Math.max(1, months);
}

export function StageTransitionModal({
  project,
  direction,
  initialTargetStage,
  onClose,
  onConfirm,
}: StageTransitionModalProps) {
  const currentMeta = getStageMeta(project.stage);
  const isClosingWarranty =
    project.stage === "warranty" && direction === "forward";

  const [targetStage, setTargetStage] =
    useState<ProjectStage>(initialTargetStage);
  const [comment, setComment] = useState(
    isClosingWarranty
      ? "Гарантийный срок истёк, претензий и замечаний от заказчика нет"
      : direction === "forward"
        ? currentMeta.quickOutcomes[0] || ""
        : "",
  );

  const initialStart =
    (project as any).warranty_start_date?.slice(0, 10) ||
    (project as any).warranty_start?.slice(0, 10) ||
    new Date().toISOString().slice(0, 10);

  const [warrantyStart, setWarrantyStart] = useState(initialStart);
  const [warrantyMode, setWarrantyMode] = useState<
    "1y" | "3y" | "5y" | "custom"
  >(
    project.warranty_months === 36
      ? "3y"
      : project.warranty_months === 60
        ? "5y"
        : "1y",
  );
  const [customEndDate, setCustomEndDate] = useState(() =>
    addMonthsToDateStr(initialStart, project.warranty_months || 12),
  );

  const [submitting, setSubmitting] = useState(false);

  const computedWarrantyMonths = useMemo(() => {
    if (warrantyMode === "1y") return 12;
    if (warrantyMode === "3y") return 36;
    if (warrantyMode === "5y") return 60;
    return diffMonthsBetween(warrantyStart, customEndDate);
  }, [warrantyMode, warrantyStart, customEndDate]);

  const computedWarrantyEnd = useMemo(() => {
    if (warrantyMode === "custom") return customEndDate;
    return addMonthsToDateStr(warrantyStart, computedWarrantyMonths);
  }, [warrantyMode, customEndDate, warrantyStart, computedWarrantyMonths]);

  const availableStages =
    direction === "forward"
      ? CRM_STAGES.filter((s) => s.order > currentMeta.order)
      : getPreviousStages(project.stage);

  const handleSubmit = async () => {
    if (direction === "backward" && !comment.trim()) {
      alert("При возврате на доработку обязательно укажите комментарий / ТЗ");
      return;
    }
    if ((isClosingWarranty || targetStage === "closed") && !comment.trim()) {
      alert("При завершении гарантии укажите итоговый комментарий");
      return;
    }
    setSubmitting(true);
    try {
      const finalComment =
        targetStage === "warranty" && warrantyMode === "custom"
          ? `${comment.trim()}${comment.trim() ? " | " : ""}Срок гарантии до ${customEndDate}`
          : comment.trim();

      await onConfirm({
        targetStage,
        comment: finalComment,
        warrantyStart: targetStage === "warranty" ? warrantyStart : undefined,
        warrantyMonths:
          targetStage === "warranty" ? computedWarrantyMonths : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const warrantyClosePresets = [
    "Гарантийный срок истёк, претензий и замечаний от заказчика нет",
    "Гарантийный выезд выполнен, замечания устранены, акт подписан",
    "Досрочное завершение гарантийных обязательств по соглашению сторон",
  ];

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
          maxWidth: 560,
          maxHeight: "90vh",
          overflowY: "auto",
          backgroundColor: "#fff",
          borderRadius: 10,
          padding: 20,
        }}
      >
        <h3 style={{ marginTop: 0, fontSize: 17 }}>
          {isClosingWarranty
            ? "🛡️ Завершение гарантии и закрытие объекта"
            : direction === "forward"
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

        {isClosingWarranty ? (
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: "#475569", marginBottom: 6 }}>
              Основание закрытия гарантии:
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              {warrantyClosePresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setComment(preset)}
                  style={{
                    textAlign: "left",
                    padding: "6px 10px",
                    fontSize: 12,
                    borderRadius: 5,
                    border: "1px solid #cbd5e1",
                    backgroundColor: comment === preset ? "#dcfce7" : "#f8fafc",
                    color: "#14532d",
                    cursor: "pointer",
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        ) : (
          direction === "forward" &&
          currentMeta.quickOutcomes.length > 0 && (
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
                      backgroundColor:
                        comment === preset ? "#dbeafe" : "#f8fafc",
                      color: "#1e3a8a",
                      cursor: "pointer",
                    }}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          )
        )}

        {targetStage === "warranty" && (
          <div
            style={{
              marginBottom: 12,
              padding: 12,
              backgroundColor: "#eef2ff",
              border: "1px solid #c7d2fe",
              borderRadius: 8,
            }}
          >
            <div
              style={{
                fontSize: 13,
                fontWeight: 700,
                color: "#312e81",
                marginBottom: 8,
              }}
            >
              🛡️ Параметры гарантийного обслуживания
            </div>

            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 12, color: "#3730a3", marginBottom: 5 }}>
                Выберите срок гарантии:
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {[
                  { id: "1y", label: "1 год (12 мес.)" },
                  { id: "3y", label: "3 года (36 мес.)" },
                  { id: "5y", label: "5 лет (60 мес.)" },
                  { id: "custom", label: "📅 Произвольная дата" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      const mode = opt.id as "1y" | "3y" | "5y" | "custom";
                      setWarrantyMode(mode);
                      if (mode === "1y")
                        setCustomEndDate(addMonthsToDateStr(warrantyStart, 12));
                      if (mode === "3y")
                        setCustomEndDate(addMonthsToDateStr(warrantyStart, 36));
                      if (mode === "5y")
                        setCustomEndDate(addMonthsToDateStr(warrantyStart, 60));
                    }}
                    style={{
                      padding: "6px 10px",
                      fontSize: 12,
                      fontWeight: warrantyMode === opt.id ? 700 : 500,
                      borderRadius: 6,
                      border: "1px solid #818cf8",
                      backgroundColor:
                        warrantyMode === opt.id ? "#4338ca" : "#fff",
                      color: warrantyMode === opt.id ? "#fff" : "#312e81",
                      cursor: "pointer",
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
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
                  Дата начала гарантии:
                </label>
                <input
                  type="date"
                  value={warrantyStart}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setWarrantyStart(nextStart);
                    if (warrantyMode === "1y")
                      setCustomEndDate(addMonthsToDateStr(nextStart, 12));
                    if (warrantyMode === "3y")
                      setCustomEndDate(addMonthsToDateStr(nextStart, 36));
                    if (warrantyMode === "5y")
                      setCustomEndDate(addMonthsToDateStr(nextStart, 60));
                  }}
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
                  Дата окончания гарантии:
                </label>
                <input
                  type="date"
                  value={computedWarrantyEnd}
                  disabled={warrantyMode !== "custom"}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  style={{
                    width: "100%",
                    padding: 6,
                    borderRadius: 5,
                    border: "1px solid #cbd5e1",
                    backgroundColor:
                      warrantyMode === "custom" ? "#fff" : "#e0e7ff",
                  }}
                />
              </div>
            </div>

            <div style={{ fontSize: 12, color: "#3730a3", marginTop: 8 }}>
              Итоговый срок:{" "}
              <strong>
                {computedWarrantyMonths} мес. (до {computedWarrantyEnd})
              </strong>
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
            {isClosingWarranty
              ? "Комментарий о завершении гарантии *:"
              : direction === "forward"
                ? "Комментарий / итог этапа для следующего участника:"
                : "Причина возврата / ТЗ на доработку *:"}
          </label>
          <textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={
              isClosingWarranty
                ? "Опишите результаты проверки объекта по окончании гарантии..."
                : direction === "forward"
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
              backgroundColor: isClosingWarranty
                ? "#0f172a"
                : direction === "forward"
                  ? "#16a34a"
                  : "#ea580c",
              border: "none",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            {submitting
              ? "Сохраняем..."
              : isClosingWarranty
                ? "🛡️ Завершить гарантию"
                : direction === "forward"
                  ? "✅ Перевести на этап"
                  : "↩ Вернуть на доработку"}
          </button>
        </div>
      </div>
    </div>
  );
}
