import { API_URL, handleResponse } from "../../../shared/api/baseApi";
import type { Contractor } from "../../../types/estimate";

export const contractorApi = {
  getContractors: () =>
    fetch(`${API_URL}/contractors`).then((r) =>
      handleResponse<Contractor[]>(r, "Ошибка загрузки списка подрядчиков"),
    ),

  createContractor: (payload: Omit<Contractor, "id">) =>
    fetch(`${API_URL}/contractors`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) =>
      handleResponse<Contractor>(r, "Не удалось создать подрядчика"),
    ),

  updateContractor: (id: string, payload: Omit<Contractor, "id">) =>
    fetch(`${API_URL}/contractors/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) =>
      handleResponse<Contractor>(r, "Не удалось обновить подрядчика"),
    ),
};
