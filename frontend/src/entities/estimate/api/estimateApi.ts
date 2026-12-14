import { API_URL, handleResponse } from "../../../shared/api/baseApi"
import type { Project } from "../../project/model/types"
import type { Item, ItemDependency, ProgressEntry, Section, Act, ActCandidate, SupplyDelivery, SupplyItemOverview, SupplyRequest, ProjectStageLog, ProjectTask, ProjectFile} from "../model/types"


export const estimateSectionsAndItemsApi = {
  addSection: (projectId: string, name: string) =>
    fetch(`${API_URL}/projects/${projectId}/sections`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name })
    }).then((r) => handleResponse<Section>(r, "Ошибка создания раздела")),

  renameSection: (sectionId: string, name: string) =>
    fetch(`${API_URL}/sections/${sectionId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name })
    }).then((r) => handleResponse<void>(r, "Не удалось переименовать раздел")),

  deleteSection: (sectionId: string) =>
    fetch(`${API_URL}/sections/${sectionId}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить раздел")
    ),

  duplicateSection: (sectionId: string) =>
    fetch(`${API_URL}/sections/${sectionId}/duplicate`, { method: "POST" }).then((r) =>
      handleResponse<Section>(r, "Не удалось дублировать раздел")
    ),

  reorderSections: (projectId: string, ids: string[]) =>
    fetch(`${API_URL}/projects/${projectId}/sections/reorder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids })
    }).then((r) => handleResponse<void>(r, "Не удалось сохранить порядок разделов")),

  applySectionMarkup: (sectionId: string, percent: number) =>
    fetch(`${API_URL}/sections/${sectionId}/markup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ percent })
    }).then((r) => handleResponse<void>(r, "Не удалось применить наценку на раздел")),

  addItem: (sectionId: string) =>
    fetch(`${API_URL}/sections/${sectionId}/items`, { method: "POST" }).then((r) =>
      handleResponse<Item>(r, "Ошибка добавления строки")
    ),

  addSubItem: (workItemId: string, sectionId: string) =>
    fetch(`${API_URL}/items/${workItemId}/subitems`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ section_id: sectionId })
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
        unit_price: item.unit_price
      })
    }).then((r) => handleResponse<void>(r, "Ошибка обновления позиции")),

  deleteItem: (itemId: string) =>
    fetch(`${API_URL}/items/${itemId}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить позицию")
    ),

  duplicateItem: (itemId: string) =>
    fetch(`${API_URL}/items/${itemId}/duplicate`, { method: "POST" }).then((r) =>
      handleResponse<Item[]>(r, "Не удалось дублировать позицию")
    ),

  reorderItems: (sectionId: string, ids: string[]) =>
    fetch(`${API_URL}/sections/${sectionId}/items/reorder`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids })
    }).then((r) => handleResponse<void>(r, "Не удалось сохранить порядок позиций")),

  applyItemsMarkup: (ids: string[], percent: number) =>
    fetch(`${API_URL}/items/batch-markup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, percent })
    }).then((r) => handleResponse<void>(r, "Не удалось применить наценку к выбранным позициям")),

  deleteItems: (ids: string[]) =>
    fetch(`${API_URL}/items/batch-delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids })
    }).then((r) => handleResponse<void>(r, "Не удалось удалить выбранные позиции")),

  batchAssignContractor: (ids: string[], contractorId: string | null) =>
    fetch(`${API_URL}/items/batch-contractor`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, contractor_id: contractorId })
    }).then((r) =>
      handleResponse<void>(r, "Не удалось назначить подрядчика на выбранные позиции")
    ),

  updateItemProgress: (itemId: string, completedQuantity: number) =>
    fetch(`${API_URL}/items/${itemId}/progress`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed_quantity: completedQuantity })
    }).then((r) => handleResponse<void>(r, "Не удалось обновить прогресс")),

  getItemProgressLogs: (itemId: string) =>
    fetch(`${API_URL}/items/${itemId}/progress-logs`).then((r) =>
      handleResponse<ProgressEntry[]>(r, "Ошибка загрузки этапов выполнения")
    ),

  addItemProgressEntry: (itemId: string, workDate: string, quantity: number, note: string) =>
    fetch(`${API_URL}/items/${itemId}/progress-logs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ work_date: workDate, quantity, note })
    }).then((r) =>
      handleResponse<{ entry: ProgressEntry; completed_quantity: number }>(
        r,
        "Не удалось записать этап выполнения"
      )
    ),

  deleteItemProgressEntry: (logId: string) =>
    fetch(`${API_URL}/progress-logs/${logId}`, { method: "DELETE" }).then((r) =>
      handleResponse<{ item_id: string; completed_quantity: number }>(
        r,
        "Не удалось удалить этап"
      )
    ),

  setItemClosed: (itemId: string, isClosed: boolean, closedDate?: string | null) =>
    fetch(`${API_URL}/items/${itemId}/close`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_closed: isClosed, closed_date: closedDate ?? null })
    }).then((r) => handleResponse<void>(r, "Не удалось изменить статус завершения")),

  // --- График работ (диаграмма Ганта) ---
  updateItemSchedule: (
    itemId: string,
    payload: {
      start_date?: string | null
      end_date?: string | null
      duration_days?: number | null
      workers_count?: number
      schedule_order?: number | null
      is_milestone?: boolean
    }
  ) =>
    fetch(`${API_URL}/items/${itemId}/schedule`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then((r) => handleResponse<Item>(r, "Не удалось обновить сроки работы")),

  autoCalculateSchedule: (projectId: string, startDate: string) =>
    fetch(`${API_URL}/projects/${projectId}/schedule/auto-calculate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ start_date: startDate })
    }).then((r) => handleResponse<Project>(r, "Ошибка авторасчёта графика работ")),

  listItemDependencies: (projectId: string) =>
    fetch(`${API_URL}/projects/${projectId}/dependencies`).then((r) =>
      handleResponse<ItemDependency[]>(r, "Ошибка загрузки связей графика")
    ),

  createItemDependency: (
    projectId: string,
    payload: {
      predecessor_id: string
      successor_id: string
      dependency_type?: "FS" | "SS"
      lag_days?: number
    }
  ) =>
    fetch(`${API_URL}/projects/${projectId}/dependencies`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then((r) => handleResponse<ItemDependency>(r, "Не удалось создать связь между работами")),

  deleteItemDependency: (depId: string) =>
    fetch(`${API_URL}/dependencies/${depId}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить связь")
    ),

      // --- Акты КС-2 и КС-3 ---
  listActs: (projectId: string, targetType = "") =>
    fetch(
      `${API_URL}/projects/${projectId}/acts${targetType ? `?target_type=${targetType}` : ""}`
    ).then((r) => handleResponse<Act[]>(r, "Ошибка загрузки списка актов")),

  getActById: (actId: string) =>
    fetch(`${API_URL}/acts/${actId}`).then((r) =>
      handleResponse<Act>(r, "Не удалось загрузить акт")
    ),

  listActCandidates: (
    projectId: string,
    params: {
      target_type: "client" | "contractor"
      contractor_id?: string
      period_from: string
      period_to: string
    }
  ) => {
    const qs = new URLSearchParams({
      target_type: params.target_type,
      period_from: params.period_from,
      period_to: params.period_to
    })
    if (params.contractor_id) {
      qs.set("contractor_id", params.contractor_id)
    }
    return fetch(`${API_URL}/projects/${projectId}/acts/candidates?${qs.toString()}`).then(
      (r) => handleResponse<ActCandidate[]>(r, "Ошибка подбора позиций для акта")
    )
  },

  createAct: (
    projectId: string,
    payload: {
      act_number: string
      act_date: string
      period_from: string
      period_to: string
      target_type: "client" | "contractor"
      contractor_id?: string | null
      vat_rate: number
      note: string
      items: Array<{
        item_id: string
        estimate_number: string
        item_type: string
        description: string
        unit: string
        quantity: number
        unit_price: number
      }>
    }
  ) =>
    fetch(`${API_URL}/projects/${projectId}/acts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then((r) => handleResponse<Act>(r, "Не удалось сформировать акт")),

  removeActItem: (actId: string, actItemId: string) =>
    fetch(`${API_URL}/acts/${actId}/items/${actItemId}`, { method: "DELETE" }).then((r) =>
      handleResponse<Act>(r, "Не удалось убрать позицию из акта")
    ),

  updateActItemQuantity: (actId: string, actItemId: string, quantity: number) =>
    fetch(`${API_URL}/acts/${actId}/items/${actItemId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity })
    }).then((r) => handleResponse<Act>(r, "Не удалось обновить объём в акте")),

  updateActStatus: (actId: string, status: "draft" | "signed") =>
    fetch(`${API_URL}/acts/${actId}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    }).then((r) => handleResponse<void>(r, "Не удалось изменить статус акта")),

  deleteAct: (actId: string) =>
    fetch(`${API_URL}/acts/${actId}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить акт")
    ),

      // --- Снабжение и склад ---
  getProjectSupplyOverview: (projectId: string) =>
    fetch(`${API_URL}/projects/${projectId}/supply/overview`).then((r) =>
      handleResponse<SupplyItemOverview[]>(r, "Ошибка загрузки ведомости снабжения")
    ),

  listSupplyRequests: (projectId: string) =>
    fetch(`${API_URL}/projects/${projectId}/supply/requests`).then((r) =>
      handleResponse<SupplyRequest[]>(r, "Ошибка загрузки заявок на закупку")
    ),

  createSupplyRequest: (
    projectId: string,
    payload: {
      item_id: string
      supplier_name: string
      needed_by_date?: string | null
      ordered_qty: number
      fact_unit_price: number
      status?: string
      note?: string
    }
  ) =>
    fetch(`${API_URL}/projects/${projectId}/supply/requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then((r) => handleResponse<SupplyRequest>(r, "Не удалось создать заявку на закупку")),

  updateSupplyRequestStatus: (reqId: string, status: string) =>
    fetch(`${API_URL}/supply/requests/${reqId}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    }).then((r) => handleResponse<void>(r, "Не удалось обновить статус заявки")),

  deleteSupplyRequest: (reqId: string) =>
    fetch(`${API_URL}/supply/requests/${reqId}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить заявку")
    ),

  listSupplyDeliveries: (projectId: string, itemId?: string) =>
    fetch(
      `${API_URL}/projects/${projectId}/supply/deliveries${itemId ? `?item_id=${itemId}` : ""}`
    ).then((r) => handleResponse<SupplyDelivery[]>(r, "Ошибка загрузки поставок")),

  createSupplyDelivery: (
    projectId: string,
    payload: {
      item_id: string
      request_id?: string | null
      delivery_date: string
      doc_number: string
      supplier_name: string
      quantity: number
      unit_price: number
      note?: string
    }
  ) =>
    fetch(`${API_URL}/projects/${projectId}/supply/deliveries`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then((r) => handleResponse<SupplyDelivery>(r, "Не удалось оприходовать поставку")),

  deleteSupplyDelivery: (delId: string) =>
    fetch(`${API_URL}/supply/deliveries/${delId}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить поставку")
    ),

      // --- CRM-воронка, комиссии, гарантия и задачи ---
  createLeadProject: (payload: Partial<Project>) =>
    fetch(`${API_URL}/projects/lead`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then((r) => handleResponse<Project>(r, "Не удалось создать заявку")),

  updateProjectCRM: (projectId: string, payload: Partial<Project>) =>
    fetch(`${API_URL}/projects/${projectId}/crm`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then((r) => handleResponse<Project>(r, "Не удалось обновить карточку объекта")),

  transitionProjectStage: (
    projectId: string,
    payload: {
      to_stage: string
      reason?: string
      author_name?: string
      warranty_start?: string | null
      warranty_months?: number
    }
  ) =>
    fetch(`${API_URL}/projects/${projectId}/stage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then((r) => handleResponse<Project>(r, "Не удалось перевести объект на новый этап")),

  listProjectStageLogs: (projectId: string) =>
    fetch(`${API_URL}/projects/${projectId}/stage-logs`).then((r) =>
      handleResponse<ProjectStageLog[]>(r, "Ошибка загрузки истории переходов")
    ),

  listProjectTasks: (projectId: string) =>
    fetch(`${API_URL}/projects/${projectId}/tasks`).then((r) =>
      handleResponse<ProjectTask[]>(r, "Ошибка загрузки задач проекта")
    ),

  createProjectTask: (projectId: string, payload: Partial<ProjectTask>) =>
    fetch(`${API_URL}/projects/${projectId}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then((r) => handleResponse<ProjectTask>(r, "Не удалось создать задачу")),

  updateProjectTask: (taskId: string, payload: Partial<ProjectTask>) =>
    fetch(`${API_URL}/tasks/${taskId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then((r) => handleResponse<ProjectTask>(r, "Не удалось обновить задачу")),

  deleteProjectTask: (taskId: string) =>
    fetch(`${API_URL}/tasks/${taskId}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить задачу")
    ),

  generateTasksFromSchedule: (projectId: string) =>
    fetch(`${API_URL}/projects/${projectId}/tasks/generate-from-schedule`, {
      method: "POST"
    }).then((r) => handleResponse<{ created: number }>(r, "Ошибка генерации задач из графика")),

      listProjectFiles: (projectId: string) =>
    fetch(`${API_URL}/projects/${projectId}/files`).then((r) =>
      handleResponse<ProjectFile[]>(r, "Ошибка загрузки списка файлов")
    ),

  uploadProjectFiles: (
    projectId: string,
    files: File[],
    meta: { stage: string; category: string; comment: string }
  ) => {
    const formData = new FormData()
    files.forEach((f) => formData.append("files", f))
    formData.append("stage", meta.stage)
    formData.append("category", meta.category)
    formData.append("comment", meta.comment)

    return fetch(`${API_URL}/projects/${projectId}/files`, {
      method: "POST",
      body: formData
    }).then((r) => handleResponse<ProjectFile[]>(r, "Не удалось загрузить файлы"))
  },

  getProjectFileUrl: (fileId: string) => `${API_URL}/files/${fileId}`,

  deleteProjectFile: (fileId: string) =>
    fetch(`${API_URL}/files/${fileId}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить файл")
    ),

  importExcelIntoProject: (projectId: string, file: File) => {
    const formData = new FormData()
    formData.append("file", file)
    return fetch(`${API_URL}/projects/${projectId}/import-excel`, {
      method: "POST",
      body: formData
    }).then((r) => handleResponse<Project>(r, "Ошибка импорта Excel-сметы в объект"))
  },

}


