import { useMemo, useRef, useState } from "react";
import type { Project, ProjectStage } from "../../../types/estimate";
import { useAuth } from "../../auth/model/AuthContext";
import { crmApi } from "../api/crmApi";
import {
  CRM_STAGES,
  getNextStageMeta,
  getPreviousStages,
  getStageMeta,
  isUserInvolvedInProject,
} from "../model/crmStages";
import { CrmCardItem } from "./CrmCardItem";
import {
  ExecutiveDashboardBar,
  type StageGroupFilter,
} from "./ExecutiveDashboardBar";
import { ProjectCrmModal } from "./ProjectCrmModal";
import { StageTransitionModal } from "./StageTransitionModal";

interface CompanyFunnelKanbanProps {
  projects: Project[];
  onSelectProject: (projectId: string) => void;
  onProjectsUpdated: () => void;
  onSwitchToTable: () => void;
}

export function CompanyFunnelKanban({
  projects,
  onSelectProject,
  onProjectsUpdated,
  onSwitchToTable,
}: CompanyFunnelKanbanProps) {
  const { user } = useAuth();
  const [onlyMine, setOnlyMine] = useState<boolean>(
    () => user?.role !== "admin",
  );
  const [stageGroup, setStageGroup] = useState<StageGroupFilter>("ALL");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null);
  const [modalProject, setModalProject] = useState<Project | null | undefined>(
    undefined,
  );

  const boardRef = useRef<HTMLDivElement | null>(null);
  const topScrollRef = useRef<HTMLDivElement | null>(null);
  const isSyncingScroll = useRef(false);
  const scrollUnlockTimer = useRef<number | null>(null);

  const activeScroller = useRef<"top" | "board" | null>(null);

  const lockScroller = (source: "top" | "board") => {
    activeScroller.current = source;
    if (scrollUnlockTimer.current) {
      window.clearTimeout(scrollUnlockTimer.current);
    }
    scrollUnlockTimer.current = window.setTimeout(() => {
      activeScroller.current = null;
    }, 120);
  };

  const scrollBoard = (delta: number) => {
    if (!boardRef.current) return;
    lockScroller("board");
    const targetLeft = Math.max(0, boardRef.current.scrollLeft + delta);
    boardRef.current.scrollLeft = targetLeft;
    if (topScrollRef.current) {
      topScrollRef.current.scrollLeft = targetLeft;
    }
  };

  const [transitionState, setTransitionState] = useState<{
    project: Project;
    direction: "forward" | "backward";
    targetStage: ProjectStage;
  } | null>(null);

  const myAccessibleProjects = useMemo(() => {
    return projects.filter((p) => {
      if (onlyMine && user && !isUserInvolvedInProject(p, user)) return false;
      return true;
    });
  }, [projects, onlyMine, user]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return myAccessibleProjects.filter((p) => {
      const st = p.stage || "lead";
      if (
        stageGroup === "PRE_ESTIMATE" &&
        ![
          "lead",
          "measurement",
          "design",
          "architecture",
          "client_approval",
        ].includes(st)
      ) {
        return false;
      }
      if (
        stageGroup === "ESTIMATION" &&
        !["estimation", "optimization", "contract"].includes(st)
      ) {
        return false;
      }
      if (
        stageGroup === "CONSTRUCTION" &&
        !["construction", "handover"].includes(st)
      ) {
        return false;
      }
      if (stageGroup === "WARRANTY" && st !== "warranty") {
        return false;
      }

      if (roleFilter === "DESIGN" && !p.designer_name) return false;
      if (roleFilter === "ARCH" && !p.architect_name) return false;
      if (roleFilter === "EST" && !p.estimator_name) return false;
      if (roleFilter === "BUILD" && !p.foreman_name) return false;

      if (q) {
        const hay = `${p.name} ${p.client_name || ""} ${p.lead_source || ""} ${
          p.object_address || ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [myAccessibleProjects, stageGroup, roleFilter, searchQuery]);

  const visibleStages = useMemo(() => {
    if (stageGroup === "PRE_ESTIMATE") {
      return CRM_STAGES.filter((s) =>
        [
          "lead",
          "measurement",
          "design",
          "architecture",
          "client_approval",
        ].includes(s.id),
      );
    }
    if (stageGroup === "ESTIMATION") {
      return CRM_STAGES.filter((s) =>
        ["estimation", "optimization", "contract"].includes(s.id),
      );
    }
    if (stageGroup === "CONSTRUCTION") {
      return CRM_STAGES.filter((s) =>
        ["construction", "handover"].includes(s.id),
      );
    }
    if (stageGroup === "WARRANTY") {
      return CRM_STAGES.filter((s) => ["warranty", "closed"].includes(s.id));
    }
    return CRM_STAGES;
  }, [stageGroup]);

  const openForward = (proj: Project, explicitTarget?: ProjectStage) => {
    const next = explicitTarget
      ? getStageMeta(explicitTarget)
      : getNextStageMeta(proj.stage);
    if (!next) return;
    setTransitionState({
      project: proj,
      direction: "forward",
      targetStage: next.id,
    });
  };

  const openBackward = (proj: Project, explicitTarget?: ProjectStage) => {
    const prev = getPreviousStages(proj.stage);
    if (prev.length === 0) return;
    const target = explicitTarget || prev[prev.length - 1].id;
    setTransitionState({
      project: proj,
      direction: "backward",
      targetStage: target,
    });
  };

  const handleDropToStage = (targetStage: ProjectStage) => {
    if (!draggedProjectId) return;
    const proj = projects.find((p) => p.id === draggedProjectId);
    setDraggedProjectId(null);
    if (!proj || (proj.stage || "lead") === targetStage) return;

    const fromMeta = getStageMeta(proj.stage);
    const toMeta = getStageMeta(targetStage);
    if (toMeta.order < fromMeta.order) {
      openBackward(proj, targetStage);
    } else {
      openForward(proj, targetStage);
    }
  };

  return (
    <div style={{ padding: 20 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div>
          <h1 style={{ margin: "0 0 4px 0", fontSize: 22 }}>
            🏗️ Воронка объектов строительной компании
          </h1>
          <div style={{ fontSize: 13, color: "#475569" }}>
            Нажмите на плитку-сводку ниже, чтобы быстро отфильтровать нужные
            этапы без лишней прокрутки
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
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
              cursor: "pointer",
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
              cursor: "pointer",
            }}
          >
            📋 Реестр списком
          </button>
        </div>
      </div>

      <ExecutiveDashboardBar
        projects={myAccessibleProjects}
        activeGroup={stageGroup}
        onSelectGroup={setStageGroup}
      />
      <div
        style={{
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          alignItems: "center",
          marginBottom: 10,
          padding: "10px 14px",
          backgroundColor: "#f8fafc",
          borderRadius: 8,
          border: "1px solid #e2e8f0",
        }}
      >
        <button
          onClick={() => setOnlyMine((v) => !v)}
          style={{
            padding: "5px 12px",
            fontSize: 12,
            fontWeight: 700,
            backgroundColor: onlyMine ? "#0f172a" : "#fff",
            color: onlyMine ? "#fff" : "#334155",
            border: "1px solid #0f172a",
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          {onlyMine ? "👤 Мои объекты (вкл)" : "🌐 Все объекты компании"}
        </button>

        <span style={{ color: "#cbd5e1" }}>|</span>

        {[
          { id: "ALL", label: "Все отделы" },
          { id: "DESIGN", label: "🎨 Дизайн / Надзор" },
          { id: "ARCH", label: "📐 Проект / Надзор" },
          { id: "EST", label: "🧮 Осмечивание" },
          { id: "BUILD", label: "🚧 Стройка" },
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
              cursor: "pointer",
            }}
          >
            {f.label}
          </button>
        ))}

        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="🔍 Поиск по объекту, клиенту..."
          style={{
            flex: 1,
            minWidth: 180,
            padding: "6px 10px",
            fontSize: 13,
            border: "1px solid #cbd5e1",
            borderRadius: 6,
          }}
        />

        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            onClick={() => scrollBoard(-594)}
            title="Прокрутить воронку влево"
            style={{
              padding: "5px 10px",
              fontSize: 12,
              fontWeight: 700,
              backgroundColor: "#fff",
              color: "#0f172a",
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            ◀ Влево
          </button>
          <button
            type="button"
            onClick={() => scrollBoard(594)}
            title="Прокрутить воронку вправо"
            style={{
              padding: "5px 10px",
              fontSize: 12,
              fontWeight: 700,
              backgroundColor: "#fff",
              color: "#0f172a",
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            Вправо ▶
          </button>
        </div>
      </div>

      {/* Верхняя полоса горизонтальной прокрутки прямо над колонками */}
      <div
        ref={topScrollRef}
        onScroll={() => {
          if (activeScroller.current === "board") return;
          lockScroller("top");
          if (boardRef.current && topScrollRef.current) {
            boardRef.current.scrollLeft = topScrollRef.current.scrollLeft;
          }
        }}
        style={{
          overflowX: "auto",
          overflowY: "hidden",
          height: 14,
          marginBottom: 8,
          backgroundColor: "#f1f5f9",
          borderRadius: 6,
          border: "1px solid #e2e8f0",
        }}
      >
        <div style={{ width: visibleStages.length * 297, height: 1 }} />
      </div>

      {/* Доска колонок (нижний скролл-бар скрыт классом .kanban-board-scroll) */}
      <div
        ref={boardRef}
        className="kanban-board-scroll"
        onScroll={() => {
          if (activeScroller.current === "top") return;
          lockScroller("board");
          if (topScrollRef.current && boardRef.current) {
            topScrollRef.current.scrollLeft = boardRef.current.scrollLeft;
          }
        }}
        onWheel={(e) => {
          if (e.shiftKey && boardRef.current) {
            boardRef.current.scrollLeft += e.deltaY;
          }
        }}
        style={{
          display: "flex",
          gap: 12,
          overflowX: "auto",
          paddingBottom: 16,
          alignItems: "flex-start",
        }}
      >
        {visibleStages.map((stageMeta) => {
          const colProjects = filteredProjects.filter(
            (p) => (p.stage || "lead") === stageMeta.id,
          );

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
                maxHeight: "74vh",
              }}
            >
              <div
                style={{
                  padding: "10px 12px",
                  backgroundColor: stageMeta.bg,
                  borderBottom: `2px solid ${stageMeta.color}`,
                  borderTopLeftRadius: 8,
                  borderTopRightRadius: 8,
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontWeight: 700,
                    fontSize: 13,
                    color: stageMeta.color,
                  }}
                >
                  <span>{stageMeta.title}</span>
                  <span
                    style={{
                      padding: "1px 7px",
                      borderRadius: 999,
                      backgroundColor: "#fff",
                      fontSize: 12,
                    }}
                  >
                    {colProjects.length}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>
                  Отв.: {stageMeta.roleLabel}
                </div>
              </div>

              <div
                style={{
                  padding: 8,
                  overflowY: "auto",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                {colProjects.map((proj) => (
                  <CrmCardItem
                    key={proj.id}
                    project={proj}
                    onDragStart={setDraggedProjectId}
                    onSelectProject={onSelectProject}
                    onOpenCard={(p) => setModalProject(p)}
                    onOpenForward={(p) => openForward(p)}
                    onOpenBackward={(p) => openBackward(p)}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <ProjectCrmModal
        isOpen={modalProject !== undefined}
        project={modalProject ?? null}
        onClose={() => setModalProject(undefined)}
        onSaved={() => onProjectsUpdated()}
        onOpenEstimate={onSelectProject}
      />

      {transitionState && (
        <StageTransitionModal
          project={transitionState.project}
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
              await crmApi.transitionProjectStage(transitionState.project.id, {
                to_stage: targetStage,
                reason: comment,
                warranty_start: warrantyStart,
                warranty_months: warrantyMonths,
              });
              setTransitionState(null);
              onProjectsUpdated();
            } catch (err: any) {
              alert(err?.message || "Не удалось выполнить переход");
            }
          }}
        />
      )}
    </div>
  );
}
