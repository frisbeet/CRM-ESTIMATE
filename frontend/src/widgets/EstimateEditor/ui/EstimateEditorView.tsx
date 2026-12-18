import { useCallback, useEffect, useMemo, useState } from "react";
import { estimateApi } from "../../../api/estimateApi";
import { crmApi } from "../../../features/crm-funnel/api/crmApi";
import type { Contractor, Item, Project } from "../../../types/estimate";
import { calculateTotals } from "../../../utils/estimateCalculations";
import { SectionCard } from "./SectionCard";
import { CatalogPickerModal } from "../../../features/catalog-picker/ui/CatalogPickerModal";
import { ContractorCreateModal } from "../../../entities/contractor/ui/ContractorCreateModal";
import { ProjectProgressView } from "../../../features/progress-tracking/ui/ProjectProgressView";
import { GanttScheduleView } from "../../../features/gantt-schedule/ui/GanttScheduleView";
import { useEstimateTree } from "../model/useEstimateTree";
import { useEstimateOperations } from "../model/useEstimateOperations";
import { EstimateTopBar } from "./EstimateTopBar";
import { EstimateSummaryHeader } from "./EstimateSummaryHeader";
import { ProjectActsView } from "../../../features/acts-ks/ui/ProjectActsView";
import { ProjectSupplyView } from "../../../features/supply-management/ui/ProjectSupplyView";
import { ProjectTasksBoard } from "../../../features/crm-funnel/ui/ProjectTasksBoard";
import { ProjectFilesBlock } from "../../../features/crm-funnel/ui/ProjectFilesBlock";
import { DefectovkaView } from "./DefectovkaView";
import { EstimateCrmRibbon } from "./EstimateCrmRibbon";
import { ItemActionModal } from "./ItemActionModal";

interface EstimateEditorViewProps {
  project: Project;
  onProjectChange: React.Dispatch<React.SetStateAction<Project | null>>;
  onBack: () => void;
}

export function EstimateEditorView({
  project,
  onProjectChange,
  onBack,
}: EstimateEditorViewProps) {
  const [error, setError] = useState<string | null>(null);
  const [lockNotice, setLockNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [isFilesModalOpen, setIsFilesModalOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<"cards" | "defectovka">(
    "defectovka",
  );

  const sections = project.sections || [];
  const projectStatus = project.status || "draft";
  const isInWork = projectStatus === "in_progress";

  const tabStorageKey = `crm_estimate_tab_${project.id}`;
  const [activeTab, setActiveTab] = useState<
    "estimate" | "schedule" | "progress" | "acts" | "supply" | "tasks"
  >(() => {
    const saved = localStorage.getItem(tabStorageKey);
    if (saved === "schedule" || saved === "supply" || saved === "tasks")
      return saved;
    if (
      (saved === "progress" || saved === "acts") &&
      project.status === "in_progress"
    ) {
      return saved;
    }
    return "estimate";
  });

  const [itemActionState, setItemActionState] = useState<{
    item: Item;
    tab: "task" | "supply";
  } | null>(null);

  const handleTabChange = (
    nextTab: "estimate" | "schedule" | "progress" | "acts" | "supply" | "tasks",
  ) => {
    localStorage.setItem(tabStorageKey, nextTab);
    setActiveTab(nextTab);
  };

  const [contractors, setContractors] = useState<Contractor[]>([]);
  const [contractorModalState, setContractorModalState] = useState<{
    isOpen: boolean;
    targetItem?: Item | null;
    editingContractor?: Contractor | null;
  }>({ isOpen: false });

  const tree = useEstimateTree(sections);
  const ops = useEstimateOperations({
    project,
    onProjectChange,
    setExpandedWorkIds: tree.setExpandedWorkIds,
    setError,
  });

  const handleImportExcelHere = async (file: File) => {
    try {
      const updated = await crmApi.importExcelIntoProject(project.id, file);
      onProjectChange(updated);
    } catch (err: any) {
      setError(err?.message || "Ошибка загрузки сметы из Excel");
    }
  };

  const { grandCost, grandTotal, grandMargin } = useMemo(
    () => calculateTotals(sections),
    [sections],
  );
  const vatRate = project.vat_rate || 0;
  const vatAmount = useMemo(
    () => Math.round(grandTotal * (vatRate / 100) * 100) / 100,
    [grandTotal, vatRate],
  );
  const grandTotalWithVat = grandTotal + vatAmount;

  useEffect(() => {
    estimateApi
      .getContractors()
      .then(setContractors)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!lockNotice) return;
    const t = setTimeout(() => setLockNotice(null), 5000);
    return () => clearTimeout(t);
  }, [lockNotice]);

  const handleLockedAttempt = useCallback((msg: string) => {
    setLockNotice(msg);
  }, []);

  const handleContractorSaved = async (saved: Contractor, isEdit: boolean) => {
    setContractors((prev) => {
      const filtered = isEdit ? prev.filter((c) => c.id !== saved.id) : prev;
      return [...filtered, saved].sort((a, b) => a.name.localeCompare(b.name));
    });
    if (!isEdit && contractorModalState.targetItem) {
      await ops.handleItemChange({
        ...contractorModalState.targetItem,
        contractor_id: saved.id,
      });
    }
  };

  if (activeTab === "schedule") {
    return (
      <GanttScheduleView
        project={project}
        contractors={contractors}
        onBackToEstimate={() => handleTabChange("estimate")}
        onBackToProjects={onBack}
        onProjectChange={onProjectChange}
      />
    );
  }

  if (activeTab === "progress") {
    return (
      <ProjectProgressView
        project={project}
        contractors={contractors}
        onBackToEstimate={() => handleTabChange("estimate")}
        onBackToProjects={onBack}
        onProjectChange={onProjectChange}
      />
    );
  }

  if (activeTab === "acts") {
    return (
      <ProjectActsView
        project={project}
        contractors={contractors}
        onBackToEstimate={() => handleTabChange("estimate")}
        onBackToProjects={onBack}
      />
    );
  }

  if (activeTab === "supply") {
    return (
      <ProjectSupplyView
        project={project}
        onBackToEstimate={() => handleTabChange("estimate")}
        onBackToProjects={onBack}
        onProjectChange={onProjectChange}
      />
    );
  }

  if (activeTab === "tasks") {
    return (
      <ProjectTasksBoard
        project={project}
        contractors={contractors}
        onBackToEstimate={() => handleTabChange("estimate")}
        onBackToProjects={onBack}
      />
    );
  }

  return (
    <div style={{ padding: 20 }}>
      <EstimateTopBar
        projectId={project.id}
        projectName={project.name}
        projectStatus={projectStatus}
        isInWork={isInWork}
        onBack={onBack}
        onStatusChange={ops.handleStatusChange}
        onOpenSchedule={() => handleTabChange("schedule")}
        onOpenSupply={() => handleTabChange("supply")}
        onOpenTasks={() => handleTabChange("tasks")}
        onOpenProgress={() => handleTabChange("progress")}
        onOpenActs={() => handleTabChange("acts")}
        onImportExcel={handleImportExcelHere}
        onOpenFiles={() => setIsFilesModalOpen(true)}
      />

      <EstimateCrmRibbon
        project={project}
        onProjectReload={async () => {
          const fresh = await estimateApi.getProjectById(project.id);
          onProjectChange(fresh);
        }}
        onOpenTasks={() => setActiveTab("tasks")}
        onOpenSupply={() => setActiveTab("supply")}
      />

      {(project.manager_commission_amount || 0) +
        (project.referral_commission_amount || 0) >
        0 && (
        <div
          style={{
            padding: "10px 14px",
            marginBottom: 14,
            backgroundColor: "#fffbeb",
            border: "1px solid #fde68a",
            borderRadius: 8,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            fontSize: 13,
            color: "#92400e",
          }}
        >
          <span>
            💰 <strong>Агентские расходы по объекту:</strong> Комиссия менеджера
            — {(project.manager_commission_amount || 0).toLocaleString("ru-RU")}{" "}
            ₽ | За привод клиента
            {project.referral_partner_name
              ? ` (${project.referral_partner_name})`
              : ""}{" "}
            —{" "}
            {(project.referral_commission_amount || 0).toLocaleString("ru-RU")}{" "}
            ₽
          </span>
          <span style={{ fontWeight: 700, color: "#15803d" }}>
            Чистая прибыль объекта с учётом комиссий:{" "}
            {(
              grandMargin -
              ((project.manager_commission_amount || 0) +
                (project.referral_commission_amount || 0))
            ).toLocaleString("ru-RU")}{" "}
            ₽
          </span>
        </div>
      )}

      {error && (
        <div
          style={{
            padding: "10px 14px",
            marginBottom: 16,
            backgroundColor: "#fee2e2",
            color: "#b91c1c",
            borderRadius: 6,
            border: "1px solid #fecaca",
          }}
        >
          {error}
        </div>
      )}

      {lockNotice && (
        <div
          style={{
            position: "fixed",
            bottom: 24,
            right: 24,
            maxWidth: 420,
            zIndex: 2000,
            display: "flex",
            alignItems: "flex-start",
            gap: 12,
            padding: "14px 16px",
            backgroundColor: "#1e293b",
            color: "#f8fafc",
            borderRadius: 10,
            borderLeft: "4px solid #f59e0b",
            boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.3)",
            fontSize: 13,
            lineHeight: 1.45,
          }}
        >
          <span style={{ fontSize: 18 }}>🔒</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, color: "#fbbf24", marginBottom: 2 }}>
              Редактирование ограничено
            </div>
            <div>{lockNotice}</div>
          </div>
          <button
            onClick={() => setLockNotice(null)}
            style={{
              background: "none",
              border: "none",
              color: "#94a3b8",
              cursor: "pointer",
              fontWeight: 700,
              fontSize: 14,
              padding: 0,
            }}
          >
            ✕
          </button>
        </div>
      )}

      {(project.manager_commission_amount || 0) +
        (project.referral_commission_amount || 0) >
        0 && (
        <div
          style={{
            padding: "10px 14px",
            marginBottom: 14,
            backgroundColor: "#fffbeb",
            border: "1px solid #fde68a",
            borderRadius: 8,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            fontSize: 13,
            color: "#92400e",
          }}
        >
          <span>
            💰 <strong>Агентские расходы по объекту:</strong> Комиссия менеджера
            — {(project.manager_commission_amount || 0).toLocaleString("ru-RU")}{" "}
            ₽ | За привод клиента
            {project.referral_partner_name
              ? ` (${project.referral_partner_name})`
              : ""}{" "}
            —{" "}
            {(project.referral_commission_amount || 0).toLocaleString("ru-RU")}{" "}
            ₽
          </span>
          <span style={{ fontWeight: 700, color: "#15803d" }}>
            Чистая прибыль объекта с учётом комиссий:{" "}
            {(
              grandMargin -
              ((project.manager_commission_amount || 0) +
                (project.referral_commission_amount || 0))
            ).toLocaleString("ru-RU")}{" "}
            ₽
          </span>
        </div>
      )}
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <button
          type="button"
          onClick={() => setEditorMode("defectovka")}
          style={{
            padding: "7px 14px",
            fontSize: 13,
            fontWeight: 700,
            backgroundColor:
              editorMode === "defectovka" ? "#1e40af" : "#f1f5f9",
            color: editorMode === "defectovka" ? "#fff" : "#334155",
            border: "1px solid #bfdbfe",
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          📊 Дефектовка / Смета 2007 (Таблица + 5 ведомостей)
        </button>
        <button
          type="button"
          onClick={() => setEditorMode("cards")}
          style={{
            padding: "7px 14px",
            fontSize: 13,
            fontWeight: 600,
            backgroundColor: editorMode === "cards" ? "#1e40af" : "#f1f5f9",
            color: editorMode === "cards" ? "#fff" : "#334155",
            border: "1px solid #cbd5e1",
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          📋 Карточки разделов (Детальный вид)
        </button>
      </div>

      {editorMode === "defectovka" ? (
        <DefectovkaView
          project={project}
          isInWork={isInWork}
          onProjectChange={onProjectChange}
          onAddSection={async (name) => {
            try {
              const res = await fetch(
                `http://localhost:8080/projects/${project.id}/sections`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ name }),
                },
              );
              if (!res.ok) throw new Error("Не удалось создать раздел");
              const created = await res.json();
              onProjectChange((prev) =>
                prev
                  ? {
                      ...prev,
                      sections: [
                        ...(prev.sections || []),
                        { ...created, items: created.items || [] },
                      ],
                    }
                  : prev,
              );
            } catch (err: any) {
              alert(err?.message || "Не удалось добавить раздел");
            }
          }}
          onAddWork={async (sectionId) => {
            try {
              await ops.handleAddItem(sectionId);
            } catch (err: any) {
              alert(err?.message || "Не удалось добавить работу");
            }
          }}
          onAddSubItem={async (workItem, itemType) => {
            try {
              await ops.handleAddSubItem(workItem);
              const fresh = await estimateApi.getProjectById(project.id);
              const sec = (fresh.sections || []).find(
                (s) => s.id === workItem.section_id,
              );
              const children = (sec?.items || []).filter(
                (i) => i.parent_id === workItem.id,
              );
              const lastChild = children[children.length - 1];
              if (lastChild) {
                const k = fresh.material_coeff || 1.07;
                await ops.handleItemChange({
                  ...lastChild,
                  type: itemType,
                  description:
                    itemType === "Материалы"
                      ? "Новый материал"
                      : "Новый механизм",
                  coeff: k,
                });
                await estimateApi.updateItemDefectovka(lastChild.id, {
                  coeff: k,
                  note: "",
                  is_percent_of_works: false,
                });
                const updatedProject = await estimateApi.getProjectById(
                  project.id,
                );
                onProjectChange(updatedProject);
              }
            } catch (err: any) {
              alert(err?.message || "Не удалось добавить позицию");
            }
          }}
          onUpdateItem={ops.handleItemChange}
          onDeleteItem={ops.handleDeleteItem}
          onOpenItemAction={(item, tab) => setItemActionState({ item, tab })}
        />
      ) : (
        <>
          <EstimateSummaryHeader
            projectName={project.name}
            sectionsCount={sections.length}
            isInWork={isInWork}
            hasExpandableWorks={tree.allParentWorkIds.length > 0}
            areAllExpanded={tree.areAllProjectWorksExpanded}
            onToggleAllWorks={tree.handleToggleAllProjectWorks}
            grandCost={grandCost}
            grandMargin={grandMargin}
            vatRate={vatRate}
            vatAmount={vatAmount}
            grandTotalWithVat={grandTotalWithVat}
            onApplyGlobalMarkup={ops.handleApplyGlobalMarkup}
            onVatChange={ops.handleVatChange}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            typeFilter={typeFilter}
            onTypeFilterChange={setTypeFilter}
          />

          {sections.map((section, secIdx) => (
            <SectionCard
              key={section.id}
              section={section}
              sectionIndex={secIdx}
              searchQuery={searchQuery}
              typeFilter={typeFilter}
              isCollapsed={!!tree.collapsedSectionIds[section.id]}
              isDragged={ops.draggedSectionIdx === secIdx}
              isProjectLocked={isInWork}
              onLockedAttempt={handleLockedAttempt}
              contractors={contractors}
              expandedWorkIds={tree.expandedWorkIds}
              onToggleCollapse={tree.toggleSectionCollapse}
              onToggleExpand={tree.toggleWorkExpand}
              onToggleAllWorks={tree.handleToggleSectionWorks}
              onDragStart={ops.setDraggedSectionIdx}
              onDrop={ops.handleSectionDrop}
              onRenameSection={ops.handleRenameSection}
              onDuplicateSection={ops.handleDuplicateSection}
              onDeleteSection={ops.handleDeleteSection}
              onAddItem={ops.handleAddItem}
              onAddSubItem={ops.handleAddSubItem}
              onDuplicateItem={ops.handleDuplicateItem}
              onItemChange={ops.handleItemChange}
              onDeleteItem={ops.handleDeleteItem}
              onBatchMarkup={ops.handleBatchMarkup}
              onBatchDelete={ops.handleBatchDelete}
              onReorderItems={ops.handleReorderItems}
              onSaveToCatalog={ops.handleSaveToCatalog}
              onOpenCatalogForItem={(item) =>
                ops.setCatalogContext({
                  sectionId: item.section_id,
                  parentWorkId: item.parent_id ? item.parent_id : item.id,
                })
              }
              onOpenCatalogForSection={(sectionId) =>
                ops.setCatalogContext({ sectionId, parentWorkId: null })
              }
              onQuickCreateContractor={(targetItem) =>
                setContractorModalState({
                  isOpen: true,
                  targetItem,
                  editingContractor: null,
                })
              }
              onEditContractor={(contractor) =>
                setContractorModalState({
                  isOpen: true,
                  targetItem: null,
                  editingContractor: contractor,
                })
              }
              onBatchAssignContractor={ops.handleBatchAssignContractor}
            />
          ))}

          <button
            onClick={ops.handleAddSection}
            style={{
              padding: "10px 18px",
              fontSize: 14,
              fontWeight: 600,
              color: "#0f172a",
              backgroundColor: "#e2e8f0",
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            + Добавить новый раздел
          </button>
        </>
      )}

      <CatalogPickerModal
        isOpen={ops.catalogContext !== null}
        onClose={() => ops.setCatalogContext(null)}
        onSelect={ops.handleInsertFromCatalog}
      />

      <ContractorCreateModal
        isOpen={contractorModalState.isOpen}
        initialContractor={contractorModalState.editingContractor}
        onClose={() => setContractorModalState({ isOpen: false })}
        onSaved={handleContractorSaved}
      />

      <ItemActionModal
        project={project}
        item={itemActionState?.item || null}
        initialTab={itemActionState?.tab || "task"}
        onClose={() => setItemActionState(null)}
        onSuccess={() => {}}
      />

      {isFilesModalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.55)",
            zIndex: 1300,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 880,
              maxHeight: "90vh",
              backgroundColor: "#fff",
              borderRadius: 10,
              padding: 20,
              overflowY: "auto",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <h3 style={{ margin: 0, fontSize: 18 }}>
                📁 Архив чертежей, фото и документов: {project.name}
              </h3>
              <button
                onClick={() => setIsFilesModalOpen(false)}
                style={{
                  border: "none",
                  background: "none",
                  fontSize: 18,
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>
            <ProjectFilesBlock
              projectId={project.id}
              currentStage={project.stage || "estimation"}
            />
          </div>
        </div>
      )}
    </div>
  );
}
