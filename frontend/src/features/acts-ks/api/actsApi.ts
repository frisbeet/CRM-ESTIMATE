import { API_URL, handleResponse } from "../../../shared/api/baseApi";
import type { Act, ActCandidate } from "../../../types/estimate";

export const actsApi = {
  listActs: (projectId: string) =>
    fetch(`${API_URL}/projects/${projectId}/acts`).then((r) =>
      handleResponse<Act[]>(r, "Ошибка загрузки списка актов"),
    ),

  listActCandidates: (
    projectId: string,
    params: {
      target_type: string;
      contractor_id?: string;
      period_from: string;
      period_to: string;
    },
  ) => {
    const qs = new URLSearchParams({
      target_type: params.target_type,
      period_from: params.period_from,
      period_to: params.period_to,
    });
    if (params.contractor_id) qs.set("contractor_id", params.contractor_id);
    return fetch(
      `${API_URL}/projects/${projectId}/acts/candidates?${qs.toString()}`,
    ).then((r) =>
      handleResponse<ActCandidate[]>(r, "Ошибка подбора позиций для акта"),
    );
  },

  createAct: (
    projectId: string,
    payload: {
      act_number: string;
      act_date: string;
      period_from: string;
      period_to: string;
      target_type: "client" | "contractor";
      contractor_id?: string | null;
      vat_rate: number;
      note: string;
      items: Array<{ item_id: string; quantity: number }>;
    },
  ) =>
    fetch(`${API_URL}/projects/${projectId}/acts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) => handleResponse<Act>(r, "Не удалось сформировать акт")),

  getActById: (actId: string) =>
    fetch(`${API_URL}/acts/${actId}`).then((r) =>
      handleResponse<Act>(r, "Не удалось открыть акт"),
    ),

  deleteAct: (actId: string) =>
    fetch(`${API_URL}/acts/${actId}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить акт"),
    ),

  updateActStatus: (actId: string, status: "draft" | "signed") =>
    fetch(`${API_URL}/acts/${actId}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).then((r) => handleResponse<void>(r, "Не удалось изменить статус акта")),

  removeActItem: (actId: string, actItemId: string) =>
    fetch(`${API_URL}/acts/${actId}/items/${actItemId}`, {
      method: "DELETE",
    }).then((r) => handleResponse<Act>(r, "Не удалось убрать позицию из акта")),
};
