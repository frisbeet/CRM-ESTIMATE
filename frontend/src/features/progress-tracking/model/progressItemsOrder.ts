import type { Item } from "../../../types/estimate"

export interface OrderedProgressItem {
  item: Item
  estimateNumber: string
  isParentWork: boolean
}

export function buildOrderedProgressItems(allItems: Item[]): OrderedProgressItem[] {
  const works = allItems.filter((i) => !i.parent_id)
  const childrenByParent = new Map<string, Item[]>()

  for (const item of allItems) {
    if (item.parent_id) {
      const list = childrenByParent.get(item.parent_id) || []
      list.push(item)
      childrenByParent.set(item.parent_id, list)
    }
  }

  // 1. Считаем постоянные сметные номера (1, 1.1, 1.2, 2...) строго по порядку в смете
  const estimateNumMap = new Map<string, string>()
  works.forEach((w, wIdx) => {
    const wNum = String(wIdx + 1)
    estimateNumMap.set(w.id, wNum)
    const subs = childrenByParent.get(w.id) || []
    subs.forEach((s, sIdx) => {
      estimateNumMap.set(s.id, `${wNum}.${sIdx + 1}`)
    })
  })

  // 2. Сортируем работы для отображения: если в будущем появится график работ (start_date / schedule_order),
  // сортируем по нему, иначе — сохраняем исходный порядок сметы
  const sortedWorks = [...works].sort((a, b) => {
    const aOrder = (a as any).schedule_order ?? null
    const bOrder = (b as any).schedule_order ?? null
    if (aOrder !== null && bOrder !== null && aOrder !== bOrder) {
      return aOrder - bOrder
    }
    const aDate = (a as any).start_date || ""
    const bDate = (b as any).start_date || ""
    if (aDate && bDate && aDate !== bDate) {
      return aDate.localeCompare(bDate)
    }
    return 0
  })

  // 3. Собираем итоговый плоский список: каждая работа идёт строго перед своими ресурсами
  const result: OrderedProgressItem[] = []
  for (const work of sortedWorks) {
    const subs = childrenByParent.get(work.id) || []
    result.push({
      item: work,
      estimateNumber: estimateNumMap.get(work.id) || "",
      isParentWork: subs.length > 0
    })

    for (const sub of subs) {
      result.push({
        item: sub,
        estimateNumber: estimateNumMap.get(sub.id) || "",
        isParentWork: false
      })
    }
  }

  return result
}
