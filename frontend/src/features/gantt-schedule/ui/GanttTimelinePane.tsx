import { Fragment } from "react";
import type { Project } from "../../../types/estimate";
import {
  analyzeWorkResources,
  diffDaysUTC,
  formatISODate,
  parseISODate,
} from "../model/ganttUtils";

interface GanttTimelinePaneProps {
  project: Project;
  selectedContractorId: string;
  timelineStart: Date;
  days: Date[];
  dayWidth: number;
  todayStr: string;
  expandedWorkIds: Record<string, boolean>;
  rowHeight: number;
}

export function GanttTimelinePane({
  project,
  selectedContractorId,
  timelineStart,
  days,
  dayWidth,
  todayStr,
  expandedWorkIds,
  rowHeight,
}: GanttTimelinePaneProps) {
  return (
    <div style={{ flex: 1, overflowX: "auto" }}>
      <div style={{ width: days.length * dayWidth, minWidth: "100%" }}>
        <div
          style={{
            height: 48,
            display: "flex",
            backgroundColor: "#f8fafc",
            borderBottom: "1px solid #cbd5e1",
          }}
        >
          {days.map((d) => {
            const iso = formatISODate(d);
            const dow = d.getUTCDay();
            const isWeekend = dow === 0 || dow === 6;
            const isToday = iso === todayStr;
            return (
              <div
                key={iso}
                style={{
                  width: dayWidth,
                  flexShrink: 0,
                  borderRight: "1px solid #e2e8f0",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 10,
                  backgroundColor: isToday
                    ? "#dbeafe"
                    : isWeekend
                      ? "#f1f5f9"
                      : "transparent",
                  color: isToday
                    ? "#1d4ed8"
                    : isWeekend
                      ? "#94a3b8"
                      : "#475569",
                  fontWeight: isToday ? 700 : 500,
                }}
              >
                <span>{d.getUTCDate()}</span>
                <span>
                  {d
                    .toLocaleDateString("ru-RU", {
                      month: "short",
                      timeZone: "UTC",
                    })
                    .slice(0, 3)}
                </span>
              </div>
            );
          })}
        </div>

        {(project.sections || []).map((section) => {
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

          let secMin: Date | null = null;
          let secMax: Date | null = null;
          analyzedWorks.forEach(({ work }) => {
            const s = parseISODate(work.start_date);
            const e = parseISODate(work.end_date);
            if (s && (!secMin || s < secMin)) secMin = s;
            if (e && (!secMax || e > secMax)) secMax = e;
          });

          return (
            <Fragment key={section.id}>
              <div
                style={{
                  height: rowHeight,
                  position: "relative",
                  backgroundColor: "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                {secMin && secMax && (
                  <div
                    style={{
                      position: "absolute",
                      top: 14,
                      height: 10,
                      left: diffDaysUTC(timelineStart, secMin) * dayWidth,
                      width: Math.max(
                        dayWidth,
                        (diffDaysUTC(secMin, secMax) + 1) * dayWidth,
                      ),
                      backgroundColor: "#475569",
                      borderRadius: 3,
                    }}
                  />
                )}
              </div>

              {analyzedWorks.map((meta) => {
                const { work, children, progressPercent, hasMaterials } = meta;
                const isExpanded = !!expandedWorkIds[work.id];
                const startD = parseISODate(work.start_date);
                const endD = parseISODate(work.end_date) || startD;
                const leftPx = startD
                  ? diffDaysUTC(timelineStart, startD) * dayWidth
                  : 0;
                const widthPx =
                  startD && endD
                    ? Math.max(
                        dayWidth,
                        (diffDaysUTC(startD, endD) + 1) * dayWidth,
                      )
                    : 0;

                return (
                  <Fragment key={work.id}>
                    <div
                      style={{
                        height: rowHeight,
                        position: "relative",
                        borderBottom: "1px solid #f1f5f9",
                        backgroundImage: `repeating-linear-gradient(to right, transparent, transparent ${
                          dayWidth - 1
                        }px, #f1f5f9 ${dayWidth - 1}px, #f1f5f9 ${dayWidth}px)`,
                      }}
                    >
                      {startD && widthPx > 0 && (
                        <div
                          title={`${work.description}: ${work.start_date} — ${work.end_date} (выполнено ${progressPercent}%)`}
                          style={{
                            position: "absolute",
                            top: 8,
                            left: leftPx + 2,
                            width: Math.max(12, widthPx - 4),
                            height: 24,
                            backgroundColor: "#bfdbfe",
                            border: "1px solid #3b82f6",
                            borderRadius: 5,
                            overflow: "hidden",
                            display: "flex",
                            alignItems: "center",
                          }}
                        >
                          <div
                            style={{
                              position: "absolute",
                              top: 0,
                              left: 0,
                              bottom: 0,
                              width: `${Math.min(100, progressPercent)}%`,
                              backgroundColor:
                                progressPercent >= 100 ? "#22c55e" : "#2563eb",
                              opacity: 0.85,
                            }}
                          />
                          <span
                            style={{
                              position: "relative",
                              zIndex: 1,
                              padding: "0 6px",
                              fontSize: 11,
                              fontWeight: 600,
                              color: progressPercent > 40 ? "#fff" : "#1e3a8a",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {hasMaterials ? "📦 " : ""}
                            {progressPercent}%
                          </span>
                        </div>
                      )}
                    </div>

                    {isExpanded &&
                      children.map((ch) => (
                        <div
                          key={ch.id}
                          style={{
                            height: 32,
                            position: "relative",
                            backgroundColor: "#fafaf9",
                            borderBottom: "1px solid #f1f5f9",
                          }}
                        >
                          {startD && widthPx > 0 && (
                            <div
                              style={{
                                position: "absolute",
                                top: 10,
                                left: leftPx + 2,
                                width: Math.max(8, widthPx - 4),
                                height: 10,
                                backgroundColor: "#cbd5e1",
                                borderRadius: 3,
                              }}
                            />
                          )}
                        </div>
                      ))}
                  </Fragment>
                );
              })}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
