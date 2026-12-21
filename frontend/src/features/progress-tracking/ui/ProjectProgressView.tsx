import { useMemo, useState } from "react";
import type { Contractor, Item, Project } from "../../../types/estimate";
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

  // Считаем прогресс исключительно по строительным работам
  const stats = useMemo(() => {
    let totalCostPlan = 0;
    let totalCostDone = 0;
    let totalClientPlan = 0;
    let totalClientDone = 0;
    let overrunCount = 0;
    let worksCount = 0;

    for (const sec of project.sections || []) {
      for (const item of sec.items || []) {
        const isWork = (item.type || "").toLowerCase().startsWith("работ");
        if (item.parent_id || !isWork) continue;

        if (
          selectedContractorId !== "ALL" &&
          (item.contractor_id || "") !== selectedContractorId
        ) {
          continue;
        }

        worksCount++;
        const qty = Number(item.quantity) || 0;
        const doneQty = Number(item.completed_quantity) || 0;
        if (qty > 0 && doneQty > qty) {
          overrunCount++;
        }

        const ratio = item.is_closed ? 1 : qty > 0 ? doneQty / qty : 0;
        const planCost = Number(item.cost_total) || 0;
        const planClient = Number(item.total_cost) || 0;

        totalCostPlan += planCost;
        totalCostDone += Math.round(planCost * ratio * 100) / 100;
        totalClientPlan += planClient;
        totalClientDone += Math.round(planClient * ratio * 100) / 100;
      }
    }

    const overallPercent =
      totalClientPlan > 0
        ? Math.round((totalClientDone / totalClientPlan) * 1000) / 10
        : 0;

    return {
      totalCostPlan,
      totalCostDone,
      totalClientPlan,
      totalClientDone,
      overallPercent,
      overrunCount,
      worksCount,
    };
  }, [project.sections, selectedContractorId]);

  return (
    <div style={{ padding: 20, width: "100%", boxSizing: "border-box" }}>
      <ProgressSummaryHeader
        projectName={project.name}
        stats={stats}
        contractors={contractors}
        selectedContractorId={selectedContractorId}
        searchQuery={searchQuery}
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
