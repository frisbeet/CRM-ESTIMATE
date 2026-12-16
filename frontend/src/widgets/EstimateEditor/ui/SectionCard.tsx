import { useMemo } from "react";
import { AgGridReact } from "ag-grid-react";
import type { Contractor, Item, Section } from "../../../types/estimate";
import { createItemColumns } from "./itemColumns";
import { SectionBulkActionsBar } from "../../../features/estimate-bulk-actions/ui/SectionBulkActionsBar";
import { useSectionGridLogic } from "../model/useSectionGridLogic";
import { SectionCardHeader } from "./SectionCardHeader";

interface SectionCardProps {
  section: Section;
  sectionIndex: number;
  searchQuery: string;
  typeFilter: string;
  isCollapsed: boolean;
  isDragged: boolean;
  isProjectLocked: boolean;
  contractors: Contractor[];
  expandedWorkIds: Record<string, boolean>;
  onToggleCollapse: (sectionId: string) => void;
  onToggleExpand: (workId: string) => void;
  onToggleAllWorks: (workIds: string[], expand: boolean) => void;
  onDragStart: (idx: number) => void;
  onDrop: (idx: number) => void;
  onRenameSection: (sectionId: string, newName: string) => void;
  onDuplicateSection: (sectionId: string) => void;
  onDeleteSection: (sectionId: string, sectionName: string) => void;
  onAddItem: (sectionId: string) => void;
  onAddSubItem: (workItem: Item) => void;
  onDuplicateItem: (itemId: string) => void;
  onItemChange: (item: Item) => void;
  onDeleteItem: (itemId: string) => void;
  onBatchMarkup: (itemIds: string[], percent: number) => Promise<void>;
  onBatchDelete: (itemIds: string[]) => Promise<void>;
  onBatchAssignContractor: (
    itemIds: string[],
    contractorId: string | null,
  ) => Promise<void>;
  onReorderItems: (
    sectionId: string,
    newOrder: Item[],
    refreshGrid: () => void,
  ) => void;
  onSaveToCatalog: (itemId: string) => void;
  onOpenCatalogForItem: (item: Item) => void;
  onOpenCatalogForSection: (sectionId: string) => void;
  onQuickCreateContractor: (targetItem: Item) => void;
  onEditContractor: (contractor: Contractor) => void;
  onLockedAttempt: (message: string) => void;
}

export function SectionCard({
  section,
  sectionIndex,
  searchQuery,
  typeFilter,
  isCollapsed,
  isDragged,
  isProjectLocked,
  contractors,
  expandedWorkIds,
  onToggleCollapse,
  onToggleExpand,
  onToggleAllWorks,
  onDragStart,
  onDrop,
  onRenameSection,
  onDuplicateSection,
  onDeleteSection,
  onAddItem,
  onAddSubItem,
  onDuplicateItem,
  onItemChange,
  onDeleteItem,
  onBatchMarkup,
  onBatchDelete,
  onBatchAssignContractor,
  onReorderItems,
  onSaveToCatalog,
  onOpenCatalogForItem,
  onOpenCatalogForSection,
  onQuickCreateContractor,
  onEditContractor,
  onLockedAttempt,
}: SectionCardProps) {
  const {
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
  } = useSectionGridLogic({
    items: section.items || [],
    searchQuery,
    typeFilter,
    expandedWorkIds,
  });

  const effectiveCollapsed = isFiltering ? false : isCollapsed;

  const columnDefs = useMemo(
    () =>
      createItemColumns({
        rowNumWidth,
        expandedWorkIds,
        contractors,
        isProjectLocked,
        onToggleExpand,
        onItemChange,
        onAddSubItem,
        onDeleteItem,
        onDuplicateItem,
        onSaveToCatalog,
        onOpenCatalogForItem,
        onQuickCreateContractor,
        onEditContractor,
        onLockedAttempt,
      }),
    [
      rowNumWidth,
      expandedWorkIds,
      contractors,
      isProjectLocked,
      onToggleExpand,
      onItemChange,
      onAddSubItem,
      onDeleteItem,
      onDuplicateItem,
      onSaveToCatalog,
      onOpenCatalogForItem,
      onQuickCreateContractor,
      onEditContractor,
      onLockedAttempt,
    ],
  );

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={() => {
        if (!isProjectLocked) onDrop(sectionIndex);
      }}
      style={{
        marginBottom: 20,
        padding: 12,
        borderRadius: 8,
        border: isDragged ? "2px dashed #2563eb" : "1px solid #e2e8f0",
        backgroundColor: "#fff",
      }}
    >
      <SectionCardHeader
        sectionId={section.id}
        sectionName={section.name}
        sectionIndex={sectionIndex}
        itemsCount={section.items?.length || 0}
        effectiveCollapsed={effectiveCollapsed}
        isProjectLocked={isProjectLocked}
        isFiltering={isFiltering}
        parentWorkIds={parentWorkIds}
        areAllWorksExpanded={areAllWorksExpanded}
        sectionCost={sectionCost}
        sectionTotal={sectionTotal}
        onDragStart={() => onDragStart(sectionIndex)}
        onToggleCollapse={onToggleCollapse}
        onToggleAllWorks={onToggleAllWorks}
        onRenameSection={onRenameSection}
        onDuplicateSection={onDuplicateSection}
        onDeleteSection={onDeleteSection}
        onLockedAttempt={onLockedAttempt}
      />

      {!effectiveCollapsed && (
        <>
          {!isProjectLocked && selectedIds.length > 0 && (
            <SectionBulkActionsBar
              selectedCount={selectedIds.length}
              contractors={contractors}
              onApplyMarkup={async (pct) => {
                await onBatchMarkup(selectedIds, pct);
                clearSelection();
              }}
              onAssignContractor={async (contractorId) => {
                await onBatchAssignContractor(selectedIds, contractorId);
                clearSelection();
              }}
              onDeleteSelected={async () => {
                if (
                  !window.confirm(
                    `Удалить выбранные позиции (${selectedIds.length} шт.)?`,
                  )
                )
                  return;
                await onBatchDelete(selectedIds);
                clearSelection();
              }}
            />
          )}

          <div className="ag-theme-alpine" style={{ width: "100%" }}>
            <AgGridReact
              ref={gridRef}
              rowData={visibleItems}
              columnDefs={columnDefs}
              domLayout="autoHeight"
              rowSelection="multiple"
              suppressRowClickSelection={true}
              rowDragManaged={!isProjectLocked}
              icons={{
                rowDrag:
                  '<span style="cursor: grab; font-size: 15px; color: #64748b; font-weight: 700;">⋮⋮</span>',
              }}
              onRowDragEnd={(e) => {
                if (isProjectLocked) return;
                const newOrder: Item[] = [];
                e.api.forEachNode((node) => {
                  if (node.data) newOrder.push(node.data);
                });
                onReorderItems(section.id, newOrder, () =>
                  e.api.refreshCells({ force: true }),
                );
              }}
              onSelectionChanged={(e) => {
                handleSelectionChanged();
                e.api.refreshCells({ columns: ["select"], force: true });
                e.api.refreshHeader();
              }}
              onCellValueChanged={(e) => {
                if (!e.data) return;
                onItemChange(e.data);
              }}
              getRowId={(params) => params.data.id}
            />
          </div>

          {!isProjectLocked && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginTop: 8,
              }}
            >
              <button
                onClick={() => onAddItem(section.id)}
                style={{
                  padding: "6px 14px",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#2563eb",
                  backgroundColor: "#eff6ff",
                  border: "1px solid #bfdbfe",
                  borderRadius: 6,
                  cursor: "pointer",
                }}
              >
                + Добавить работу
              </button>

              <button
                onClick={() => onOpenCatalogForSection(section.id)}
                style={{
                  padding: "6px 14px",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#0f172a",
                  backgroundColor: "#f1f5f9",
                  border: "1px solid #cbd5e1",
                  borderRadius: 6,
                  cursor: "pointer",
                }}
              >
                📚 Из справочника
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
