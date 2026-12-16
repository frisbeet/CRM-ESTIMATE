import { useMemo, useRef, useState } from "react";
import { AgGridReact } from "ag-grid-react";
import { projectApi } from "../../entities/project/api/projectApi";
import type { Project } from "../../entities/project/model/types";
import { createProjectColumns } from "./projectColumns";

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
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDeleteProject = async (
    e: React.MouseEvent,
    id: string,
    name: string,
  ) => {
    e.stopPropagation();
    if (!window.confirm(`Удалить смету "${name}"?`)) return;

    try {
      await projectApi.deleteProject(id);
      onDeleteLocal(id);
    } catch (err: any) {
      onError(err.message);
    }
  };

  const columnDefs = useMemo(
    () => createProjectColumns(handleDeleteProject),
    [],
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
    <div style={{ padding: 20 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <h1 style={{ margin: 0 }}>Проекты</h1>

        <div>
          <input
            type="file"
            accept=".xlsx,.xls"
            ref={fileInputRef}
            onChange={handleFileChange}
            style={{ display: "none" }}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            style={{
              padding: "10px 18px",
              fontSize: 15,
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

      {loadingDetails && <p>Загрузка сметы...</p>}

      <div
        className="ag-theme-alpine"
        style={{ height: 600, cursor: "pointer" }}
      >
        <AgGridReact
          rowData={projects}
          columnDefs={columnDefs}
          pagination={true}
          onRowClicked={handleRowClick}
        />
      </div>
    </div>
  );
}
