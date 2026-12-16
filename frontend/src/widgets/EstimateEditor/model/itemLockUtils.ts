import type { EnrichedItem } from "../../../types/estimate";

export function hasOwnOrChildProgress(item?: EnrichedItem): boolean {
  if (!item) return false;
  if ((Number(item.completed_quantity) || 0) > 0 || Boolean(item.is_closed))
    return true;
  if (!item.parent_id && item._sectionItems) {
    return item._sectionItems.some(
      (ch) =>
        ch.parent_id === item.id &&
        ((Number(ch.completed_quantity) || 0) > 0 || Boolean(ch.is_closed)),
    );
  }
  return false;
}

export function isItemRowLocked(
  item: EnrichedItem | undefined,
  isProjectLocked: boolean,
): boolean {
  return isProjectLocked || hasOwnOrChildProgress(item);
}

export function getItemLockMessage(
  item: EnrichedItem | undefined,
  isProjectLocked: boolean,
): string | null {
  if (isProjectLocked) {
    return "Смета находится в статусе «В работе». Чтобы редактировать смету, переключите статус на «В разработке».";
  }
  if (hasOwnOrChildProgress(item)) {
    return "Нельзя редактировать позицию, по которой уже зафиксирован прогресс. Сначала удалите этапы выполнения.";
  }
  return null;
}
