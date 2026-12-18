import { API_URL, handleResponse } from "../../../shared/api/baseApi";
import type { Project } from "../../project/model/types";
import type {
  Item,
  ItemDependency,
  ProgressEntry,
  Section,
} from "../model/types";
import { actsApi } from "../../../features/acts-ks/api/actsApi";
import { supplyApi } from "../../../features/supply-management/api/supplyApi";
import { crmApi } from "../../../features/crm-funnel/api/crmApi";

export const estimateSectionsAndItemsApi = {
  addSection: (projectId: string, name: string) =>
    fetch(`${API_URL}/projects/${projectId}/sections`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    }).then((r) => handleResponse<Section>(r, "Ошибка создания раздела")),

  renameSection: (sectionId: string, name: string) =>
    fetch(`${API_URL}/sections/${sectionId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    }).then((r) => handleResponse<void>(r, "Не удалось переименовать раздел")),

  deleteSection: (sectionId: string) =>
    fetch(`${API_URL}/sections/${sectionId}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить раздел"),
    ),

  duplicateSection: (sectionId: string) =>
    fetch(`${API_URL}/sections/${sectionId}/duplicate`, {
      method: "POST",
    }).then((r) => handleResponse<Section>(r, "Не удалось дублировать раздел")),

  reorderSections: (projectId: string, ids: string[]) =>
    fetch(`${API_URL}/projects/${projectId}/sections/reorder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    }).then((r) =>
      handleResponse<void>(r, "Не удалось сохранить порядок разделов"),
    ),

  applySectionMarkup: (sectionId: string, percent: number) =>
    fetch(`${API_URL}/sections/${sectionId}/markup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ percent }),
    }).then((r) =>
      handleResponse<void>(r, "Не удалось применить наценку на раздел"),
    ),

  addItem: (sectionId: string) =>
    fetch(`${API_URL}/sections/${sectionId}/items`, { method: "POST" }).then(
      (r) => handleResponse<Item>(r, "Ошибка добавления строки"),
    ),

  addSubItem: (workItemId: string, sectionId: string) =>
    fetch(`${API_URL}/items/${workItemId}/subitems`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ section_id: sectionId }),
    }).then((r) => handleResponse<Item>(r, "Ошибка добавления ресурса")),

  updateItem: (item: Item) =>
    fetch(`${API_URL}/items/${item.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: item.type,
        description: item.description,
        quantity: item.quantity,
        unit: item.unit,
        cost_unit_price: item.cost_unit_price,
        unit_price: item.unit_price,
      }),
    }).then((r) => handleResponse<void>(r, "Ошибка обновления позиции")),

  deleteItem: (itemId: string) =>
    fetch(`${API_URL}/items/${itemId}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить позицию"),
    ),

  duplicateItem: (itemId: string) =>
    fetch(`${API_URL}/items/${itemId}/duplicate`, { method: "POST" }).then(
      (r) => handleResponse<Item[]>(r, "Не удалось дублировать позицию"),
    ),

  reorderItems: (sectionId: string, ids: string[]) =>
    fetch(`${API_URL}/sections/${sectionId}/items/reorder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    }).then((r) =>
      handleResponse<void>(r, "Не удалось сохранить порядок позиций"),
    ),

  applyItemsMarkup: (ids: string[], percent: number) =>
    fetch(`${API_URL}/items/batch-markup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, percent }),
    }).then((r) =>
      handleResponse<void>(
        r,
        "Не удалось применить наценку к выбранным позициям",
      ),
    ),

  deleteItems: (ids: string[]) =>
    fetch(`${API_URL}/items/batch-delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids }),
    }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить выбранные позиции"),
    ),

  batchAssignContractor: (ids: string[], contractorId: string | null) =>
    fetch(`${API_URL}/items/batch-contractor`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, contractor_id: contractorId }),
    }).then((r) =>
      handleResponse<void>(
        r,
        "Не удалось назначить подрядчика на выбранные позиции",
      ),
    ),

  updateItemProgress: (itemId: string, completedQuantity: number) =>
    fetch(`${API_URL}/items/${itemId}/progress`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed_quantity: completedQuantity }),
    }).then((r) => handleResponse<void>(r, "Не удалось обновить прогресс")),

  getItemProgressLogs: (itemId: string) =>
    fetch(`${API_URL}/items/${itemId}/progress-logs`).then((r) =>
      handleResponse<ProgressEntry[]>(r, "Ошибка загрузки этапов выполнения"),
    ),

  addItemProgressEntry: (
    itemId: string,
    workDate: string,
    quantity: number,
    note: string,
  ) =>
    fetch(`${API_URL}/items/${itemId}/progress-logs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ work_date: workDate, quantity, note }),
    }).then((r) =>
      handleResponse<{ entry: ProgressEntry; completed_quantity: number }>(
        r,
        "Не удалось записать этап выполнения",
      ),
    ),

  deleteItemProgressEntry: (logId: string) =>
    fetch(`${API_URL}/progress-logs/${logId}`, { method: "DELETE" }).then((r) =>
      handleResponse<{ item_id: string; completed_quantity: number }>(
        r,
        "Не удалось удалить этап",
      ),
    ),

  setItemClosed: (
    itemId: string,
    isClosed: boolean,
    closedDate?: string | null,
  ) =>
    fetch(`${API_URL}/items/${itemId}/close`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        is_closed: isClosed,
        closed_date: closedDate ?? null,
      }),
    }).then((r) =>
      handleResponse<void>(r, "Не удалось изменить статус завершения"),
    ),

  // --- График работ (диаграмма Ганта) ---
  updateItemSchedule: (
    itemId: string,
    payload: {
      start_date?: string | null;
      end_date?: string | null;
      duration_days?: number | null;
      workers_count?: number;
      schedule_order?: number | null;
      is_milestone?: boolean;
    },
  ) =>
    fetch(`${API_URL}/items/${itemId}/schedule`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) => handleResponse<Item>(r, "Не удалось обновить сроки работы")),

  autoCalculateSchedule: (projectId: string, startDate: string) =>
    fetch(`${API_URL}/projects/${projectId}/schedule/auto-calculate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ start_date: startDate }),
    }).then((r) =>
      handleResponse<Project>(r, "Ошибка авторасчёта графика работ"),
    ),

  listItemDependencies: (projectId: string) =>
    fetch(`${API_URL}/projects/${projectId}/dependencies`).then((r) =>
      handleResponse<ItemDependency[]>(r, "Ошибка загрузки связей графика"),
    ),

  createItemDependency: (
    projectId: string,
    payload: {
      predecessor_id: string;
      successor_id: string;
      dependency_type?: "FS" | "SS";
      lag_days?: number;
    },
  ) =>
    fetch(`${API_URL}/projects/${projectId}/dependencies`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) =>
      handleResponse<ItemDependency>(
        r,
        "Не удалось создать связь между работами",
      ),
    ),

  updateProjectCoeffs: (
    projectId: string,
    workCoeff: number,
    materialCoeff: number,
  ) =>
    fetch(`${API_URL}/projects/${projectId}/coeffs`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        work_coeff: workCoeff,
        material_coeff: materialCoeff,
      }),
    }).then((r) =>
      handleResponse<Project>(r, "Не удалось применить коэффициенты"),
    ),

  updateItemDefectovka: (
    itemId: string,
    payload: { coeff: number; note: string; is_percent_of_works: boolean },
  ) =>
    fetch(`${API_URL}/items/${itemId}/defectovka`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) =>
      handleResponse<void>(r, "Не удалось обновить строку дефектовки"),
    ),

  deleteItemDependency: (depId: string) =>
    fetch(`${API_URL}/dependencies/${depId}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить связь"),
    ),
  ...actsApi,
  ...supplyApi,
  ...crmApi,
};
