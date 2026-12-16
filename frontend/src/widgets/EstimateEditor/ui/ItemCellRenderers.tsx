import type { Contractor, EnrichedItem, Item } from "../../../types/estimate";
import { hasOwnOrChildProgress } from "../model/itemLockUtils";

interface DescriptionCellProps {
  item: EnrichedItem;
  isExpanded: boolean;
  isProjectLocked: boolean;
  rowLocked: boolean;
  onToggleExpand: (workId: string) => void;
  onOpenCatalogForItem: (item: Item) => void;
  onSaveToCatalog: (itemId: string) => void;
}

export function DescriptionCell({
  item,
  isExpanded,
  isProjectLocked,
  rowLocked,
  onToggleExpand,
  onOpenCatalogForItem,
  onSaveToCatalog,
}: DescriptionCellProps) {
  const isWork = !item.parent_id;
  const hasChildren = !!item._hasChildren;
  const lockedByProgress = !isProjectLocked && hasOwnOrChildProgress(item);

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 6,
        width: "100%",
        boxSizing: "border-box",
        paddingLeft: isWork ? 0 : 20,
        paddingRight: 2,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          minWidth: 0,
          flex: 1,
        }}
      >
        {isWork ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (hasChildren) onToggleExpand(item.id);
            }}
            title={
              hasChildren
                ? isExpanded
                  ? "Свернуть ресурсы"
                  : "Развернуть ресурсы"
                : "Нет вложенных ресурсов"
            }
            style={{
              width: 20,
              height: 20,
              padding: 0,
              lineHeight: 1,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 14,
              fontWeight: 700,
              borderRadius: 4,
              border: hasChildren
                ? "1px solid #94a3b8"
                : "1px solid transparent",
              backgroundColor: hasChildren ? "#f8fafc" : "transparent",
              color: hasChildren ? "#0f172a" : "#cbd5e1",
              cursor: hasChildren ? "pointer" : "default",
              flexShrink: 0,
            }}
          >
            {hasChildren ? (isExpanded ? "−" : "+") : "•"}
          </button>
        ) : (
          <span style={{ color: "#94a3b8", flexShrink: 0 }}>↳</span>
        )}

        {isWork ? (
          <strong
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {item.description}
          </strong>
        ) : (
          <span
            style={{
              color: "#334155",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {item.description}
          </span>
        )}

        {lockedByProgress && (
          <span
            title="Нельзя редактировать, пока по позиции зафиксирован прогресс"
            style={{
              padding: "1px 5px",
              fontSize: 10,
              fontWeight: 600,
              borderRadius: 4,
              backgroundColor: "#fef3c7",
              color: "#92400e",
              border: "1px solid #fde68a",
              flexShrink: 0,
            }}
          >
            🔒 В прогрессе
          </span>
        )}
      </div>

      <div
        style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}
      >
        {!rowLocked && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onOpenCatalogForItem(item);
            }}
            title="Вставить расценку из справочника"
            style={{
              padding: "1px 5px",
              fontSize: 12,
              color: "#0369a1",
              backgroundColor: "#e0f2fe",
              border: "1px solid #bae6fd",
              borderRadius: 4,
              cursor: "pointer",
            }}
          >
            📚
          </button>
        )}

        <button
          onClick={(e) => {
            e.stopPropagation();
            onSaveToCatalog(item.id);
          }}
          title="Сохранить позицию в справочник расценок"
          style={{
            padding: "1px 6px",
            fontSize: 12,
            color: "#b45309",
            backgroundColor: "#fef3c7",
            border: "1px solid #fde68a",
            borderRadius: 4,
            cursor: "pointer",
          }}
        >
          ★
        </button>
      </div>
    </div>
  );
}

interface ContractorCellProps {
  item: EnrichedItem;
  contractors: Contractor[];
  rowLocked: boolean;
  onNotifyLocked: () => void;
  onQuickCreateContractor: (targetItem: Item) => void;
  onEditContractor: (contractor: Contractor) => void;
  onSelectContractor: (newContractorId: string | null) => void;
}

export function ContractorCell({
  item,
  contractors,
  rowLocked,
  onNotifyLocked,
  onQuickCreateContractor,
  onEditContractor,
  onSelectContractor,
}: ContractorCellProps) {
  const isWorkWithChildren = !item.parent_id && Boolean(item._hasChildren);
  const allSectionItems: Item[] = item._sectionItems || [];

  let uniqueChildContractorIds: string[] = [];
  if (isWorkWithChildren) {
    const ids = allSectionItems
      .filter((ch) => ch.parent_id === item.id && ch.contractor_id)
      .map((ch) => ch.contractor_id as string);
    uniqueChildContractorIds = Array.from(new Set(ids));
  }

  const hasMultipleContractors = uniqueChildContractorIds.length > 1;
  const effectiveContractorId = isWorkWithChildren
    ? uniqueChildContractorIds.length === 1
      ? uniqueChildContractorIds[0]
      : ""
    : item.contractor_id || "";

  const selectedContractor = contractors.find(
    (c) => c.id === effectiveContractorId,
  );
  const multipleNames = hasMultipleContractors
    ? uniqueChildContractorIds
        .map((id) => contractors.find((c) => c.id === id)?.name)
        .filter(Boolean)
        .join(", ")
    : "";

  if (rowLocked) {
    const label = hasMultipleContractors
      ? `${multipleNames} (${uniqueChildContractorIds.length})`
      : selectedContractor?.name || "";

    return (
      <div
        onClick={onNotifyLocked}
        title={
          hasMultipleContractors
            ? `Подрядчики: ${multipleNames}`
            : selectedContractor?.name
        }
        style={{
          width: "100%",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          color: "#166534",
          fontWeight: 600,
          fontSize: 13,
        }}
      >
        {label}
      </div>
    );
  }

  return (
    <div
      title={
        hasMultipleContractors
          ? `Подрядчики: ${multipleNames}`
          : selectedContractor?.name
      }
      style={{ display: "flex", alignItems: "center", gap: 4, width: "100%" }}
    >
      <select
        value={hasMultipleContractors ? "__MULTI__" : effectiveContractorId}
        onChange={(e) => {
          const val = e.target.value;
          if (val === "__MULTI__") return;
          if (val === "__NEW__") {
            onQuickCreateContractor(item);
            return;
          }
          onSelectContractor(val || null);
        }}
        style={{
          flex: 1,
          minWidth: 0,
          height: "28px",
          border: "1px solid #cbd5e1",
          borderRadius: 4,
          backgroundColor:
            hasMultipleContractors || effectiveContractorId
              ? "#f0fdf4"
              : "#fff",
          color:
            hasMultipleContractors || effectiveContractorId
              ? "#166534"
              : "#475569",
          fontWeight:
            hasMultipleContractors || effectiveContractorId ? 600 : 400,
        }}
      >
        {hasMultipleContractors && (
          <option value="__MULTI__">
            {multipleNames} ({uniqueChildContractorIds.length})
          </option>
        )}
        <option value="">— Не назначен —</option>
        {contractors.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
        <option value="__NEW__">+ Добавить подрядчика...</option>
      </select>

      {selectedContractor && !hasMultipleContractors && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onEditContractor(selectedContractor);
          }}
          title={`Редактировать реквизиты: ${selectedContractor.name}`}
          style={{
            padding: "2px 6px",
            height: "26px",
            fontSize: 12,
            color: "#0369a1",
            backgroundColor: "#e0f2fe",
            border: "1px solid #bae6fd",
            borderRadius: 4,
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          ✎
        </button>
      )}
    </div>
  );
}

interface ItemActionsCellProps {
  item: EnrichedItem;
  rowLocked: boolean;
  onNotifyLocked: () => void;
  onAddSubItem: (workItem: Item) => void;
  onDuplicateItem: (itemId: string) => void;
  onDeleteItem: (itemId: string) => void;
}

export function ItemActionsCell({
  item,
  rowLocked,
  onNotifyLocked,
  onAddSubItem,
  onDuplicateItem,
  onDeleteItem,
}: ItemActionsCellProps) {
  const isWork = !item.parent_id;

  if (rowLocked) {
    return (
      <button
        onClick={(e) => {
          e.stopPropagation();
          onNotifyLocked();
        }}
        title="Нажмите, чтобы узнать причину блокировки"
        style={{
          padding: "2px 6px",
          fontSize: 12,
          color: "#92400e",
          backgroundColor: "#fef3c7",
          border: "1px solid #fde68a",
          borderRadius: 4,
          cursor: "pointer",
        }}
      >
        🔒
      </button>
    );
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
      {isWork && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onAddSubItem(item);
          }}
          title="Добавить материал, людей или механизм в эту работу"
          style={{
            padding: "2px 6px",
            fontSize: 11,
            fontWeight: 600,
            color: "#0369a1",
            backgroundColor: "#e0f2fe",
            border: "1px solid #bae6fd",
            borderRadius: 4,
            cursor: "pointer",
          }}
        >
          + Ресурс
        </button>
      )}

      <button
        onClick={(e) => {
          e.stopPropagation();
          onDuplicateItem(item.id);
        }}
        title={
          isWork
            ? "Дублировать работу вместе с ресурсами"
            : "Дублировать строку"
        }
        style={{
          padding: "2px 6px",
          fontSize: 12,
          color: "#334155",
          backgroundColor: "#f1f5f9",
          border: "1px solid #cbd5e1",
          borderRadius: 4,
          cursor: "pointer",
        }}
      >
        ⧉
      </button>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onDeleteItem(item.id);
        }}
        title={isWork ? "Удалить работу и её ресурсы" : "Удалить строку"}
        style={{
          padding: "2px 7px",
          fontSize: 12,
          color: "#dc2626",
          backgroundColor: "#fee2e2",
          border: "1px solid #fecaca",
          borderRadius: 4,
          cursor: "pointer",
        }}
      >
        ✕
      </button>
    </div>
  );
}
