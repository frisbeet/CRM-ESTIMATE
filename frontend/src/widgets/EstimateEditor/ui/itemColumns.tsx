import { useEffect, useState } from "react";
import type { ColDef } from "ag-grid-community";
import type { Contractor, EnrichedItem, Item } from "../../../types/estimate";
import {
  formatMoney,
  parseStrictNumber,
  POPULAR_UNITS,
  SUBITEM_TYPES,
} from "../../../utils/estimateCalculations";
import { getItemLockMessage, isItemRowLocked } from "../model/itemLockUtils";
import {
  ContractorCell,
  DescriptionCell,
  ItemActionsCell,
} from "./ItemCellRenderers";

interface ItemColumnsHandlers {
  rowNumWidth: number;
  expandedWorkIds: Record<string, boolean>;
  contractors: Contractor[];
  isProjectLocked: boolean;
  onToggleExpand: (workId: string) => void;
  onItemChange: (item: Item) => void;
  onAddSubItem: (workItem: Item) => void;
  onDeleteItem: (itemId: string) => void;
  onDuplicateItem: (itemId: string) => void;
  onSaveToCatalog: (itemId: string) => void;
  onOpenCatalogForItem: (item: Item) => void;
  onQuickCreateContractor: (targetItem: Item) => void;
  onEditContractor: (contractor: Contractor) => void;
  onLockedAttempt: (message: string) => void;
}

const numericEditorParams = { useFormatter: false };

export function createItemColumns({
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
}: ItemColumnsHandlers): ColDef<EnrichedItem>[] {
  const isRowLocked = (item?: EnrichedItem) =>
    isItemRowLocked(item, isProjectLocked);

  const notifyIfLocked = (item?: EnrichedItem) => {
    const msg = getItemLockMessage(item, isProjectLocked);
    if (msg) onLockedAttempt(msg);
  };

  const handleLockedDoubleClick = (params: any) => {
    if (isRowLocked(params.data)) {
      notifyIfLocked(params.data);
    }
  };

  return [
    {
      headerName: "⋮⋮",
      colId: "drag",
      width: 34,
      minWidth: 34,
      maxWidth: 34,
      pinned: "left",
      lockPosition: true,
      suppressMovable: true,
      sortable: false,
      filter: false,
      resizable: false,
      hide: isProjectLocked,
      cellStyle: { padding: "0 4px" },
      rowDrag: (params: any) => !isProjectLocked && !params.data?.parent_id,
    },
    {
      headerName: "",
      colId: "select",
      width: 38,
      minWidth: 38,
      maxWidth: 38,
      pinned: "left",
      lockPosition: true,
      suppressMovable: true,
      sortable: false,
      filter: false,
      resizable: false,
      hide: isProjectLocked,
      cellStyle: {
        padding: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      },
      headerComponent: (params: any) => {
        const [allSelected, setAllSelected] = useState(false);

        useEffect(() => {
          const updateState = () => {
            const total = params.api.getDisplayedRowCount();
            const selected = params.api.getSelectedNodes().length;
            setAllSelected(total > 0 && selected === total);
          };
          updateState();
          params.api.addEventListener("selectionChanged", updateState);
          params.api.addEventListener("modelUpdated", updateState);
          return () => {
            params.api.removeEventListener("selectionChanged", updateState);
            params.api.removeEventListener("modelUpdated", updateState);
          };
        }, [params.api]);

        return (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "100%",
              height: "100%",
            }}
          >
            <input
              type="checkbox"
              checked={allSelected}
              onChange={(e) => {
                if (e.target.checked) {
                  params.api.selectAll();
                } else {
                  params.api.deselectAll();
                }
              }}
              style={{
                width: 16,
                height: 16,
                accentColor: "#2563eb",
                cursor: "pointer",
              }}
              title="Выделить все позиции раздела"
            />
          </div>
        );
      },
      cellRenderer: (params: any) => {
        if (!params.node) return null;
        return (
          <input
            type="checkbox"
            checked={params.node.isSelected()}
            onChange={(e) => {
              params.node.setSelected(e.target.checked);
              params.api.refreshHeader();
            }}
            onClick={(e) => e.stopPropagation()}
            style={{ width: 15, height: 15, cursor: "pointer" }}
          />
        );
      },
    },
    {
      headerName: "№",
      colId: "rowNum",
      width: Math.max(68, rowNumWidth - 15),
      minWidth: 68,
      maxWidth: 110,
      pinned: "left",
      lockPosition: true,
      suppressMovable: true,
      valueGetter: (params: any) => {
        const item: EnrichedItem = params.data;
        if (!item || !item._sectionItems) return "";

        const works = item._sectionItems.filter((i) => !i.parent_id);
        if (!item.parent_id) {
          return String(works.findIndex((w) => w.id === item.id) + 1);
        }

        const workIdx = works.findIndex((w) => w.id === item.parent_id) + 1;
        const subs = item._sectionItems.filter(
          (i) => i.parent_id === item.parent_id,
        );
        const subIdx = subs.findIndex((s) => s.id === item.id) + 1;
        return `${workIdx}.${subIdx}`;
      },
      cellStyle: (params: any) => ({
        color: params.data?.parent_id ? "#64748b" : "#0f172a",
        fontWeight: params.data?.parent_id ? 400 : 700,
      }),
    },
    {
      headerName: "Тип ✎",
      field: "type",
      width: 110,
      editable: (params: any) =>
        Boolean(params.data?.parent_id) && !isRowLocked(params.data),
      onCellDoubleClicked: handleLockedDoubleClick,
      cellEditor: "agSelectCellEditor",
      cellEditorParams: { values: SUBITEM_TYPES },
      valueGetter: (params: any) => {
        if (!params.data?.parent_id) return "Работа";
        return params.data?.type || "Материал";
      },
      cellStyle: (params: any) => ({
        fontWeight: params.data?.parent_id ? 400 : 600,
        color: params.data?.parent_id ? "#475569" : "#0f172a",
      }),
    },
    {
      headerName: "Работы и ресурсы ✎",
      field: "description",
      flex: 3,
      minWidth: 320,
      tooltipField: "description",
      editable: (params: any) => !isRowLocked(params.data),
      onCellDoubleClicked: handleLockedDoubleClick,
      cellRenderer: (params: any) => {
        const item: EnrichedItem = params.data;
        if (!item) return null;
        return (
          <DescriptionCell
            item={item}
            isExpanded={!!expandedWorkIds[item.id]}
            isProjectLocked={isProjectLocked}
            rowLocked={isRowLocked(item)}
            onToggleExpand={onToggleExpand}
            onOpenCatalogForItem={onOpenCatalogForItem}
            onSaveToCatalog={onSaveToCatalog}
          />
        );
      },
    },
    {
      headerName: "Подрядчик ✎",
      field: "contractor_id",
      width: 185,
      minWidth: 160,
      cellRenderer: (params: any) => {
        const item: EnrichedItem = params.data;
        if (!item) return null;
        const isWorkWithChildren =
          !item.parent_id && Boolean(item._hasChildren);
        const allSectionItems: Item[] = item._sectionItems || [];

        return (
          <ContractorCell
            item={item}
            contractors={contractors}
            rowLocked={isRowLocked(item)}
            onNotifyLocked={() => notifyIfLocked(item)}
            onQuickCreateContractor={onQuickCreateContractor}
            onEditContractor={onEditContractor}
            onSelectContractor={(newContractorId) => {
              params.data.contractor_id = newContractorId;
              if (isWorkWithChildren) {
                allSectionItems.forEach((ch) => {
                  if (ch.parent_id === item.id) {
                    ch.contractor_id = newContractorId;
                  }
                });
              }
              params.api.refreshCells({ force: true });
              onItemChange(params.data);
            }}
          />
        );
      },
    },
    {
      headerName: "Кол-во ✎",
      field: "quantity",
      width: 90,
      editable: (params: any) => !isRowLocked(params.data),
      onCellDoubleClicked: handleLockedDoubleClick,
      valueParser: parseStrictNumber,
    },
    {
      headerName: "Ед. изм ✎",
      field: "unit",
      width: 90,
      editable: (params: any) => !isRowLocked(params.data),
      onCellDoubleClicked: handleLockedDoubleClick,
      cellEditor: "agSelectCellEditor",
      cellEditorParams: { values: POPULAR_UNITS },
    },
    {
      headerName: "Себест. (ед.) ✎",
      field: "cost_unit_price",
      width: 125,
      editable: (params: any) =>
        !params.data?._hasChildren && !isRowLocked(params.data),
      onCellDoubleClicked: handleLockedDoubleClick,
      cellEditor: "agNumberCellEditor",
      cellEditorParams: numericEditorParams,
      valueParser: parseStrictNumber,
      valueGetter: (params: any) => {
        const item = params.data;
        if (!item) return 0;
        if (item._hasChildren) {
          const qty = Number(item.quantity) || 0;
          return qty > 0
            ? Math.round(((Number(item.cost_total) || 0) / qty) * 100) / 100
            : 0;
        }
        return item.cost_unit_price;
      },
      valueFormatter: (params: any) => formatMoney(params.value),
      cellStyle: (params: any) => ({
        color: params.data?._hasChildren ? "#64748b" : "#334155",
      }),
    },
    {
      headerName: "Себестоимость",
      field: "cost_total",
      width: 130,
      editable: false,
      valueFormatter: (params: any) => formatMoney(params.value),
      cellStyle: { fontWeight: 500, color: "#334155" },
    },
    {
      headerName: "Наценка % ✎",
      colId: "markup_percent",
      width: 105,
      editable: (params: any) =>
        !params.data?._hasChildren &&
        (params.data?.cost_unit_price || 0) > 0 &&
        !isRowLocked(params.data),
      onCellDoubleClicked: handleLockedDoubleClick,
      cellEditor: "agNumberCellEditor",
      cellEditorParams: numericEditorParams,
      valueGetter: (params: any) => {
        const item = params.data;
        if (!item) return null;
        if (item._hasChildren) {
          const costTotal = Number(item.cost_total) || 0;
          const clientTotal = Number(item.total_cost) || 0;
          if (costTotal <= 0) return null;
          return (
            Math.round(((clientTotal - costTotal) / costTotal) * 1000) / 10
          );
        }
        const cost = Number(item.cost_unit_price) || 0;
        const price = Number(item.unit_price) || 0;
        if (cost <= 0) return null;
        return Math.round(((price - cost) / cost) * 1000) / 10;
      },
      valueSetter: (params: any) => {
        const item = params.data;
        if (!item || item._hasChildren) return false;
        const cost = Number(item.cost_unit_price) || 0;
        if (cost <= 0) return false;

        const raw = String(params.newValue ?? "")
          .replace(",", ".")
          .trim();
        const pct = Number(raw);
        if (raw === "" || isNaN(pct) || pct < -100) return false;

        item.unit_price = Math.round(cost * (1 + pct / 100) * 100) / 100;
        return true;
      },
      valueFormatter: (params: any) => {
        if (params.value === null || params.value === undefined) return "—";
        return `${params.value}%`;
      },
      cellStyle: (params: any) => {
        if (params.value === null || params.value === undefined) {
          return { color: "#94a3b8", fontWeight: 400 };
        }
        return {
          color: params.value >= 0 ? "#0369a1" : "#dc2626",
          fontWeight: 500,
        };
      },
    },
    {
      headerName: "Цена для заказчика ✎",
      field: "unit_price",
      width: 150,
      editable: (params: any) =>
        !params.data?._hasChildren && !isRowLocked(params.data),
      onCellDoubleClicked: handleLockedDoubleClick,
      cellEditor: "agNumberCellEditor",
      cellEditorParams: numericEditorParams,
      valueParser: parseStrictNumber,
      valueGetter: (params: any) => {
        const item = params.data;
        if (!item) return 0;
        if (item._hasChildren) {
          const qty = Number(item.quantity) || 0;
          return qty > 0
            ? Math.round(((Number(item.total_cost) || 0) / qty) * 100) / 100
            : 0;
        }
        return item.unit_price;
      },
      valueFormatter: (params: any) => formatMoney(params.value),
      cellStyle: (params: any) => ({
        color: params.data?._hasChildren ? "#475569" : "#0f172a",
      }),
    },
    {
      headerName: "Стоимость для заказчика",
      field: "total_cost",
      width: 155,
      editable: false,
      valueFormatter: (params: any) => formatMoney(params.value),
      cellStyle: { fontWeight: 600 },
    },
    {
      headerName: "Прибыль",
      colId: "margin",
      width: 125,
      editable: false,
      valueGetter: (params: any) =>
        (params.data?.total_cost || 0) - (params.data?.cost_total || 0),
      valueFormatter: (params: any) => formatMoney(params.value),
      cellStyle: (params: any) => ({
        color: (params.value || 0) >= 0 ? "#16a34a" : "#dc2626",
        fontWeight: 600,
      }),
    },
    {
      headerName: "",
      colId: "actions",
      width: 155,
      minWidth: 155,
      sortable: false,
      filter: false,
      editable: false,
      cellRenderer: (params: any) => {
        const item = params.data;
        if (!item) return null;
        return (
          <ItemActionsCell
            item={item}
            rowLocked={isRowLocked(item)}
            onNotifyLocked={() => notifyIfLocked(item)}
            onAddSubItem={onAddSubItem}
            onDuplicateItem={onDuplicateItem}
            onDeleteItem={onDeleteItem}
          />
        );
      },
    },
  ];
}
