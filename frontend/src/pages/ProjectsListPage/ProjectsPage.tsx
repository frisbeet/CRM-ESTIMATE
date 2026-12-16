import { Suspense, useEffect, useState } from "react";
import { estimateApi } from "../../api/estimateApi";
import type { Project } from "../../types/estimate";
import { ProjectsListView } from "./ProjectsListView";
import { EstimateEditorView } from "../../widgets/EstimateEditor/ui/EstimateEditorView";
import { CompanyFunnelKanban } from "../../features/crm-funnel/ui/CompanyFunnelKanban";

const ACTIVE_PROJECT_KEY = "crm_estimate_active_project_id";
const VIEW_MODE_KEY = "crm_estimate_home_view";

interface ProjectsPageProps {
  externalProjectId?: string | null;
  onExternalProjectHandled?: () => void;
}

export default function ProjectsPage({
  externalProjectId,
  onExternalProjectHandled,
}: ProjectsPageProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [viewMode, setViewMode] = useState<"kanban" | "table">(() =>
    localStorage.getItem(VIEW_MODE_KEY) === "table" ? "table" : "kanban",
  );
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProjects = async () => {
    try {
      const data = await estimateApi.getProjects();
      setProjects(data);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSelectProject = async (projectId: string) => {
    setLoadingDetails(true);
    setError(null);
    try {
      const data = await estimateApi.getProjectById(projectId);
      setSelectedProject(data);
      localStorage.setItem(ACTIVE_PROJECT_KEY, projectId);
    } catch (err: any) {
      localStorage.removeItem(ACTIVE_PROJECT_KEY);
      setError(err.message);
    } finally {
      setLoadingDetails(false);
    }
  };

  useEffect(() => {
    fetchProjects();
    const savedProjectId = localStorage.getItem(ACTIVE_PROJECT_KEY);
    if (savedProjectId) {
      handleSelectProject(savedProjectId);
    }
  }, []);

  useEffect(() => {
    if (!externalProjectId) return;
    handleSelectProject(externalProjectId).finally(() => {
      onExternalProjectHandled?.();
    });
  }, [externalProjectId]);

  const handleBackToList = () => {
    localStorage.removeItem(ACTIVE_PROJECT_KEY);
    setSelectedProject(null);
    fetchProjects();
  };

  const switchView = (mode: "kanban" | "table") => {
    localStorage.setItem(VIEW_MODE_KEY, mode);
    setViewMode(mode);
  };

  if (selectedProject) {
    return (
      <Suspense
        fallback={
          <div style={{ padding: 20 }}>Загрузка редактора сметы...</div>
        }
      >
        <EstimateEditorView
          project={selectedProject}
          onProjectChange={setSelectedProject}
          onBack={handleBackToList}
        />
      </Suspense>
    );
  }

  if (viewMode === "kanban") {
    return (
      <CompanyFunnelKanban
        projects={projects}
        onSelectProject={handleSelectProject}
        onProjectsUpdated={fetchProjects}
        onSwitchToTable={() => switchView("table")}
      />
    );
  }

  return (
    <div>
      <div
        style={{
          padding: "14px 20px 0 20px",
          display: "flex",
          justifyContent: "flex-end",
        }}
      >
        <button
          onClick={() => switchView("kanban")}
          style={{
            padding: "8px 14px",
            fontSize: 13,
            fontWeight: 600,
            color: "#1e40af",
            backgroundColor: "#eff6ff",
            border: "1px solid #bfdbfe",
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          🏗️ Переключить на Канбан-воронку (12 этапов)
        </button>
      </div>
      <ProjectsListView
        projects={projects}
        loadingDetails={loadingDetails}
        error={error}
        onError={setError}
        onProjectsUpdated={fetchProjects}
        onDeleteLocal={(id) => {
          if (localStorage.getItem(ACTIVE_PROJECT_KEY) === id) {
            localStorage.removeItem(ACTIVE_PROJECT_KEY);
          }
          setProjects((prev) => prev.filter((p) => p.id !== id));
        }}
        onSelectProject={handleSelectProject}
      />
    </div>
  );
}
