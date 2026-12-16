import { useEffect, useMemo, useRef, useState } from "react";
import type { AgGridReact } from "ag-grid-react";
import type { Item } from "../../../types/estimate";
import { enrichSectionItems } from "../../../utils/estimateCalculations";

interface UseSectionGridLogicParams {
  items: Item[];
  searchQuery: string;
  typeFilter: string;
  expandedWorkIds: Record<string, boolean>;
}

export function useSectionGridLogic({
  items,
  searchQuery,
  typeFilter,
  expandedWorkIds,
}: UseSectionGridLogicParams) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const gridRef = useRef<AgGridReact<any> | null>(null);
  const isSyncingSelection = useRef(false);
  const selectedIdsRef = useRef<string[]>([]);
  selectedIdsRef.current = selectedIds;

  const enrichedItems = useMemo(() => enrichSectionItems(items || []), [items]);

  const isFiltering = searchQuery.trim() !== "" || typeFilter !== "ALL";

  const visibleItems = useMemo(() => {
    if (!isFiltering) {
      return enrichedItems.filter(
        (item) => !item.parent_id || !!expandedWorkIds[item.parent_id],
      );
    }

    const q = searchQuery.trim().toLowerCase();
    const matchesSelf = (item: Item) => {
      const itemType = !item.parent_id ? "Работа" : item.type || "Материал";
      const typeOk = typeFilter === "ALL" || itemType === typeFilter;
      const textOk = !q || item.description.toLowerCase().includes(q);
      return typeOk && textOk;
    };

    const matchedIds = new Set<string>();
    for (const item of enrichedItems) {
      if (matchesSelf(item)) {
        matchedIds.add(item.id);
        if (item.parent_id) {
          matchedIds.add(item.parent_id);
        } else if (typeFilter === "ALL") {
          enrichedItems
            .filter((c) => c.parent_id === item.id)
            .forEach((c) => matchedIds.add(c.id));
        }
      }
    }

    return enrichedItems.filter((item) => matchedIds.has(item.id));
  }, [enrichedItems, expandedWorkIds, isFiltering, searchQuery, typeFilter]);

  const parentWorkIds = useMemo(
    () =>
      enrichedItems
        .filter((i) => !i.parent_id && i._hasChildren)
        .map((i) => i.id),
    [enrichedItems],
  );

  const areAllWorksExpanded =
    parentWorkIds.length > 0 &&
    parentWorkIds.every((id) => !!expandedWorkIds[id]);

  const { sectionCost, sectionTotal, rowNumWidth } = useMemo(() => {
    const works = enrichedItems.filter((i) => !i.parent_id);
    const total = works.reduce((sum, item) => sum + (item.total_cost || 0), 0);
    const cost = works.reduce((sum, item) => sum + (item.cost_total || 0), 0);

    const maxNumLen = visibleItems.reduce((max, item) => {
      if (!item.parent_id) {
        const idx = works.findIndex((w) => w.id === item.id) + 1;
        return Math.max(max, String(idx).length);
      }
      const workIdx = works.findIndex((w) => w.id === item.parent_id) + 1;
      const subs = enrichedItems.filter((i) => i.parent_id === item.parent_id);
      const subIdx = subs.findIndex((s) => s.id === item.id) + 1;
      return Math.max(max, `${workIdx}.${subIdx}`.length);
    }, 2);

    return {
      sectionCost: cost,
      sectionTotal: total,
      rowNumWidth: Math.max(85, 65 + maxNumLen * 8),
    };
  }, [enrichedItems, visibleItems]);

  useEffect(() => {
    const api = gridRef.current?.api;
    if (!api) return;
    const currentSet = new Set(selectedIdsRef.current);
    isSyncingSelection.current = true;
    api.forEachNode((node) => {
      const shouldSelect = Boolean(node.data && currentSet.has(node.data.id));
      if (node.isSelected() !== shouldSelect) {
        node.setSelected(shouldSelect);
      }
    });
    isSyncingSelection.current = false;
  }, [visibleItems]);

  const handleSelectionChanged = () => {
    if (isSyncingSelection.current) return;
    const api = gridRef.current?.api;
    if (!api) return;

    const directlySelected = new Set<string>(
      api.getSelectedRows().map((r: Item) => r.id),
    );
    const prevSet = new Set(selectedIdsRef.current);
    const finalSet = new Set(directlySelected);

    for (const item of enrichedItems) {
      if (!item.parent_id) {
        const wasSelected = prevSet.has(item.id);
        const isNowSelected = directlySelected.has(item.id);
        if (!wasSelected && isNowSelected) {
          enrichedItems
            .filter((c) => c.parent_id === item.id)
            .forEach((c) => finalSet.add(c.id));
        } else if (wasSelected && !isNowSelected) {
          enrichedItems
            .filter((c) => c.parent_id === item.id)
            .forEach((c) => finalSet.delete(c.id));
        }
      }
    }

    isSyncingSelection.current = true;
    api.forEachNode((node) => {
      const shouldSelect = Boolean(node.data && finalSet.has(node.data.id));
      if (node.isSelected() !== shouldSelect) {
        node.setSelected(shouldSelect);
      }
    });
    isSyncingSelection.current = false;

    setSelectedIds(Array.from(finalSet));
  };

  const clearSelection = () => {
    setSelectedIds([]);
    gridRef.current?.api?.deselectAll();
  };

  return {
    gridRef,
    selectedIds,
    isFiltering,
    visibleItems,
    parentWorkIds,
    areAllWorksExpanded,
    sectionCost,
    sectionTotal,
    rowNumWidth,
    handleSelectionChanged,
    clearSelection,
  };
}
