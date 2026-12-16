import { useMemo, useState } from "react";
import type { Contractor, Item, Project } from "../../../types/estimate";
import {
  buildOrderedProgressItems,
  matchesProgressTab,
  type ProgressCategoryTab,
} from "../model/progressItemsOrder";
import { ItemProgressModal } from "./ItemProgressModal";
import { ProgressSummaryHeader } from "./ProgressSummaryHeader";
import { ProgressSectionTable } from "./ProgressSectionTable";

interface ProjectProgressViewProps {
  project: Project;
  contractors: Contractor[];
  onBackToEstimate: () => void;
  onBackToProjects: () => void;
  onProjectChange: React.Dispatch<React.SetStateAction<Project | null>>;
}

export function ProjectProgressView({
  project,
  contractors,
  onBackToEstimate,
  onBackToProjects,
  onProjectChange,
}: ProjectProgressViewProps) {
  const [activeTab, setActiveTab] = useState<ProgressCategoryTab>("works");
  const [selectedContractorId, setSelectedContractorId] =
    useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [stageModalItem, setStageModalItem] = useState<Item | null>(null);

  const contractorMap = useMemo(() => {
    const map = new Map<string, Contractor>();
    (contractors || []).forEach((c) => map.set(c.id, c));
    return map;
  }, [contractors]);

  const syncItemCompletedLocal = (itemId: string, newCompletedQty: number) => {
    onProjectChange((prev) => {
      if (!prev?.sections) return prev;
      return {
        ...prev,
        sections: prev.sections.map((sec) => ({
          ...sec,
          items: (sec.items || []).map((it) =>
            it.id === itemId
              ? { ...it, completed_quantity: newCompletedQty }
              : it,
          ),
        })),
      };
    });
  };

  const syncItemClosedLocal = (
    itemId: string,
    isClosed: boolean,
    closedDate: string | null,
  ) => {
    onProjectChange((prev) => {
      if (!prev?.sections) return prev;
      return {
        ...prev,
        sections: prev.sections.map((sec) => ({
          ...sec,
          items: (sec.items || []).map((it) =>
            it.id === itemId
              ? { ...it, is_closed: isClosed, closed_date: closedDate }
              : it,
          ),
        })),
      };
    });
    setStageModalItem((prev) =>
      prev && prev.id === itemId
        ? { ...prev, is_closed: isClosed, closed_date: closedDate }
        : prev,
    );
  };

  const { stats, tabCounts } = useMemo(() => {
    let totalCostPlan = 0;
    let totalCostDone = 0;
    let totalClientPlan = 0;
    let totalClientDone = 0;
    let overrunCount = 0;

    const counts = {
      works: 0,
      materials: 0,
      machinery_overhead: 0,
      all: 0,
    };

    for (const sec of project.sections || []) {
      const items = sec.items || [];
      const ordered = buildOrderedProgressItems(items);

      for (const entry of ordered) {
        const { item, isParentWork } = entry;

        if (
          selectedContractorId !== "ALL" &&
          (item.contractor_id || "") !== selectedContractorId
        ) {
          continue;
        }

        counts.all++;
        if (matchesProgressTab(entry, "works")) counts.works++;
        if (matchesProgressTab(entry, "materials")) counts.materials++;
        if (matchesProgressTab(entry, "machinery_overhead"))
          counts.machinery_overhead++;

        if (!matchesProgressTab(entry, activeTab)) continue;

        if (isParentWork) {
          const children = items.filter((c) => c.parent_id === item.id);
          const sumCostPlan = children.reduce(
            (s, c) => s + (Number(c.cost_total) || 0),
            0,
          );
          const sumCostDone = children.reduce((s, c) => {
            const cq = Number(c.quantity) || 0;
            const cd = Number(c.completed_quantity) || 0;
            return s + (cq > 0 ? (Number(c.cost_total) || 0) * (cd / cq) : 0);
          }, 0);

          const sumClientPlan = children.reduce(
            (s, c) => s + (Number(c.total_cost) || 0),
            0,
          );
          const sumClientDone = children.reduce((s, c) => {
            const cq = Number(c.quantity) || 0;
            const cd = Number(c.completed_quantity) || 0;
            return s + (cq > 0 ? (Number(c.total_cost) || 0) * (cd / cq) : 0);
          }, 0);

          totalCostPlan += sumCostPlan;
          totalCostDone += Math.round(sumCostDone * 100) / 100;
          totalClientPlan += sumClientPlan;
          totalClientDone += Math.round(sumClientDone * 100) / 100;
        } else {
          const qty = Number(item.quantity) || 0;
          const doneQty = Number(item.completed_quantity) || 0;
          if (qty > 0 && doneQty > qty) {
            overrunCount++;
          }

          const ratio = qty > 0 ? doneQty / qty : 0;
          const planCost = Number(item.cost_total) || 0;
          const planClient = Number(item.total_cost) || 0;

          totalCostPlan += planCost;
          totalCostDone += Math.round(planCost * ratio * 100) / 100;
          totalClientPlan += planClient;
          totalClientDone += Math.round(planClient * ratio * 100) / 100;
        }
      }
    }

    const overallPercent =
      totalClientPlan > 0
        ? Math.round((totalClientDone / totalClientPlan) * 1000) / 10
        : 0;

    return {
      stats: {
        totalCostPlan,
        totalCostDone,
        totalClientPlan,
        totalClientDone,
        overallPercent,
        overrunCount,
      },
      tabCounts: counts,
    };
  }, [project.sections, selectedContractorId, activeTab]);

  return (
    <div style={{ padding: 20 }}>
      <ProgressSummaryHeader
        projectName={project.name}
        stats={stats}
        activeTab={activeTab}
        tabCounts={tabCounts}
        contractors={contractors}
        selectedContractorId={selectedContractorId}
        searchQuery={searchQuery}
        onTabChange={setActiveTab}
        onContractorChange={setSelectedContractorId}
        onSearchChange={setSearchQuery}
        onBackToProjects={onBackToProjects}
        onBackToEstimate={onBackToEstimate}
      />

      {(project.sections || []).map((section, secIdx) => (
        <ProgressSectionTable
          key={section.id}
          section={section}
          sectionIndex={secIdx}
          activeTab={activeTab}
          selectedContractorId={selectedContractorId}
          searchQuery={searchQuery}
          contractorMap={contractorMap}
          onOpenStages={setStageModalItem}
        />
      ))}

      <ItemProgressModal
        item={stageModalItem}
        onClose={() => setStageModalItem(null)}
        onTotalUpdated={syncItemCompletedLocal}
        onClosedUpdated={syncItemClosedLocal}
      />
    </div>
  );
}
