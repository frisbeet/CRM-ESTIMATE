import { Fragment } from "react";
import type { Contractor, Item, Project } from "../../../types/estimate";
import { analyzeWorkResources } from "../model/ganttUtils";
import type { ScheduleDraft } from "../model/useGanttSchedule";

interface GanttWorksTablePaneProps {
  project: Project;
  selectedContractorId: string;
  contractorMap: Map<string, Contractor>;
  expandedWorkIds: Record<string, boolean>;
  draftMap: Record<string, ScheduleDraft>;
  isProjectLocked: boolean;
  rowHeight: number;
  onToggleExpand: (workId: string) => void;
  onScheduleFieldChange: (
    work: Item,
    patch: {
      start_date?: string | null;
      duration_days?: number;
      workers_count?: number;
    },
  ) => void;
}

export function GanttWorksTablePane({
  project,
  selectedContractorId,
  contractorMap,
  expandedWorkIds,
  draftMap,
  isProjectLocked,
  rowHeight,
  onToggleExpand,
  onScheduleFieldChange,
}: GanttWorksTablePaneProps) {
  return (
    <div
      style={{
        width: 650,
        flexShrink: 0,
        borderRight: "2px solid #cbd5e1",
        backgroundColor: "#fff",
      }}
    >
      <div
        style={{
          height: 48,
          display: "flex",
          alignItems: "center",
          padding: "0 10px",
          backgroundColor: "#f8fafc",
          borderBottom: "1px solid #cbd5e1",
          fontSize: 12,
          fontWeight: 700,
          color: "#475569",
        }}
      >
        <div style={{ width: 38 }}>№</div>
        <div style={{ flex: 1 }}>Работа / Ресурсы</div>
        <div
          style={{ width: 68, textAlign: "center" }}
          title="Трудочасы из ресурса «Люди»"
        >
          Чел.-ч
        </div>
        <div
          style={{ width: 54, textAlign: "center" }}
          title="Кол-во человек в бригаде"
        >
          Бриг.
        </div>
        <div style={{ width: 122 }}>Начало</div>
        <div style={{ width: 56, textAlign: "center" }}>Дней</div>
      </div>

      {(project.sections || []).map((section, secIdx) => {
        const allItems = section.items || [];
        const works = allItems.filter((i) => !i.parent_id);

        const analyzedWorks = works
          .map((w, idx) => analyzeWorkResources(w, allItems, String(idx + 1)))
          .filter((meta) => {
            if (selectedContractorId === "ALL") return true;
            if ((meta.work.contractor_id || "") === selectedContractorId)
              return true;
            return meta.children.some(
              (c) => (c.contractor_id || "") === selectedContractorId,
            );
          });

        if (analyzedWorks.length === 0) return null;

        return (
          <Fragment key={section.id}>
            <div
              style={{
                height: rowHeight,
                display: "flex",
                alignItems: "center",
                padding: "0 10px",
                backgroundColor: "#f1f5f9",
                borderBottom: "1px solid #e2e8f0",
                fontWeight: 700,
                fontSize: 13,
                color: "#0f172a",
              }}
            >
              Раздел {secIdx + 1}. {section.name}
            </div>

            {analyzedWorks.map((meta) => {
              const {
                work,
                estimateNumber,
                children,
                laborHours,
                hasMaterials,
                hasMechanisms,
                hasOverheads,
              } = meta;
              const isExpanded = !!expandedWorkIds[work.id];
              const isDirty = Boolean(draftMap[work.id]);
              const contractorName = work.contractor_id
                ? contractorMap.get(work.contractor_id)?.name
                : undefined;

              return (
                <Fragment key={work.id}>
                  <div
                    style={{
                      height: rowHeight,
                      display: "flex",
                      alignItems: "center",
                      padding: "0 10px",
                      borderBottom: "1px solid #f1f5f9",
                      backgroundColor: isDirty ? "#fefce8" : "transparent",
                      fontSize: 13,
                    }}
                  >
                    <div
                      style={{ width: 38, color: "#64748b", fontWeight: 600 }}
                    >
                      {estimateNumber}
                    </div>

                    <div
                      style={{
                        flex: 1,
                        minWidth: 0,
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                        paddingRight: 6,
                      }}
                    >
                      {children.length > 0 && (
                        <button
                          onClick={() => onToggleExpand(work.id)}
                          style={{
                            width: 18,
                            height: 18,
                            padding: 0,
                            border: "1px solid #cbd5e1",
                            borderRadius: 4,
                            backgroundColor: "#f8fafc",
                            fontSize: 12,
                            cursor: "pointer",
                            flexShrink: 0,
                          }}
                        >
                          {isExpanded ? "−" : "+"}
                        </button>
                      )}

                      <span
                        title={`${work.description}${contractorName ? ` (${contractorName})` : ""}`}
                        style={{
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          fontWeight: 500,
                        }}
                      >
                        {work.description}
                      </span>

                      {hasMaterials && (
                        <span title="Есть материалы к поставке">📦</span>
                      )}
                      {hasMechanisms && (
                        <span title="Задействованы механизмы">🚜</span>
                      )}
                      {hasOverheads && (
                        <span title="Есть накладные расходы">💼</span>
                      )}
                    </div>

                    <div
                      style={{
                        width: 68,
                        textAlign: "center",
                        fontSize: 12,
                        color: "#475569",
                      }}
                    >
                      {laborHours > 0 ? `${laborHours}` : "—"}
                    </div>

                    <div style={{ width: 54, textAlign: "center" }}>
                      <input
                        type="number"
                        min={1}
                        disabled={isProjectLocked}
                        value={work.workers_count || 1}
                        onChange={(e) =>
                          onScheduleFieldChange(work, {
                            workers_count: Number(e.target.value) || 1,
                          })
                        }
                        style={{
                          width: 44,
                          padding: "2px 4px",
                          fontSize: 12,
                          textAlign: "center",
                          border: "1px solid #cbd5e1",
                          borderRadius: 4,
                        }}
                      />
                    </div>

                    <div style={{ width: 122 }}>
                      <input
                        type="date"
                        disabled={isProjectLocked}
                        value={work.start_date || ""}
                        onChange={(e) =>
                          onScheduleFieldChange(work, {
                            start_date: e.target.value || null,
                          })
                        }
                        style={{
                          width: 116,
                          padding: "2px 4px",
                          fontSize: 12,
                          border: "1px solid #cbd5e1",
                          borderRadius: 4,
                        }}
                      />
                    </div>

                    <div style={{ width: 56, textAlign: "center" }}>
                      <input
                        type="number"
                        min={1}
                        disabled={isProjectLocked}
                        value={work.duration_days || 1}
                        onChange={(e) =>
                          onScheduleFieldChange(work, {
                            duration_days: Number(e.target.value) || 1,
                          })
                        }
                        style={{
                          width: 46,
                          padding: "2px 4px",
                          fontSize: 12,
                          textAlign: "center",
                          border: "1px solid #cbd5e1",
                          borderRadius: 4,
                        }}
                      />
                    </div>
                  </div>

                  {isExpanded &&
                    children.map((ch) => (
                      <div
                        key={ch.id}
                        style={{
                          height: 32,
                          display: "flex",
                          alignItems: "center",
                          padding: "0 10px 0 46px",
                          backgroundColor: "#fafaf9",
                          borderBottom: "1px solid #f1f5f9",
                          fontSize: 12,
                          color: "#475569",
                        }}
                      >
                        <span style={{ marginRight: 6, color: "#94a3b8" }}>
                          ↳
                        </span>
                        <span
                          style={{
                            flex: 1,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          [{ch.type}] {ch.description}
                        </span>
                        <span style={{ fontWeight: 600 }}>
                          {ch.quantity} {ch.unit}
                        </span>
                      </div>
                    ))}
                </Fragment>
              );
            })}
          </Fragment>
        );
      })}
    </div>
  );
}
