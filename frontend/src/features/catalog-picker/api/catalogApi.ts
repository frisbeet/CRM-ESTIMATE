import { API_URL, handleResponse } from "../../../shared/api/baseApi";
import type { CatalogItem, Item } from "../../../types/estimate";

export const catalogApi = {
  getCatalog: (q = "") =>
    fetch(`${API_URL}/catalog?q=${encodeURIComponent(q)}`).then((r) =>
      handleResponse<CatalogItem[]>(r, "Ошибка загрузки справочника"),
    ),

  saveItemToCatalog: (itemId: string) =>
    fetch(`${API_URL}/items/${itemId}/save-to-catalog`, {
      method: "POST",
    }).then((r) =>
      handleResponse<CatalogItem>(r, "Не удалось сохранить в справочник"),
    ),

  deleteCatalogItem: (catalogId: string) =>
    fetch(`${API_URL}/catalog/${catalogId}`, { method: "DELETE" }).then((r) =>
      handleResponse<void>(r, "Не удалось удалить из справочника"),
    ),

  insertFromCatalog: (
    sectionId: string,
    catalogId: string,
    parentId?: string | null,
  ) =>
    fetch(`${API_URL}/sections/${sectionId}/insert-from-catalog`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        catalog_id: catalogId,
        parent_id: parentId ?? null,
      }),
    }).then((r) =>
      handleResponse<Item[]>(r, "Не удалось вставить из справочника"),
    ),
};
