import { useCallback, useMemo, useState } from "react";
import type { Section } from "../../../types/estimate";

export function useEstimateTree(sections: Section[]) {
  const [expandedWorkIds, setExpandedWorkIds] = useState<
    Record<string, boolean>
  >({});
  const [collapsedSectionIds, setCollapsedSectionIds] = useState<
    Record<string, boolean>
  >({});

  const toggleWorkExpand = useCallback((workId: string) => {
    setExpandedWorkIds((prev) => ({ ...prev, [workId]: !prev[workId] }));
  }, []);

  const handleToggleSectionWorks = useCallback(
    (workIds: string[], expand: boolean) => {
      setExpandedWorkIds((prev) => {
        const next = { ...prev };
        for (const id of workIds) {
          next[id] = expand;
        }
        return next;
      });
    },
    [],
  );

  const toggleSectionCollapse = useCallback((sectionId: string) => {
    setCollapsedSectionIds((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  }, []);

  const allParentWorkIds = useMemo(() => {
    const ids: string[] = [];
    for (const sec of sections) {
      const items = sec.items || [];
      const parentSet = new Set(
        items.filter((i) => i.parent_id).map((i) => i.parent_id!),
      );
      for (const item of items) {
        if (!item.parent_id && parentSet.has(item.id)) {
          ids.push(item.id);
        }
      }
    }
    return ids;
  }, [sections]);

  const areAllProjectWorksExpanded =
    allParentWorkIds.length > 0 &&
    allParentWorkIds.every((id) => !!expandedWorkIds[id]);

  const handleToggleAllProjectWorks = useCallback(() => {
    const nextExpand = !areAllProjectWorksExpanded;
    const nextWorkIds: Record<string, boolean> = {};
    for (const id of allParentWorkIds) {
      nextWorkIds[id] = nextExpand;
    }
    setExpandedWorkIds(nextWorkIds);

    if (nextExpand) {
      setCollapsedSectionIds({});
    }
  }, [allParentWorkIds, areAllProjectWorksExpanded]);

  return {
    expandedWorkIds,
    setExpandedWorkIds,
    collapsedSectionIds,
    allParentWorkIds,
    areAllProjectWorksExpanded,
    toggleWorkExpand,
    handleToggleSectionWorks,
    toggleSectionCollapse,
    handleToggleAllProjectWorks,
  };
}
