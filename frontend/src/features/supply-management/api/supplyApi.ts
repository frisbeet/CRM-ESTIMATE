import { API_URL, handleResponse } from "../../../shared/api/baseApi";
import type {
  SupplyDelivery,
  SupplyItemOverview,
  SupplyRequest,
} from "../../../types/estimate";

export const supplyApi = {
  getProjectSupplyOverview: (projectId: string) =>
    fetch(`${API_URL}/projects/${projectId}/supply/overview`).then((r) =>
      handleResponse<SupplyItemOverview[]>(
        r,
        "Ошибка загрузки ведомости снабжения",
      ),
    ),

  listSupplyRequests: (projectId: string) =>
    fetch(`${API_URL}/projects/${projectId}/supply/requests`).then((r) =>
      handleResponse<SupplyRequest[]>(r, "Ошибка загрузки заявок на закупку"),
    ),

  createSupplyRequest: (
    projectId: string,
    payload: {
      item_id: string;
      supplier_name: string;
      needed_by_date?: string | null;
      ordered_qty: number;
      fact_unit_price: number;
      status?: string;
      note?: string;
    },
  ) =>
    fetch(`${API_URL}/projects/${projectId}/supply/requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) =>
      handleResponse<SupplyRequest>(r, "Не удалось создать заявку на закупку"),
    ),

  updateSupplyRequestStatus: (reqId: string, status: string) =>
    fetch(`${API_URL}/supply/requests/${reqId}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).then((r) =>
      handleResponse<void>(r, "Не удалось обновить статус заявки"),
    ),

  deleteSupplyRequest: (reqId: string) =>
    fetch(`${API_URL}/supply/requests/${reqId}`, { method: "DELETE" }).then(
      (r) => handleResponse<void>(r, "Не удалось удалить заявку"),
    ),

  listSupplyDeliveries: (projectId: string, itemId?: string) =>
    fetch(
      `${API_URL}/projects/${projectId}/supply/deliveries${itemId ? `?item_id=${itemId}` : ""}`,
    ).then((r) =>
      handleResponse<SupplyDelivery[]>(r, "Ошибка загрузки поставок"),
    ),

  createSupplyDelivery: (
    projectId: string,
    payload: {
      item_id: string;
      request_id?: string | null;
      delivery_date: string;
      doc_number: string;
      supplier_name: string;
      quantity: number;
      unit_price: number;
      note?: string;
    },
  ) =>
    fetch(`${API_URL}/projects/${projectId}/supply/deliveries`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) =>
      handleResponse<SupplyDelivery>(r, "Не удалось оприходовать поставку"),
    ),

  deleteSupplyDelivery: (delId: string) =>
    fetch(`${API_URL}/supply/deliveries/${delId}`, { method: "DELETE" }).then(
      (r) => handleResponse<void>(r, "Не удалось удалить поставку"),
    ),
};
