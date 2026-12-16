import { API_URL, handleResponse } from "../../../shared/api/baseApi";
import type {
  Project,
  ProjectFile,
  ProjectStageLog,
  ProjectTask,
} from "../../../types/estimate";

export const crmApi = {
  createLeadProject: (payload: Partial<Project>) =>
    fetch(`${API_URL}/projects/lead`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) => handleResponse<Project>(r, "Не удалось создать заявку")),

  updateProjectCRM: (projectId: string, payload: Partial<Project>) =>
    fetch(`${API_URL}/projects/${projectId}/crm`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) =>
      handleResponse<Project>(r, "Не удалось обновить карточку объекта"),
    ),

  transitionProjectStage: (
    projectId: string,
    payload: {
      to_stage: string;
      reason?: string;
      author_name?: string;
      warranty_start?: string | null;
      warranty_months?: number;
    },
  ) =>
    fetch(`${API_URL}/projects/${projectId}/stage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) =>
      handleResponse<Project>(r, "Не удалось перевести объект на новый этап"),
    ),

  listProjectStageLogs: (projectId: string) =>
    fetch(`${API_URL}/projects/${projectId}/stage-logs`).then((r) =>
      handleResponse<ProjectStageLog[]>(r, "Ошибка загрузки истории переходов"),
    ),

  listProjectTasks: (projectId: string) =>
    fetch(`${API_URL}/projects/${projectId}/tasks`).then((r) =>
      handleResponse<ProjectTask[]>(r, "Ошибка загрузки задач проекта"),
    ),

  createProjectTask: (projectId: string, payload: Partial<ProjectTask>) =>
    fetch(`${API_URL}/projects/${projectId}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) => handleResponse<ProjectTask>(r, "Не удалось создать задачу")),

  updateProjectTask: (taskId: string, payload: Partial<ProjectTask>) =>
    fetch(`${API_URL}/tasks/${taskId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) =>
      handleResponse<ProjectTask>(r, "Не удалось обновить задачу"),
    ),

  deleteProjectTask: (taskId: string) =>
    fetch(`${API_URL}/tasks/${taskId}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить задачу"),
    ),

  generateTasksFromSchedule: (projectId: string) =>
    fetch(`${API_URL}/projects/${projectId}/tasks/generate-from-schedule`, {
      method: "POST",
    }).then((r) =>
      handleResponse<{ created: number }>(
        r,
        "Ошибка генерации задач из графика",
      ),
    ),

  listProjectFiles: (projectId: string) =>
    fetch(`${API_URL}/projects/${projectId}/files`).then((r) =>
      handleResponse<ProjectFile[]>(r, "Ошибка загрузки списка файлов"),
    ),

  uploadProjectFiles: (
    projectId: string,
    files: File[],
    meta: {
      stage: string;
      category: string;
      version_status: string;
      comment: string;
    },
  ) => {
    const formData = new FormData();
    files.forEach((f) => formData.append("files", f));
    formData.append("stage", meta.stage);
    formData.append("category", meta.category);
    formData.append("version_status", meta.version_status);
    formData.append("comment", meta.comment);
    return fetch(`${API_URL}/projects/${projectId}/files`, {
      method: "POST",
      body: formData,
    }).then((r) =>
      handleResponse<ProjectFile[]>(r, "Не удалось загрузить файлы"),
    );
  },

  updateProjectFileStatus: (fileId: string, versionStatus: string) =>
    fetch(`${API_URL}/files/${fileId}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version_status: versionStatus }),
    }).then((r) =>
      handleResponse<void>(r, "Не удалось обновить статус версии файла"),
    ),

  getProjectFileUrl: (fileId: string) => `${API_URL}/files/${fileId}`,

  deleteProjectFile: (fileId: string) =>
    fetch(`${API_URL}/files/${fileId}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить файл"),
    ),

  importExcelIntoProject: (projectId: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return fetch(`${API_URL}/projects/${projectId}/import-excel`, {
      method: "POST",
      body: formData,
    }).then((r) =>
      handleResponse<Project>(r, "Ошибка импорта Excel-сметы в объект"),
    );
  },
};
