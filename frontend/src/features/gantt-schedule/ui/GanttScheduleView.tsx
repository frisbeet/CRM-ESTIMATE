import { Fragment, useMemo, useState } from "react"
import { estimateApi } from "../../../api/estimateApi"
import type { Contractor, Item, Project } from "../../../types/estimate"
import {
  addDaysUTC,
  analyzeWorkResources,
  buildTimelineBounds,
  diffDaysUTC,
  formatISODate,
  parseISODate
} from "../model/ganttUtils"
import { GanttToolbar } from "./GanttToolbar"

interface GanttScheduleViewProps {
  project: Project
  contractors: Contractor[]
  onBackToEstimate: () => void
  onBackToProjects: () => void
  onProjectChange: React.Dispatch<React.SetStateAction<Project | null>>
}

interface ScheduleDraft {
  start_date: string | null
  end_date: string | null
  duration_days: number
  workers_count: number
}

const ROW_HEIGHT = 40

export function GanttScheduleView({
  project,
  contractors,
  onBackToEstimate,
  onBackToProjects,
  onProjectChange
}: GanttScheduleViewProps) {
  const [selectedContractorId, setSelectedContractorId] = useState<string>("ALL")
  const [dayWidth, setDayWidth] = useState<number>(28)
  const [isCalculating, setIsCalculating] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [expandedWorkIds, setExpandedWorkIds] = useState<Record<string, boolean>>({})
  const [draftMap, setDraftMap] = useState<Record<string, ScheduleDraft>>({})

  const isProjectLocked = project.status === "in_progress"
  const pendingCount = Object.keys(draftMap).length

  const contractorMap = useMemo(() => {
    const map = new Map<string, Contractor>()
    ;(contractors || []).forEach((c) => map.set(c.id, c))
    return map
  }, [contractors])

  // Создаём виртуальную версию проекта с наложенными черновиками для мгновенной перерисовки Ганта
  const effectiveProject = useMemo<Project>(() => {
    if (pendingCount === 0) return project
    return {
      ...project,
      sections: (project.sections || []).map((sec) => ({
        ...sec,
        items: (sec.items || []).map((it) => {
          const draft = draftMap[it.id]
          return draft ? { ...it, ...draft } : it
        })
      }))
    }
  }, [project, draftMap, pendingCount])

  const { timelineStart, days } = useMemo(
    () => buildTimelineBounds(effectiveProject),
    [effectiveProject]
  )
  const todayStr = useMemo(() => formatISODate(new Date()), [])

  const handleScheduleFieldChange = (
    work: Item,
    patch: { start_date?: string | null; duration_days?: number; workers_count?: number }
  ) => {
    const current = draftMap[work.id] || {
      start_date: work.start_date || null,
      end_date: work.end_date || null,
      duration_days: work.duration_days || 1,
      workers_count: work.workers_count || 1
    }

    const nextStart = patch.start_date !== undefined ? patch.start_date : current.start_date
    const nextDuration =
      patch.duration_days !== undefined ? Math.max(1, patch.duration_days) : current.duration_days
    const nextWorkers =
      patch.workers_count !== undefined ? Math.max(1, patch.workers_count) : current.workers_count

    let nextEnd: string | null = current.end_date
    if (nextStart) {
      const parsedStart = parseISODate(nextStart)
      if (parsedStart) {
        nextEnd = formatISODate(addDaysUTC(parsedStart, nextDuration - 1))
      }
    } else {
      nextEnd = null
    }

    setDraftMap((prev) => ({
      ...prev,
      [work.id]: {
        start_date: nextStart,
        end_date: nextEnd,
        duration_days: nextDuration,
        workers_count: nextWorkers
      }
    }))
  }

  const handleApplyChanges = async () => {
    const entries = Object.entries(draftMap)
    if (entries.length === 0) return

    setIsSaving(true)
    try {
      const allItemsById = new Map<string, Item>()
      ;(project.sections || []).forEach((s) =>
        (s.items || []).forEach((it) => allItemsById.set(it.id, it))
      )

      await Promise.all(
        entries.map(([itemId, draft]) => {
          const orig = allItemsById.get(itemId)
          return estimateApi.updateItemSchedule(itemId, {
            start_date: draft.start_date,
            end_date: draft.end_date,
            duration_days: draft.duration_days,
            workers_count: draft.workers_count,
            schedule_order: orig?.schedule_order ?? null,
            is_milestone: Boolean(orig?.is_milestone)
          })
        })
      )

      onProjectChange(effectiveProject)
      setDraftMap({})
    } catch (err: any) {
      alert(err?.message || "Ошибка при сохранении изменений графика")
    } finally {
      setIsSaving(false)
    }
  }

  const handleDiscardChanges = () => {
    setDraftMap({})
  }

  const handleAutoCalculate = async (startDate: string) => {
    if (
      pendingCount > 0 &&
      !window.confirm("Несохранённые изменения будут перезаписаны авторасчётом. Продолжить?")
    ) {
      return
    }

    setIsCalculating(true)
    try {
      const updatedProject = await estimateApi.autoCalculateSchedule(project.id, startDate)
      setDraftMap({})
      onProjectChange(updatedProject)
    } catch (err: any) {
      alert(err?.message || "Не удалось выполнить авторасчёт графика")
    } finally {
      setIsCalculating(false)
    }
  }

  const handleSafeBack = (callback: () => void) => {
    if (
      pendingCount > 0 &&
      !window.confirm("Есть несохранённые изменения в графике работ. Выйти без сохранения?")
    ) {
      return
    }
    callback()
  }

  const toggleExpandWork = (workId: string) => {
    setExpandedWorkIds((prev) => ({ ...prev, [workId]: !prev[workId] }))
  }

  return (
    <div style={{ padding: 20 }}>
      <GanttToolbar
        projectName={effectiveProject.name}
        contractors={contractors}
        selectedContractorId={selectedContractorId}
        dayWidth={dayWidth}
        isCalculating={isCalculating}
        isSaving={isSaving}
        pendingCount={pendingCount}
        isProjectLocked={isProjectLocked}
        onContractorChange={setSelectedContractorId}
        onDayWidthChange={setDayWidth}
        onAutoCalculate={handleAutoCalculate}
        onApplyChanges={handleApplyChanges}
        onDiscardChanges={handleDiscardChanges}
        onBackToProjects={() => handleSafeBack(onBackToProjects)}
        onBackToEstimate={() => handleSafeBack(onBackToEstimate)}
      />

      {/* Единый контейнер с синхронизированной левой таблицей и правой шкалой Ганта */}
      <div
        style={{
          display: "flex",
          border: "1px solid #cbd5e1",
          borderRadius: 8,
          backgroundColor: "#fff",
          overflow: "hidden"
        }}
      >
        {/* ЛЕВАЯ ЧАСТЬ: Таблица работ и параметров */}
        <div
          style={{
            width: 650,
            flexShrink: 0,
            borderRight: "2px solid #cbd5e1",
            backgroundColor: "#fff"
          }}
        >
          <div
            style={{
              height: 48,
              display: "flex",
              alignItems: "center",
              padding: "0 10px",
              backgroundColor: "#f8fafc",
              borderBottom: "1px solid #cbd5e1",
              fontSize: 12,
              fontWeight: 700,
              color: "#475569"
            }}
          >
            <div style={{ width: 38 }}>№</div>
            <div style={{ flex: 1 }}>Работа / Ресурсы</div>
            <div style={{ width: 68, textAlign: "center" }} title="Трудочасы из ресурса «Люди»">
              Чел.-ч
            </div>
            <div style={{ width: 54, textAlign: "center" }} title="Кол-во человек в бригаде">
              Бриг.
            </div>
            <div style={{ width: 122 }}>Начало</div>
            <div style={{ width: 56, textAlign: "center" }}>Дней</div>
          </div>

          {(effectiveProject.sections || []).map((section, secIdx) => {
            const allItems = section.items || []
            const works = allItems.filter((i) => !i.parent_id)

            const analyzedWorks = works
              .map((w, idx) => analyzeWorkResources(w, allItems, String(idx + 1)))
              .filter((meta) => {
                if (selectedContractorId === "ALL") return true
                if ((meta.work.contractor_id || "") === selectedContractorId) return true
                return meta.children.some((c) => (c.contractor_id || "") === selectedContractorId)
              })

            if (analyzedWorks.length === 0) return null

            return (
              <Fragment key={section.id}>
                <div
                  style={{
                    height: ROW_HEIGHT,
                    display: "flex",
                    alignItems: "center",
                    padding: "0 10px",
                    backgroundColor: "#f1f5f9",
                    borderBottom: "1px solid #e2e8f0",
                    fontWeight: 700,
                    fontSize: 13,
                    color: "#0f172a"
                  }}
                >
                  Раздел {secIdx + 1}. {section.name}
                </div>

                {analyzedWorks.map((meta) => {
                  const {
                    work,
                    estimateNumber,
                    children,
                    laborHours,
                    hasMaterials,
                    hasMechanisms,
                    hasOverheads
                  } = meta
                  const isExpanded = !!expandedWorkIds[work.id]
                  const isDirty = Boolean(draftMap[work.id])
                  const contractorName = work.contractor_id
                    ? contractorMap.get(work.contractor_id)?.name
                    : undefined

                  return (
                    <Fragment key={work.id}>
                      <div
                        style={{
                          height: ROW_HEIGHT,
                          display: "flex",
                          alignItems: "center",
                          padding: "0 10px",
                          borderBottom: "1px solid #f1f5f9",
                                                    backgroundColor: isDirty ? "#fefce8" : "transparent",
                          fontSize: 13
                        }}
                      >
                        <div style={{ width: 38, color: "#64748b", fontWeight: 600 }}>
                          {estimateNumber}
                        </div>

                        <div
                          style={{
                            flex: 1,
                            minWidth: 0,
                            display: "flex",
                            alignItems: "center",
                            gap: 5,
                            paddingRight: 6
                          }}
                        >
                          {children.length > 0 && (
                            <button
                              onClick={() => toggleExpandWork(work.id)}
                              style={{
                                width: 18,
                                height: 18,
                                padding: 0,
                                border: "1px solid #cbd5e1",
                                borderRadius: 4,
                                backgroundColor: "#f8fafc",
                                fontSize: 12,
                                cursor: "pointer",
                                flexShrink: 0
                              }}
                            >
                              {isExpanded ? "−" : "+"}
                            </button>
                          )}

                          <span
                            title={`${work.description}${contractorName ? ` (${contractorName})` : ""}`}
                            style={{
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                              fontWeight: 500
                            }}
                          >
                            {work.description}
                          </span>

                          {hasMaterials && <span title="Есть материалы к поставке">📦</span>}
                          {hasMechanisms && <span title="Задействованы механизмы">🚜</span>}
                          {hasOverheads && <span title="Есть накладные расходы">💼</span>}
                        </div>

                        <div style={{ width: 68, textAlign: "center", fontSize: 12, color: "#475569" }}>
                          {laborHours > 0 ? `${laborHours}` : "—"}
                        </div>

                        <div style={{ width: 54, textAlign: "center" }}>
                          <input
                            type="number"
                            min={1}
                            disabled={isProjectLocked}
                            value={work.workers_count || 1}
                            onChange={(e) =>
                              handleScheduleFieldChange(work, {
                                workers_count: Number(e.target.value) || 1
                              })
                            }
                            style={{
                              width: 44,
                              padding: "2px 4px",
                              fontSize: 12,
                              textAlign: "center",
                              border: "1px solid #cbd5e1",
                              borderRadius: 4
                            }}
                          />
                        </div>

                        <div style={{ width: 122 }}>
                          <input
                            type="date"
                            disabled={isProjectLocked}
                            value={work.start_date || ""}
                            onChange={(e) =>
                              handleScheduleFieldChange(work, {
                                start_date: e.target.value || null
                              })
                            }
                            style={{
                              width: 116,
                              padding: "2px 4px",
                              fontSize: 12,
                              border: "1px solid #cbd5e1",
                              borderRadius: 4
                            }}
                          />
                        </div>

                        <div style={{ width: 56, textAlign: "center" }}>
                          <input
                            type="number"
                            min={1}
                            disabled={isProjectLocked}
                            value={work.duration_days || 1}
                            onChange={(e) =>
                              handleScheduleFieldChange(work, {
                                duration_days: Number(e.target.value) || 1
                              })
                            }
                            style={{
                              width: 46,
                              padding: "2px 4px",
                              fontSize: 12,
                              textAlign: "center",
                              border: "1px solid #cbd5e1",
                              borderRadius: 4
                            }}
                          />
                        </div>
                      </div>

                      {isExpanded &&
                        children.map((ch) => (
                          <div
                            key={ch.id}
                            style={{
                              height: 32,
                              display: "flex",
                              alignItems: "center",
                              padding: "0 10px 0 46px",
                              backgroundColor: "#fafaf9",
                              borderBottom: "1px solid #f1f5f9",
                              fontSize: 12,
                              color: "#475569"
                            }}
                          >
                            <span style={{ marginRight: 6, color: "#94a3b8" }}>↳</span>
                            <span
                              style={{
                                flex: 1,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap"
                              }}
                            >
                              [{ch.type}] {ch.description}
                            </span>
                            <span style={{ fontWeight: 600 }}>
                              {ch.quantity} {ch.unit}
                            </span>
                          </div>
                        ))}
                    </Fragment>
                  )
                })}
              </Fragment>
            )
          })}
        </div>

        {/* ПРАВАЯ ЧАСТЬ: Временная шкала (диаграмма Ганта) */}
        <div style={{ flex: 1, overflowX: "auto" }}>
          <div style={{ width: days.length * dayWidth, minWidth: "100%" }}>
            <div
              style={{
                height: 48,
                display: "flex",
                backgroundColor: "#f8fafc",
                borderBottom: "1px solid #cbd5e1"
              }}
            >
              {days.map((d) => {
                const iso = formatISODate(d)
                const dow = d.getUTCDay()
                const isWeekend = dow === 0 || dow === 6
                const isToday = iso === todayStr

                return (
                  <div
                    key={iso}
                    style={{
                      width: dayWidth,
                      flexShrink: 0,
                      borderRight: "1px solid #e2e8f0",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 10,
                      backgroundColor: isToday ? "#dbeafe" : isWeekend ? "#f1f5f9" : "transparent",
                      color: isToday ? "#1d4ed8" : isWeekend ? "#94a3b8" : "#475569",
                      fontWeight: isToday ? 700 : 500
                    }}
                  >
                    <span>{d.getUTCDate()}</span>
                    <span>
                      {d.toLocaleDateString("ru-RU", { month: "short", timeZone: "UTC" }).slice(0, 3)}
                    </span>
                  </div>
                )
              })}
            </div>

            {(effectiveProject.sections || []).map((section) => {
              const allItems = section.items || []
              const works = allItems.filter((i) => !i.parent_id)

              const analyzedWorks = works
                .map((w, idx) => analyzeWorkResources(w, allItems, String(idx + 1)))
                .filter((meta) => {
                  if (selectedContractorId === "ALL") return true
                  if ((meta.work.contractor_id || "") === selectedContractorId) return true
                  return meta.children.some((c) => (c.contractor_id || "") === selectedContractorId)
                })

              if (analyzedWorks.length === 0) return null

              let secMin: Date | null = null
              let secMax: Date | null = null
              analyzedWorks.forEach(({ work }) => {
                const s = parseISODate(work.start_date)
                const e = parseISODate(work.end_date)
                if (s && (!secMin || s < secMin)) secMin = s
                if (e && (!secMax || e > secMax)) secMax = e
              })

              return (
                <Fragment key={section.id}>
                  <div
                    style={{
                      height: ROW_HEIGHT,
                      position: "relative",
                      backgroundColor: "#f8fafc",
                      borderBottom: "1px solid #e2e8f0"
                                          }}
                  >
                    {secMin && secMax && (
                      <div
                        style={{
                          position: "absolute",
                          top: 14,
                          height: 10,
                          left: diffDaysUTC(timelineStart, secMin) * dayWidth,
                          width: Math.max(dayWidth, (diffDaysUTC(secMin, secMax) + 1) * dayWidth),
                          backgroundColor: "#475569",
                          borderRadius: 3
                        }}
                      />
                    )}
                  </div>

                  {analyzedWorks.map((meta) => {
                    const { work, children, progressPercent, hasMaterials } = meta
                    const isExpanded = !!expandedWorkIds[work.id]
                    const startD = parseISODate(work.start_date)
                    const endD = parseISODate(work.end_date) || startD

                    const leftPx = startD ? diffDaysUTC(timelineStart, startD) * dayWidth : 0
                    const widthPx =
                      startD && endD
                        ? Math.max(dayWidth, (diffDaysUTC(startD, endD) + 1) * dayWidth)
                        : 0

                    return (
                      <Fragment key={work.id}>
                        <div
                          style={{
                            height: ROW_HEIGHT,
                            position: "relative",
                            borderBottom: "1px solid #f1f5f9",
                            backgroundImage: `repeating-linear-gradient(to right, transparent, transparent ${
                              dayWidth - 1
                            }px, #f1f5f9 ${dayWidth - 1}px, #f1f5f9 ${dayWidth}px)`
                          }}
                        >
                          {startD && widthPx > 0 && (
                            <div
                              title={`${work.description}: ${work.start_date} — ${work.end_date} (выполнено ${progressPercent}%)`}
                              style={{
                                position: "absolute",
                                top: 8,
                                left: leftPx + 2,
                                width: Math.max(12, widthPx - 4),
                                height: 24,
                                backgroundColor: "#bfdbfe",
                                border: "1px solid #3b82f6",
                                borderRadius: 5,
                                overflow: "hidden",
                                display: "flex",
                                alignItems: "center"
                              }}
                            >
                              <div
                                style={{
                                  position: "absolute",
                                  top: 0,
                                  left: 0,
                                  bottom: 0,
                                  width: `${Math.min(100, progressPercent)}%`,
                                  backgroundColor: progressPercent >= 100 ? "#22c55e" : "#2563eb",
                                  opacity: 0.85
                                }}
                              />

                              <span
                                style={{
                                  position: "relative",
                                  zIndex: 1,
                                  padding: "0 6px",
                                  fontSize: 11,
                                  fontWeight: 600,
                                  color: progressPercent > 40 ? "#fff" : "#1e3a8a",
                                  whiteSpace: "nowrap"
                                }}
                              >
                                {hasMaterials ? "📦 " : ""}
                                {progressPercent}%
                              </span>
                            </div>
                          )}
                        </div>

                        {isExpanded &&
                          children.map((ch) => (
                            <div
                              key={ch.id}
                              style={{
                                height: 32,
                                backgroundColor: "#fafaf9",
                                borderBottom: "1px solid #f1f5f9"
                              }}
                            />
                          ))}
                      </Fragment>
                    )
                  })}
                </Fragment>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}


