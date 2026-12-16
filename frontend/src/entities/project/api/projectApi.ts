import { API_URL, handleResponse } from "../../../shared/api/baseApi";
import type { Project } from "../../../types/estimate";

export const projectApi = {
  getProjects: () =>
    fetch(`${API_URL}/projects`).then((r) =>
      handleResponse<Project[]>(r, "Ошибка загрузки списка проектов"),
    ),

  getProjectById: (id: string) =>
    fetch(`${API_URL}/projects/${id}`).then((r) =>
      handleResponse<Project>(r, "Не удалось загрузить смету"),
    ),

  deleteProject: (id: string) =>
    fetch(`${API_URL}/projects/${id}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить проект"),
    ),

  importExcel: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return fetch(`${API_URL}/projects/import-excel`, {
      method: "POST",
      body: formData,
    }).then((r) => handleResponse<unknown>(r, "Ошибка при импорте файла"));
  },

  getExportUrl: (projectId: string) =>
    `${API_URL}/projects/${projectId}/export-excel`,

  applyProjectMarkup: (projectId: string, percent: number) =>
    fetch(`${API_URL}/projects/${projectId}/markup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ percent }),
    }).then((r) =>
      handleResponse<Project>(r, "Не удалось применить наценку на смету"),
    ),

  updateProjectVat: (projectId: string, vatRate: number) =>
    fetch(`${API_URL}/projects/${projectId}/vat`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vat_rate: vatRate }),
    }).then((r) => handleResponse<void>(r, "Не удалось обновить ставку НДС")),

  updateProjectStatus: (projectId: string, status: "draft" | "in_progress") =>
    fetch(`${API_URL}/projects/${projectId}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).then((r) =>
      handleResponse<void>(r, "Не удалось обновить статус проекта"),
    ),
};
