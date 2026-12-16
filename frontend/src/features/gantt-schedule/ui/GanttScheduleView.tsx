import type { Contractor, Project } from "../../../types/estimate";
import { useGanttSchedule } from "../model/useGanttSchedule";
import { GanttTimelinePane } from "./GanttTimelinePane";
import { GanttToolbar } from "./GanttToolbar";
import { GanttWorksTablePane } from "./GanttWorksTablePane";

interface GanttScheduleViewProps {
  project: Project;
  contractors: Contractor[];
  onBackToEstimate: () => void;
  onBackToProjects: () => void;
  onProjectChange: React.Dispatch<React.SetStateAction<Project | null>>;
}

const ROW_HEIGHT = 40;

export function GanttScheduleView({
  project,
  contractors,
  onBackToEstimate,
  onBackToProjects,
  onProjectChange,
}: GanttScheduleViewProps) {
  const gantt = useGanttSchedule({ project, contractors, onProjectChange });

  return (
    <div style={{ padding: 20 }}>
      <GanttToolbar
        projectName={gantt.effectiveProject.name}
        contractors={contractors}
        selectedContractorId={gantt.selectedContractorId}
        dayWidth={gantt.dayWidth}
        isCalculating={gantt.isCalculating}
        isSaving={gantt.isSaving}
        pendingCount={gantt.pendingCount}
        isProjectLocked={gantt.isProjectLocked}
        onContractorChange={gantt.setSelectedContractorId}
        onDayWidthChange={gantt.setDayWidth}
        onAutoCalculate={gantt.handleAutoCalculate}
        onApplyChanges={gantt.handleApplyChanges}
        onDiscardChanges={gantt.handleDiscardChanges}
        onBackToProjects={() => gantt.handleSafeBack(onBackToProjects)}
        onBackToEstimate={() => gantt.handleSafeBack(onBackToEstimate)}
      />

      <div
        style={{
          display: "flex",
          border: "1px solid #cbd5e1",
          borderRadius: 8,
          backgroundColor: "#fff",
          overflow: "hidden",
        }}
      >
        <GanttWorksTablePane
          project={gantt.effectiveProject}
          selectedContractorId={gantt.selectedContractorId}
          contractorMap={gantt.contractorMap}
          expandedWorkIds={gantt.expandedWorkIds}
          draftMap={gantt.draftMap}
          isProjectLocked={gantt.isProjectLocked}
          rowHeight={ROW_HEIGHT}
          onToggleExpand={gantt.toggleExpandWork}
          onScheduleFieldChange={gantt.handleScheduleFieldChange}
        />

        <GanttTimelinePane
          project={gantt.effectiveProject}
          selectedContractorId={gantt.selectedContractorId}
          timelineStart={gantt.timelineStart}
          days={gantt.days}
          dayWidth={gantt.dayWidth}
          todayStr={gantt.todayStr}
          expandedWorkIds={gantt.expandedWorkIds}
          rowHeight={ROW_HEIGHT}
        />
      </div>
    </div>
  );
}
