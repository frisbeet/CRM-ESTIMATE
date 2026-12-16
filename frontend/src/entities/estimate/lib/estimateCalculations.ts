import type { EnrichedItem, Item, Section } from "../model/types";

export function enrichSectionItems(items: Item[]): EnrichedItem[] {
  const works = items.filter((i) => !i.parent_id);
  const childrenByParent = new Map<string, Item[]>();

  for (const item of items) {
    if (item.parent_id) {
      const list = childrenByParent.get(item.parent_id) || [];
      list.push(item);
      childrenByParent.set(item.parent_id, list);
    }
  }

  const ordered: Item[] = [];
  for (const work of works) {
    ordered.push(work);
    const subs = childrenByParent.get(work.id) || [];
    ordered.push(...subs);
  }

  return ordered.map((item) => {
    if (!item.parent_id) {
      const children = childrenByParent.get(item.id) || [];
      if (children.length > 0) {
        const sumCost = children.reduce(
          (acc, c) => acc + (c.cost_total || 0),
          0,
        );
        const sumClient = children.reduce(
          (acc, c) => acc + (c.total_cost || 0),
          0,
        );
        return {
          ...item,
          cost_total: sumCost,
          total_cost: sumClient,
          _hasChildren: true,
          _sectionItems: ordered,
        };
      }
    }
    return {
      ...item,
      _hasChildren: false,
      _sectionItems: ordered,
    };
  });
}

export function calculateTotals(sections: Section[]) {
  let grandTotal = 0;
  let grandCost = 0;

  for (const sec of sections) {
    const enriched = enrichSectionItems(sec.items || []);
    const works = enriched.filter((i) => !i.parent_id);
    grandTotal += works.reduce((s, i) => s + (i.total_cost || 0), 0);
    grandCost += works.reduce((s, i) => s + (i.cost_total || 0), 0);
  }

  return {
    grandCost,
    grandTotal,
    grandMargin: grandTotal - grandCost,
  };
}
