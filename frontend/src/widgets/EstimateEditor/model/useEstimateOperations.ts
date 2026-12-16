import { useCallback, useState } from "react";
import { estimateApi } from "../../../api/estimateApi";
import type { CatalogItem, Item, Project } from "../../../types/estimate";

interface UseEstimateOperationsParams {
  project: Project;
  onProjectChange: React.Dispatch<React.SetStateAction<Project | null>>;
  setExpandedWorkIds: React.Dispatch<
    React.SetStateAction<Record<string, boolean>>
  >;
  setError: (msg: string | null) => void;
}

export function useEstimateOperations({
  project,
  onProjectChange,
  setExpandedWorkIds,
  setError,
}: UseEstimateOperationsParams) {
  const [draggedSectionIdx, setDraggedSectionIdx] = useState<number | null>(
    null,
  );
  const [catalogContext, setCatalogContext] = useState<{
    sectionId: string;
    parentWorkId?: string | null;
  } | null>(null);

  const handleVatChange = async (newRate: number) => {
    onProjectChange((prev) => (prev ? { ...prev, vat_rate: newRate } : prev));
    try {
      await estimateApi.updateProjectVat(project.id, newRate);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleStatusChange = async (nextStatus: "draft" | "in_progress") => {
    try {
      await estimateApi.updateProjectStatus(project.id, nextStatus);
      onProjectChange((prev) =>
        prev ? { ...prev, status: nextStatus } : prev,
      );
    } catch (err: any) {
      setError(err?.message || "Не удалось сохранить статус проекта");
    }
  };

  const handleItemChange = useCallback(
    async (updatedItem: Item) => {
      onProjectChange((prev) => {
        if (!prev?.sections) return prev;
        return {
          ...prev,
          sections: prev.sections.map((sec) => {
            if (sec.id !== updatedItem.section_id) return sec;
            return {
              ...sec,
              items: (sec.items || []).map((it) => {
                if (it.id === updatedItem.id) return updatedItem;
                if (!updatedItem.parent_id && it.parent_id === updatedItem.id) {
                  return { ...it, contractor_id: updatedItem.contractor_id };
                }
                return it;
              }),
            };
          }),
        };
      });

      try {
        await estimateApi.updateItem(updatedItem);
      } catch (err: any) {
        setError(err.message);
      }
    },
    [onProjectChange, setError],
  );

  const handleBatchMarkup = useCallback(
    async (itemIds: string[], percent: number) => {
      try {
        await estimateApi.applyItemsMarkup(itemIds, percent);
        const idSet = new Set(itemIds);
        const factor = 1 + percent / 100;

        onProjectChange((prev) => {
          if (!prev?.sections) return prev;
          return {
            ...prev,
            sections: prev.sections.map((sec) => {
              const items = sec.items || [];
              return {
                ...sec,
                items: items.map((item) => {
                  const hasChildren = items.some(
                    (c) => c.parent_id === item.id,
                  );
                  if (!idSet.has(item.id) || hasChildren) return item;
                  const newUnit =
                    Math.round(item.cost_unit_price * factor * 100) / 100;
                  return {
                    ...item,
                    unit_price: newUnit,
                    total_cost: Math.round(item.quantity * newUnit * 100) / 100,
                  };
                }),
              };
            }),
          };
        });
      } catch (err: any) {
        setError(err.message);
      }
    },
    [onProjectChange, setError],
  );

  const handleBatchDelete = useCallback(
    async (itemIds: string[]) => {
      try {
        await estimateApi.deleteItems(itemIds);
        const idSet = new Set(itemIds);

        onProjectChange((prev) => {
          if (!prev?.sections) return prev;
          return {
            ...prev,
            sections: prev.sections.map((sec) => ({
              ...sec,
              items: (sec.items || []).filter(
                (item) =>
                  !idSet.has(item.id) &&
                  (!item.parent_id || !idSet.has(item.parent_id)),
              ),
            })),
          };
        });
      } catch (err: any) {
        setError(err.message);
      }
    },
    [onProjectChange, setError],
  );

  const handleBatchAssignContractor = useCallback(
    async (itemIds: string[], contractorId: string | null) => {
      try {
        await estimateApi.batchAssignContractor(itemIds, contractorId);
        const idSet = new Set(itemIds);

        onProjectChange((prev) => {
          if (!prev?.sections) return prev;
          return {
            ...prev,
            sections: prev.sections.map((sec) => ({
              ...sec,
              items: (sec.items || []).map((it) =>
                idSet.has(it.id) ? { ...it, contractor_id: contractorId } : it,
              ),
            })),
          };
        });
      } catch (err: any) {
        setError(err.message);
      }
    },
    [onProjectChange, setError],
  );

  const handleApplyGlobalMarkup = async (globalMarkup: string) => {
    const percent = Number(globalMarkup.replace(",", "."));
    if (isNaN(percent) || percent < -100) {
      setError("Введите корректный процент наценки");
      return;
    }
    try {
      const updatedProject = await estimateApi.applyProjectMarkup(
        project.id,
        percent,
      );
      onProjectChange(updatedProject);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteItem = useCallback(
    async (itemId: string) => {
      try {
        await estimateApi.deleteItem(itemId);
        onProjectChange((prev) => {
          if (!prev?.sections) return prev;
          return {
            ...prev,
            sections: prev.sections.map((sec) => ({
              ...sec,
              items: (sec.items || []).filter((item) => item.id !== itemId),
            })),
          };
        });
      } catch (err: any) {
        setError(err.message);
      }
    },
    [onProjectChange, setError],
  );

  const handleAddSubItem = useCallback(
    async (workItem: Item) => {
      try {
        const newSub = await estimateApi.addSubItem(
          workItem.id,
          workItem.section_id,
        );
        onProjectChange((prev) => {
          if (!prev?.sections) return prev;
          return {
            ...prev,
            sections: prev.sections.map((sec) => {
              if (sec.id !== workItem.section_id) return sec;
              const items = [...(sec.items || [])];
              let insertIdx = items.findIndex((i) => i.id === workItem.id) + 1;
              while (
                insertIdx < items.length &&
                items[insertIdx].parent_id === workItem.id
              ) {
                insertIdx++;
              }
              items.splice(insertIdx, 0, newSub);
              return { ...sec, items };
            }),
          };
        });
        setExpandedWorkIds((prev) => ({ ...prev, [workItem.id]: true }));
      } catch (err: any) {
        setError(err.message);
      }
    },
    [onProjectChange, setExpandedWorkIds, setError],
  );

  const handleAddItem = useCallback(
    async (sectionId: string) => {
      try {
        const newItem = await estimateApi.addItem(sectionId);
        onProjectChange((prev) => {
          if (!prev?.sections) return prev;
          return {
            ...prev,
            sections: prev.sections.map((sec) =>
              sec.id === sectionId
                ? { ...sec, items: [...(sec.items || []), newItem] }
                : sec,
            ),
          };
        });
      } catch (err: any) {
        setError(err.message);
      }
    },
    [onProjectChange, setError],
  );

  const handleDuplicateItem = useCallback(
    async (itemId: string) => {
      try {
        const clonedItems = await estimateApi.duplicateItem(itemId);
        if (!clonedItems || clonedItems.length === 0) return;
        const targetSecId = clonedItems[0].section_id;

        onProjectChange((prev) => {
          if (!prev?.sections) return prev;
          return {
            ...prev,
            sections: prev.sections.map((sec) => {
              if (sec.id !== targetSecId) return sec;
              const items = [...(sec.items || [])];
              let insertIdx = items.findIndex((i) => i.id === itemId) + 1;
              while (
                insertIdx < items.length &&
                items[insertIdx].parent_id === itemId
              ) {
                insertIdx++;
              }
              items.splice(insertIdx, 0, ...clonedItems);
              return { ...sec, items };
            }),
          };
        });
      } catch (err: any) {
        setError(err.message);
      }
    },
    [onProjectChange, setError],
  );

  const handleReorderItems = useCallback(
    async (sectionId: string, finalItems: Item[], refreshGrid: () => void) => {
      onProjectChange((prev) => {
        if (!prev?.sections) return prev;
        return {
          ...prev,
          sections: prev.sections.map((sec) =>
            sec.id === sectionId ? { ...sec, items: finalItems } : sec,
          ),
        };
      });
      refreshGrid();

      try {
        await estimateApi.reorderItems(
          sectionId,
          finalItems.map((i) => i.id),
        );
      } catch (err: any) {
        setError(err.message);
      }
    },
    [onProjectChange, setError],
  );

  const handleAddSection = async () => {
    const name = window.prompt("Введите название нового раздела:");
    if (!name || !name.trim()) return;

    try {
      const newSec = await estimateApi.addSection(project.id, name.trim());
      onProjectChange((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          sections: [...(prev.sections || []), { ...newSec, items: [] }],
        };
      });
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRenameSection = useCallback(
    async (sectionId: string, trimmed: string) => {
      try {
        await estimateApi.renameSection(sectionId, trimmed);
        onProjectChange((prev) => {
          if (!prev?.sections) return prev;
          return {
            ...prev,
            sections: prev.sections.map((sec) =>
              sec.id === sectionId ? { ...sec, name: trimmed } : sec,
            ),
          };
        });
      } catch (err: any) {
        setError(err.message);
      }
    },
    [onProjectChange, setError],
  );

  const handleDeleteSection = useCallback(
    async (sectionId: string, sectionName: string) => {
      if (!window.confirm(`Удалить раздел "${sectionName}" и все его позиции?`))
        return;

      try {
        await estimateApi.deleteSection(sectionId);
        onProjectChange((prev) => {
          if (!prev?.sections) return prev;
          return {
            ...prev,
            sections: prev.sections.filter((sec) => sec.id !== sectionId),
          };
        });
      } catch (err: any) {
        setError(err.message);
      }
    },
    [onProjectChange, setError],
  );

  const handleDuplicateSection = useCallback(
    async (sectionId: string) => {
      try {
        const clonedSec = await estimateApi.duplicateSection(sectionId);
        onProjectChange((prev) => {
          if (!prev) return prev;
          return { ...prev, sections: [...(prev.sections || []), clonedSec] };
        });
      } catch (err: any) {
        setError(err.message);
      }
    },
    [onProjectChange, setError],
  );

  const handleSectionDrop = async (targetIdx: number) => {
    if (
      draggedSectionIdx === null ||
      draggedSectionIdx === targetIdx ||
      !project.sections
    ) {
      setDraggedSectionIdx(null);
      return;
    }

    const updatedSections = [...project.sections];
    const [moved] = updatedSections.splice(draggedSectionIdx, 1);
    updatedSections.splice(targetIdx, 0, moved);

    setDraggedSectionIdx(null);
    onProjectChange({ ...project, sections: updatedSections });

    try {
      await estimateApi.reorderSections(
        project.id,
        updatedSections.map((s) => s.id),
      );
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSaveToCatalog = useCallback(
    async (itemId: string) => {
      try {
        const saved = await estimateApi.saveItemToCatalog(itemId);
        alert(`Сохранено в справочник: «${saved.description}»`);
      } catch (err: any) {
        setError(err.message);
      }
    },
    [setError],
  );

  const handleInsertFromCatalog = async (catalogItem: CatalogItem) => {
    if (!catalogContext) return;
    const targetParentId =
      catalogItem.type === "Работа"
        ? null
        : (catalogContext.parentWorkId ?? null);

    const createdItems = await estimateApi.insertFromCatalog(
      catalogContext.sectionId,
      catalogItem.id,
      targetParentId,
    );
    if (!createdItems || createdItems.length === 0) return;

    onProjectChange((prev) => {
      if (!prev?.sections) return prev;
      return {
        ...prev,
        sections: prev.sections.map((sec) =>
          sec.id === catalogContext.sectionId
            ? { ...sec, items: [...(sec.items || []), ...createdItems] }
            : sec,
        ),
      };
    });
    if (targetParentId) {
      setExpandedWorkIds((prev) => ({ ...prev, [targetParentId]: true }));
    }
  };

  return {
    draggedSectionIdx,
    setDraggedSectionIdx,
    catalogContext,
    setCatalogContext,
    handleVatChange,
    handleStatusChange,
    handleItemChange,
    handleBatchMarkup,
    handleBatchDelete,
    handleBatchAssignContractor,
    handleApplyGlobalMarkup,
    handleDeleteItem,
    handleAddSubItem,
    handleAddItem,
    handleDuplicateItem,
    handleReorderItems,
    handleAddSection,
    handleRenameSection,
    handleDeleteSection,
    handleDuplicateSection,
    handleSectionDrop,
    handleSaveToCatalog,
    handleInsertFromCatalog,
  };
}
