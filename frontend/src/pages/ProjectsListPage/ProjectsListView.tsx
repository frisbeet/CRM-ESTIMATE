import { useMemo, useRef, useState } from "react";
import { AgGridReact } from "ag-grid-react";
import type { ColDef } from "ag-grid-community";
import { projectApi } from "../../entities/project/api/projectApi";
import type { Project, ProjectStage } from "../../types/estimate";
import { useAuth } from "../../features/auth/model/AuthContext";
import { crmApi } from "../../features/crm-funnel/api/crmApi";
import {
  getNextStageMeta,
  getStageMeta,
  isUserInvolvedInProject,
} from "../../features/crm-funnel/model/crmStages";
import {
  ExecutiveDashboardBar,
  type StageGroupFilter,
} from "../../features/crm-funnel/ui/ExecutiveDashboardBar";
import { ProjectCrmModal } from "../../features/crm-funnel/ui/ProjectCrmModal";
import { StageTransitionModal } from "../../features/crm-funnel/ui/StageTransitionModal";

interface ProjectsListViewProps {
  projects: Project[];
  loadingDetails: boolean;
  error: string | null;
  onError: (msg: string | null) => void;
  onProjectsUpdated: () => void;
  onDeleteLocal: (id: string) => void;
  onSelectProject: (id: string) => void;
}

export function ProjectsListView({
  projects,
  loadingDetails,
  error,
  onError,
  onProjectsUpdated,
  onDeleteLocal,
  onSelectProject,
}: ProjectsListViewProps) {
  const { user } = useAuth();
  const [onlyMine, setOnlyMine] = useState<boolean>(
    () => user?.role !== "admin",
  );
  const [stageGroup, setStageGroup] = useState<StageGroupFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [crmModalProject, setCrmModalProject] = useState<
    Project | null | undefined
  >(undefined);
  const [transitionState, setTransitionState] = useState<{
    project: Project;
    targetStage: ProjectStage;
  } | null>(null);

  const accessibleProjects = useMemo(() => {
    return projects.filter((p) => {
      if (onlyMine && user && !isUserInvolvedInProject(p, user)) return false;
      return true;
    });
  }, [projects, onlyMine, user]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accessibleProjects.filter((p) => {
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

      if (q) {
        const hay = `${p.name} ${p.client_name || ""} ${
          p.object_address || ""
        } ${p.manager_name || ""} ${p.foreman_name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [accessibleProjects, stageGroup, searchQuery]);

  const handleDeleteProject = async (id: string, name: string) => {
    if (!window.confirm(`Удалить объект "${name}"?`)) return;
    try {
      await projectApi.deleteProject(id);
      onDeleteLocal(id);
    } catch (err: any) {
      onError(err.message);
    }
  };

  const columnDefs = useMemo<ColDef<Project>[]>(
    () => [
      {
        headerName: "Объект / Адрес",
        field: "name",
        flex: 2,
        minWidth: 230,
        cellRenderer: (params: any) => {
          const p: Project | undefined = params.data;
          if (!p) return null;
          return (
            <div style={{ lineHeight: 1.3, padding: "4px 0" }}>
              <div style={{ fontWeight: 700, color: "#0f172a" }}>{p.name}</div>
              {p.object_address && (
                <div style={{ fontSize: 11, color: "#64748b" }}>
                  📍 {p.object_address}
                </div>
              )}
            </div>
          );
        },
      },
      {
        headerName: "Этап воронки",
        field: "stage",
        width: 235,
        cellRenderer: (params: any) => {
          const p: Project | undefined = params.data;
          if (!p) return null;
          const st = getStageMeta(p.stage);
          const next = getNextStageMeta(p.stage);
          return (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                height: "100%",
              }}
            >
              <span
                style={{
                  padding: "3px 9px",
                  borderRadius: 999,
                  backgroundColor: st.bg,
                  color: st.color,
                  border: `1px solid ${st.color}`,
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {st.title}
              </span>
              {next && (
                <button
                  type="button"
                  title={`Перевести на этап: ${next.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setTransitionState({ project: p, targetStage: next.id });
                  }}
                  style={{
                    padding: "2px 6px",
                    fontSize: 11,
                    backgroundColor: "#f1f5f9",
                    border: "1px solid #cbd5e1",
                    borderRadius: 4,
                    cursor: "pointer",
                  }}
                >
                  ➡️
                </button>
              )}
            </div>
          );
        },
      },
      {
        headerName: "Заказчик",
        field: "client_name",
        flex: 1.2,
        minWidth: 165,
        cellRenderer: (params: any) => {
          const p: Project | undefined = params.data;
          if (!p) return null;
          return (
            <div style={{ lineHeight: 1.3, padding: "4px 0" }}>
              <div style={{ fontSize: 13, color: "#0f172a" }}>
                {p.client_name || <span style={{ color: "#94a3b8" }}>—</span>}
              </div>
              {p.client_phone && (
                <div style={{ fontSize: 11, color: "#64748b" }}>
                  📞 {p.client_phone}
                </div>
              )}
            </div>
          );
        },
      },
      {
        headerName: "Команда объекта",
        colId: "team",
        flex: 1.5,
        minWidth: 200,
        cellRenderer: (params: any) => {
          const p: Project | undefined = params.data;
          if (!p) return null;
          const parts: string[] = [];
          if (p.manager_name) parts.push(`Мен: ${p.manager_name}`);
          if (p.designer_name) parts.push(`Диз: ${p.designer_name}`);
          if (p.architect_name) parts.push(`Пр: ${p.architect_name}`);
          if (p.estimator_name) parts.push(`См: ${p.estimator_name}`);
          if (p.foreman_name) parts.push(`Прораб: ${p.foreman_name}`);
          return (
            <div
              style={{
                fontSize: 12,
                color: parts.length ? "#334155" : "#94a3b8",
                whiteSpace: "normal",
                lineHeight: 1.25,
                padding: "4px 0",
              }}
            >
              {parts.length ? parts.join(" • ") : "Не назначена"}
            </div>
          );
        },
      },
      {
        headerName: "Действия",
        colId: "actions",
        width: 225,
        sortable: false,
        filter: false,
        cellRenderer: (params: any) => {
          const p: Project | undefined = params.data;
          if (!p) return null;
          return (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                height: "100%",
              }}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCrmModalProject(p);
                }}
                style={{
                  padding: "4px 8px",
                  fontSize: 12,
                  fontWeight: 600,
                  backgroundColor: "#f8fafc",
                  color: "#0f172a",
                  border: "1px solid #cbd5e1",
                  borderRadius: 5,
                  cursor: "pointer",
                }}
              >
                📋 Карточка
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectProject(p.id);
                }}
                style={{
                  padding: "4px 8px",
                  fontSize: 12,
                  fontWeight: 600,
                  backgroundColor: "#eff6ff",
                  color: "#1d4ed8",
                  border: "1px solid #bfdbfe",
                  borderRadius: 5,
                  cursor: "pointer",
                }}
              >
                📊 Смета
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteProject(p.id, p.name);
                }}
                title="Удалить объект"
                style={{
                  padding: "4px 8px",
                  fontSize: 12,
                  backgroundColor: "#fee2e2",
                  color: "#dc2626",
                  border: "none",
                  borderRadius: 5,
                  cursor: "pointer",
                }}
              >
                🗑️
              </button>
            </div>
          );
        },
      },
    ],
    [onSelectProject],
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    onError(null);

    try {
      await projectApi.importExcel(file);
      onProjectsUpdated();
    } catch (err: any) {
      onError(err.message || "Не удалось загрузить файл");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleRowClick = (event: any) => {
    const target = event.event?.target as HTMLElement | undefined;
    if (target?.closest("button") || event.column?.getColId() === "actions") {
      return;
    }
    if (event.data?.id) {
      onSelectProject(event.data.id);
    }
  };

  return (
    <div style={{ padding: 20, width: "100%", boxSizing: "border-box" }}>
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
            📋 Реестр объектов и сделок компании
          </h1>
          <div style={{ fontSize: 13, color: "#475569" }}>
            Табличный вид воронки: контролируйте этапы, команду и переходите к
            смете в один клик
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setCrmModalProject(null)}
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

          <input
            type="file"
            accept=".xlsx,.xls"
            ref={fileInputRef}
            onChange={handleFileChange}
            style={{ display: "none" }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            style={{
              padding: "9px 16px",
              fontSize: 14,
              fontWeight: 600,
              color: "#fff",
              backgroundColor: uploading ? "#94a3b8" : "#2563eb",
              border: "none",
              borderRadius: 6,
              cursor: uploading ? "not-allowed" : "pointer",
            }}
          >
            {uploading ? "Загрузка..." : "+ Загрузить смету (.xlsx)"}
          </button>
        </div>
      </div>

      <ExecutiveDashboardBar
        projects={accessibleProjects}
        activeGroup={stageGroup}
        onSelectGroup={setStageGroup}
      />

      <div
        style={{
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          alignItems: "center",
          marginBottom: 14,
          padding: "10px 14px",
          backgroundColor: "#f8fafc",
          borderRadius: 8,
          border: "1px solid #e2e8f0",
        }}
      >
        <button
          type="button"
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

        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="🔍 Поиск по объекту, адресу, заказчику или сотруднику..."
          style={{
            flex: 1,
            minWidth: 240,
            padding: "6px 10px",
            fontSize: 13,
            border: "1px solid #cbd5e1",
            borderRadius: 6,
          }}
        />
      </div>

      {error && (
        <div
          style={{
            padding: "10px 14px",
            marginBottom: 16,
            backgroundColor: "#fee2e2",
            color: "#b91c1c",
            borderRadius: 6,
            border: "1px solid #fecaca",
          }}
        >
          {error}
        </div>
      )}

      {loadingDetails && <p>Загрузка данных объекта...</p>}

      <div
        className="ag-theme-alpine"
        style={{ height: 560, width: "100%", cursor: "pointer" }}
      >
        <AgGridReact
          rowData={filteredProjects}
          columnDefs={columnDefs}
          rowHeight={54}
          pagination={true}
          paginationPageSize={20}
          onRowClicked={handleRowClick}
        />
      </div>

      <ProjectCrmModal
        isOpen={crmModalProject !== undefined}
        project={crmModalProject ?? null}
        onClose={() => setCrmModalProject(undefined)}
        onSaved={onProjectsUpdated}
        onOpenEstimate={onSelectProject}
      />

      {transitionState && (
        <StageTransitionModal
          project={transitionState.project}
          direction="forward"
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
              alert(err?.message || "Не удалось перевести этап");
            }
          }}
        />
      )}
    </div>
  );
}
