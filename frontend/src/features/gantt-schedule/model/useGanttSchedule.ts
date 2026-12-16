import { useMemo, useState } from "react";
import { estimateApi } from "../../../api/estimateApi";
import type { Contractor, Item, Project } from "../../../types/estimate";
import {
  addDaysUTC,
  buildTimelineBounds,
  formatISODate,
  parseISODate,
} from "./ganttUtils";

export interface ScheduleDraft {
  start_date: string | null;
  end_date: string | null;
  duration_days: number;
  workers_count: number;
}

interface UseGanttScheduleParams {
  project: Project;
  contractors: Contractor[];
  onProjectChange: React.Dispatch<React.SetStateAction<Project | null>>;
}

export function useGanttSchedule({
  project,
  contractors,
  onProjectChange,
}: UseGanttScheduleParams) {
  const [selectedContractorId, setSelectedContractorId] =
    useState<string>("ALL");
  const [dayWidth, setDayWidth] = useState<number>(28);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [expandedWorkIds, setExpandedWorkIds] = useState<
    Record<string, boolean>
  >({});
  const [draftMap, setDraftMap] = useState<Record<string, ScheduleDraft>>({});

  const isProjectLocked = project.status === "in_progress";
  const pendingCount = Object.keys(draftMap).length;

  const contractorMap = useMemo(() => {
    const map = new Map<string, Contractor>();
    (contractors || []).forEach((c) => map.set(c.id, c));
    return map;
  }, [contractors]);

  const effectiveProject = useMemo<Project>(() => {
    if (pendingCount === 0) return project;
    return {
      ...project,
      sections: (project.sections || []).map((sec) => ({
        ...sec,
        items: (sec.items || []).map((it) => {
          const draft = draftMap[it.id];
          return draft ? { ...it, ...draft } : it;
        }),
      })),
    };
  }, [project, draftMap, pendingCount]);

  const { timelineStart, days } = useMemo(
    () => buildTimelineBounds(effectiveProject),
    [effectiveProject],
  );
  const todayStr = useMemo(() => formatISODate(new Date()), []);

  const handleScheduleFieldChange = (
    work: Item,
    patch: {
      start_date?: string | null;
      duration_days?: number;
      workers_count?: number;
    },
  ) => {
    const current = draftMap[work.id] || {
      start_date: work.start_date || null,
      end_date: work.end_date || null,
      duration_days: work.duration_days || 1,
      workers_count: work.workers_count || 1,
    };

    const nextStart =
      patch.start_date !== undefined ? patch.start_date : current.start_date;
    const nextDuration =
      patch.duration_days !== undefined
        ? Math.max(1, patch.duration_days)
        : current.duration_days;
    const nextWorkers =
      patch.workers_count !== undefined
        ? Math.max(1, patch.workers_count)
        : current.workers_count;

    let nextEnd: string | null = current.end_date;
    if (nextStart) {
      const parsedStart = parseISODate(nextStart);
      if (parsedStart) {
        nextEnd = formatISODate(addDaysUTC(parsedStart, nextDuration - 1));
      }
    } else {
      nextEnd = null;
    }

    setDraftMap((prev) => ({
      ...prev,
      [work.id]: {
        start_date: nextStart,
        end_date: nextEnd,
        duration_days: nextDuration,
        workers_count: nextWorkers,
      },
    }));
  };

  const handleApplyChanges = async () => {
    const entries = Object.entries(draftMap);
    if (entries.length === 0) return;

    setIsSaving(true);
    try {
      const allItemsById = new Map<string, Item>();
      (project.sections || []).forEach((s) =>
        (s.items || []).forEach((it) => allItemsById.set(it.id, it)),
      );

      await Promise.all(
        entries.map(([itemId, draft]) => {
          const orig = allItemsById.get(itemId);
          return estimateApi.updateItemSchedule(itemId, {
            start_date: draft.start_date,
            end_date: draft.end_date,
            duration_days: draft.duration_days,
            workers_count: draft.workers_count,
            schedule_order: orig?.schedule_order ?? null,
            is_milestone: Boolean(orig?.is_milestone),
          });
        }),
      );

      onProjectChange(effectiveProject);
      setDraftMap({});
    } catch (err: any) {
      alert(err?.message || "Ошибка при сохранении изменений графика");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDiscardChanges = () => {
    setDraftMap({});
  };

  const handleAutoCalculate = async (startDate: string) => {
    if (
      pendingCount > 0 &&
      !window.confirm(
        "Несохранённые изменения будут перезаписаны авторасчётом. Продолжить?",
      )
    ) {
      return;
    }

    setIsCalculating(true);
    try {
      const updatedProject = await estimateApi.autoCalculateSchedule(
        project.id,
        startDate,
      );
      setDraftMap({});
      onProjectChange(updatedProject);
    } catch (err: any) {
      alert(err?.message || "Не удалось выполнить авторасчёт графика");
    } finally {
      setIsCalculating(false);
    }
  };

  const handleSafeBack = (callback: () => void) => {
    if (
      pendingCount > 0 &&
      !window.confirm(
        "Есть несохранённые изменения в графике работ. Выйти без сохранения?",
      )
    ) {
      return;
    }
    callback();
  };

  const toggleExpandWork = (workId: string) => {
    setExpandedWorkIds((prev) => ({ ...prev, [workId]: !prev[workId] }));
  };

  return {
    selectedContractorId,
    setSelectedContractorId,
    dayWidth,
    setDayWidth,
    isCalculating,
    isSaving,
    expandedWorkIds,
    draftMap,
    isProjectLocked,
    pendingCount,
    contractorMap,
    effectiveProject,
    timelineStart,
    days,
    todayStr,
    handleScheduleFieldChange,
    handleApplyChanges,
    handleDiscardChanges,
    handleAutoCalculate,
    handleSafeBack,
    toggleExpandWork,
  };
}
