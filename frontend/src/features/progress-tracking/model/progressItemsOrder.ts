import type { Item } from "../../../types/estimate";

export type ProgressCategoryTab =
  | "works"
  | "materials"
  | "machinery_overhead"
  | "all";

export interface OrderedProgressItem {
  item: Item;
  estimateNumber: string;
  isParentWork: boolean;
  parentWorkTitle?: string;
}

export function matchesProgressTab(
  entry: OrderedProgressItem,
  tab: ProgressCategoryTab,
): boolean {
  if (tab === "all") return true;

  const t = (entry.item.type || "").toLowerCase();
  if (tab === "works") {
    return !entry.item.parent_id;
  }
  if (tab === "materials") {
    return Boolean(entry.item.parent_id) && t === "материал";
  }
  // Вкладка "Механизмы и накладные" (сюда же попадают прочие не-материальные ресурсы)
  return Boolean(entry.item.parent_id) && t !== "материал";
}

export function buildOrderedProgressItems(
  allItems: Item[],
): OrderedProgressItem[] {
  const works = allItems.filter((i) => !i.parent_id);
  const childrenByParent = new Map<string, Item[]>();

  for (const item of allItems) {
    if (item.parent_id) {
      const list = childrenByParent.get(item.parent_id) || [];
      list.push(item);
      childrenByParent.set(item.parent_id, list);
    }
  }

  const estimateNumMap = new Map<string, string>();
  works.forEach((w, wIdx) => {
    const wNum = String(wIdx + 1);
    estimateNumMap.set(w.id, wNum);
    const subs = childrenByParent.get(w.id) || [];
    subs.forEach((s, sIdx) => {
      estimateNumMap.set(s.id, `${wNum}.${sIdx + 1}`);
    });
  });

  const sortedWorks = [...works].sort((a, b) => {
    const aOrder = a.schedule_order ?? null;
    const bOrder = b.schedule_order ?? null;
    if (aOrder !== null && bOrder !== null && aOrder !== bOrder) {
      return aOrder - bOrder;
    }
    const aDate = a.start_date || "";
    const bDate = b.start_date || "";
    if (aDate && bDate && aDate !== bDate) {
      return aDate.localeCompare(bDate);
    }
    return 0;
  });

  const result: OrderedProgressItem[] = [];
  for (const work of sortedWorks) {
    const wNum = estimateNumMap.get(work.id) || "";
    const subs = childrenByParent.get(work.id) || [];

    result.push({
      item: work,
      estimateNumber: wNum,
      isParentWork: subs.length > 0,
    });

    for (const sub of subs) {
      result.push({
        item: sub,
        estimateNumber: estimateNumMap.get(sub.id) || "",
        isParentWork: false,
        parentWorkTitle: `${wNum}. ${work.description}`,
      });
    }
  }

  return result;
}
