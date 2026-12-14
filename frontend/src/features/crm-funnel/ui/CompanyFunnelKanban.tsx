import { useMemo, useState } from "react"
import { estimateApi } from "../../../api/estimateApi"
import type { Project, ProjectStage } from "../../../types/estimate"
import { formatMoney } from "../../../utils/estimateCalculations"
import { ProjectFilesBlock } from "./ProjectFilesBlock"

import {
  CRM_STAGES,
  getNextStageMeta,
  getPreviousStages,
  getResponsibleNameForStage,
  getStageMeta,
  getWarrantyRemainingDays
} from "../model/crmStages"
import { ProjectCrmModal } from "./ProjectCrmModal"

interface CompanyFunnelKanbanProps {
  projects: Project[]
  onSelectProject: (projectId: string) => void
  onProjectsUpdated: () => void
  onSwitchToTable: () => void
}

export function CompanyFunnelKanban({
  projects,
  onSelectProject,
  onProjectsUpdated,
  onSwitchToTable
}: CompanyFunnelKanbanProps) {
  const [roleFilter, setRoleFilter] = useState<string>("ALL")
  const [searchQuery, setSearchQuery] = useState("")
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null)
  const [modalProject, setModalProject] = useState<Project | null | undefined>(undefined)

  // Универсальное окно перехода (вперёд с комментарием/результатом или назад на доработку)
  const [transitionModal, setTransitionModal] = useState<{
    project: Project
    direction: "forward" | "backward"
    targetStage: ProjectStage
    comment: string
    warrantyStart: string
    warrantyMonths: number
  } | null>(null)

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return projects.filter((p) => {
      if (roleFilter === "DESIGN" && !p.designer_name) return false
      if (roleFilter === "ARCH" && !p.architect_name) return false
      if (roleFilter === "EST" && !p.estimator_name) return false
      if (roleFilter === "BUILD" && !p.foreman_name) return false

      if (q) {
        const hay = `${p.name} ${p.client_name || ""} ${p.lead_source || ""} ${
          p.object_address || ""
        }`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [projects, roleFilter, searchQuery])

  const openForwardModal = (proj: Project, explicitTarget?: ProjectStage) => {
    const nextMeta = explicitTarget ? getStageMeta(explicitTarget) : getNextStageMeta(proj.stage)
    if (!nextMeta) return
    const currentMeta = getStageMeta(proj.stage)

    setTransitionModal({
      project: proj,
      direction: "forward",
      targetStage: nextMeta.id,
      comment: currentMeta.quickOutcomes[0] || "",
      warrantyStart: new Date().toISOString().slice(0, 10),
      warrantyMonths: proj.warranty_months || 12
    })
  }

  const openBackwardModal = (proj: Project, explicitTarget?: ProjectStage) => {
    const prevStages = getPreviousStages(proj.stage)
    if (prevStages.length === 0) return
    const defaultTarget = explicitTarget || prevStages[prevStages.length - 1].id

    setTransitionModal({
      project: proj,
      direction: "backward",
      targetStage: defaultTarget,
      comment: "",
      warrantyStart: new Date().toISOString().slice(0, 10),
      warrantyMonths: proj.warranty_months || 12
    })
  }

  const handleDropToStage = (targetStage: ProjectStage) => {
    if (!draggedProjectId) return
    const proj = projects.find((p) => p.id === draggedProjectId)
    setDraggedProjectId(null)
    if (!proj || (proj.stage || "lead") === targetStage) return

    const fromMeta = getStageMeta(proj.stage)
    const toMeta = getStageMeta(targetStage)

    if (toMeta.order < fromMeta.order) {
      openBackwardModal(proj, targetStage)
    } else {
      openForwardModal(proj, targetStage)
    }
  }

  const handleConfirmTransition = async () => {
    if (!transitionModal) return
    if (transitionModal.direction === "backward" && !transitionModal.comment.trim()) {
      alert("При возврате на доработку обязательно укажите комментарий / ТЗ")
      return
    }

    try {
      await estimateApi.transitionProjectStage(transitionModal.project.id, {
        to_stage: transitionModal.targetStage,
        reason: transitionModal.comment.trim(),
        warranty_start:
          transitionModal.targetStage === "warranty" ? transitionModal.warrantyStart : undefined,
        warranty_months:
          transitionModal.targetStage === "warranty" ? transitionModal.warrantyMonths : undefined
      })
      setTransitionModal(null)
      onProjectsUpdated()
    } catch (err: any) {
      alert(err?.message || "Не удалось выполнить переход")
    }
  }

  return (
    <div style={{ padding: 20 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 16
        }}
      >
        <div>
          <h1 style={{ margin: "0 0 4px 0", fontSize: 22 }}>
            🏗️ Воронка объектов строительной компании
          </h1>
          <div style={{ fontSize: 13, color: "#475569" }}>
            Используйте «Далее →» или перетаскивание • На каждом этапе фиксируется итог или возврат на доработку
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <button
            onClick={() => setModalProject(null)}
            style={{
              padding: "9px 16px",
              fontSize: 14,
              fontWeight: 700,
              color: "#fff",
              backgroundColor: "#16a34a",
              border: "none",
              borderRadius: 6,
              cursor: "pointer"
            }}
          >
            + Новая заявка (Лид)
          </button>

          <button
            onClick={onSwitchToTable}
            style={{
              padding: "9px 14px",
              fontSize: 14,
              fontWeight: 600,
              color: "#334155",
              backgroundColor: "#f1f5f9",
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              cursor: "pointer"
            }}
          >
            📋 Реестр списком
          </button>
        </div>
      </div>

      {/* Фильтры по ролям */}
      <div
        style={{
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          alignItems: "center",
          marginBottom: 16,
          padding: "10px 14px",
          backgroundColor: "#f8fafc",
          borderRadius: 8,
          border: "1px solid #e2e8f0"
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 600, color: "#334155" }}>Отдел / Роль:</span>
        {[
          { id: "ALL", label: "Все объекты" },
          { id: "DESIGN", label: "🎨 С дизайнером" },
          { id: "ARCH", label: "📐 С проектировщиком" },
          { id: "EST", label: "🧮 На осмечивании" },
          { id: "BUILD", label: "🚧 На стройке" }
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setRoleFilter(f.id)}
            style={{
              padding: "5px 11px",
              fontSize: 12,
              fontWeight: roleFilter === f.id ? 700 : 500,
              backgroundColor: roleFilter === f.id ? "#2563eb" : "#fff",
              color: roleFilter === f.id ? "#fff" : "#334155",
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              cursor: "pointer"
            }}
          >
            {f.label}
          </button>
        ))}

        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="🔍 Поиск по объекту, клиенту, источнику..."
          style={{
            flex: 1,
            minWidth: 220,
            padding: "6px 10px",
            fontSize: 13,
            border: "1px solid #cbd5e1",
            borderRadius: 6
          }}
        />
      </div>

      {/* Колонки воронки */}
      <div
        style={{
          display: "flex",
          gap: 12,
          overflowX: "auto",
          paddingBottom: 16,
          alignItems: "flex-start"
        }}
      >
        {CRM_STAGES.map((stageMeta) => {
          const colProjects = filteredProjects.filter(
            (p) => (p.stage || "lead") === stageMeta.id
          )

          return (
            <div
              key={stageMeta.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropToStage(stageMeta.id)}
              style={{
                width: 285,
                flexShrink: 0,
                backgroundColor: "#f1f5f9",
                borderRadius: 8,
                border: "1px solid #cbd5e1",
                display: "flex",
                flexDirection: "column",
                maxHeight: "76vh"
              }}
            >
              <div
                style={{
                  padding: "10px 12px",
                  backgroundColor: stageMeta.bg,
                  borderBottom: `2px solid ${stageMeta.color}`,
                  borderTopLeftRadius: 8,
                  borderTopRightRadius: 8
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontWeight: 700,
                    fontSize: 13,
                    color: stageMeta.color
                  }}
                >
                  <span>{stageMeta.title}</span>
                  <span
                    style={{
                      padding: "1px 7px",
                      borderRadius: 999,
                      backgroundColor: "#fff",
                      fontSize: 12
                    }}
                  >
                    {colProjects.length}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>
                  Отв.: {stageMeta.roleLabel}
                </div>
              </div>

              <div style={{ padding: 8, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
                                {colProjects.map((proj) => {
                  const agentCost =
                    (proj.manager_commission_amount || 0) + (proj.referral_commission_amount || 0)
                  const warrantyDays =
                    proj.stage === "warranty" ? getWarrantyRemainingDays(proj.warranty_end_date) : null
                  const hasNext = Boolean(getNextStageMeta(proj.stage))
                  const hasPrev = getPreviousStages(proj.stage).length > 0

                  return (
                    <div
                      key={proj.id}
                      draggable
                      onDragStart={() => setDraggedProjectId(proj.id)}
                      style={{
                        padding: 10,
                        backgroundColor: "#fff",
                        borderRadius: 6,
                        border: "1px solid #e2e8f0",
                        boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                        cursor: "grab"
                      }}
                    >
                      <div
                        onClick={() => onSelectProject(proj.id)}
                        style={{
                          fontWeight: 700,
                          fontSize: 13,
                          color: "#0f172a",
                          marginBottom: 4,
                          cursor: "pointer"
                        }}
                      >
                        {proj.name}
                      </div>

                      {proj.client_name && (
                        <div style={{ fontSize: 12, color: "#334155" }}>
                          👤 {proj.client_name} {proj.client_phone ? `(${proj.client_phone})` : ""}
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
                            color: warrantyDays <= 30 ? "#92400e" : "#3730a3"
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
                            borderRadius: 3
                          }}
                        >
                          💬 {proj.stage_note}
                        </div>
                      )}

                      {/* Панель действий карточки: Назад (доработка), Карточка, Смета, Далее → */}
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 4,
                          marginTop: 8,
                          paddingTop: 6,
                          borderTop: "1px solid #f1f5f9",
                          flexWrap: "wrap"
                        }}
                      >
                        <div style={{ display: "flex", gap: 4 }}>
                          {hasPrev && (
                            <button
                              onClick={() => openBackwardModal(proj)}
                              title="Вернуть на предыдущий этап на доработку"
                              style={{
                                padding: "3px 6px",
                                fontSize: 11,
                                color: "#c2410c",
                                backgroundColor: "#ffedd5",
                                border: "1px solid #fed7aa",
                                borderRadius: 4,
                                cursor: "pointer"
                              }}
                            >
                              ↩
                            </button>
                          )}

                          <button
                            onClick={() => setModalProject(proj)}
                            title="Открыть карточку объекта, команду и комиссии"
                            style={{
                              padding: "3px 7px",
                              fontSize: 11,
                              backgroundColor: "#f8fafc",
                              border: "1px solid #cbd5e1",
                              borderRadius: 4,
                              cursor: "pointer"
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
                              cursor: "pointer"
                            }}
                          >
                            Смета
                          </button>
                        </div>

                        {hasNext && (
                          <button
                            onClick={() => openForwardModal(proj)}
                            style={{
                              padding: "3px 8px",
                              fontSize: 11,
                              fontWeight: 700,
                              color: "#fff",
                              backgroundColor: "#16a34a",
                              border: "none",
                              borderRadius: 4,
                              cursor: "pointer"
                            }}
                          >
                            Далее →
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* Модалка карточки объекта */}
      <ProjectCrmModal
        isOpen={modalProject !== undefined}
        project={modalProject ?? null}
        onClose={() => setModalProject(undefined)}
        onSaved={() => onProjectsUpdated()}
        onOpenEstimate={onSelectProject}
      />

      {/* Модальное окно перехода на следующий этап или возврата на доработку */}
      {transitionModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.55)",
            zIndex: 1400,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16
          }}
        >
          <div style={{ width: "100%", maxWidth: 500, backgroundColor: "#fff", borderRadius: 10, padding: 20 }}>
            <h3 style={{ marginTop: 0, fontSize: 17 }}>
              {transitionModal.direction === "forward"
                ? `➡️ Переход: «${getStageMeta(transitionModal.targetStage).title}»`
                : `↩ Возврат на доработку`}
            </h3>

            {/* Выбор целевого этапа */}
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: "block", fontSize: 12, color: "#475569", marginBottom: 4 }}>
                {transitionModal.direction === "forward" ? "Следующий этап:" : "Вернуть на этап:"}
              </label>
              <select
                value={transitionModal.targetStage}
                onChange={(e) =>
                  setTransitionModal({
                    ...transitionModal,
                    targetStage: e.target.value as ProjectStage
                  })
                }
                style={{ width: "100%", padding: "7px 9px", borderRadius: 6, border: "1px solid #cbd5e1" }}
              >
                {(transitionModal.direction === "forward"
                  ? CRM_STAGES.filter((s) => s.order > getStageMeta(transitionModal.project.stage).order)
                  : getPreviousStages(transitionModal.project.stage)
                ).map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.title} (отв.: {st.roleLabel})
                  </option>
                ))}
              </select>
            </div>

            {/* Быстрые шаблоны результата текущего этапа */}
            {transitionModal.direction === "forward" &&
              getStageMeta(transitionModal.project.stage).quickOutcomes.length > 0 &&
                            (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 12, color: "#475569", marginBottom: 6 }}>
                    Быстрый итог текущего этапа:
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {getStageMeta(transitionModal.project.stage).quickOutcomes.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setTransitionModal({ ...transitionModal, comment: preset })}
                        style={{
                          padding: "4px 9px",
                          fontSize: 12,
                          borderRadius: 5,
                          border: "1px solid #cbd5e1",
                          backgroundColor:
                            transitionModal.comment === preset ? "#dbeafe" : "#f8fafc",
                          color: "#1e3a8a",
                          cursor: "pointer"
                        }}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              )}

            {/* Параметры гарантии, если переходим в этап "warranty" */}
            {transitionModal.targetStage === "warranty" && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 10,
                  marginBottom: 12,
                  padding: 10,
                  backgroundColor: "#eef2ff",
                  borderRadius: 6
                }}
              >
                <div>
                  <label style={{ display: "block", fontSize: 12, color: "#3730a3", marginBottom: 4 }}>
                    Дата сдачи (старт гарантии)
                  </label>
                  <input
                    type="date"
                    value={transitionModal.warrantyStart}
                    onChange={(e) =>
                      setTransitionModal({ ...transitionModal, warrantyStart: e.target.value })
                    }
                    style={{ width: "100%", padding: 6, borderRadius: 5, border: "1px solid #cbd5e1" }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 12, color: "#3730a3", marginBottom: 4 }}>
                    Срок гарантии (мес.)
                  </label>
                  <select
                    value={transitionModal.warrantyMonths}
                    onChange={(e) =>
                      setTransitionModal({
                        ...transitionModal,
                        warrantyMonths: Number(e.target.value)
                      })
                    }
                    style={{ width: "100%", padding: 6, borderRadius: 5, border: "1px solid #cbd5e1" }}
                  >
                    <option value={12}>12 мес. (1 год)</option>
                    <option value={24}>24 мес. (2 года)</option>
                    <option value={36}>36 мес. (3 года)</option>
                    <option value={60}>60 мес. (5 лет)</option>
                  </select>
                </div>
              </div>
            )}

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: "block", fontSize: 12, color: "#475569", marginBottom: 4 }}>
                {transitionModal.direction === "forward"
                  ? "Комментарий / итог этапа для следующего участника:"
                  : "Причина возврата / ТЗ на доработку *:"}
              </label>
              <textarea
                rows={3}
                value={transitionModal.comment}
                onChange={(e) =>
                  setTransitionModal({ ...transitionModal, comment: e.target.value })
                }
                placeholder={
                  transitionModal.direction === "forward"
                    ? "Например: Замер выполнен, высотные отметки и фото приложены"
                    : "Например: Удешевить смету на 15%, заменить керамогранит и светильники"
                }
                style={{ width: "100%", padding: 8, borderRadius: 6, border: "1px solid #cbd5e1" }}
              />
            </div>
                        <div style={{ marginBottom: 14 }}>
              <ProjectFilesBlock
                projectId={transitionModal.project.id}
                currentStage={transitionModal.project.stage || "lead"}
                compact
              />
            </div>


            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                onClick={() => setTransitionModal(null)}
                style={{
                  padding: "7px 14px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#f8fafc",
                  cursor: "pointer"
                }}
              >
                Отмена
              </button>
              <button
                onClick={handleConfirmTransition}
                style={{
                  padding: "7px 16px",
                  fontWeight: 600,
                  color: "#fff",
                  backgroundColor: transitionModal.direction === "forward" ? "#16a34a" : "#ea580c",
                  border: "none",
                  borderRadius: 6,
                  cursor: "pointer"
                }}
              >
                {transitionModal.direction === "forward"
                  ? "✅ Перевести на этап"
                  : "↩ Вернуть на доработку"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

