import type { Item, Project } from "../../../types/estimate";

export interface WorkScheduleMeta {
  work: Item;
  estimateNumber: string;
  children: Item[];
  laborHours: number;
  hasMaterials: boolean;
  hasMechanisms: boolean;
  hasOverheads: boolean;
  progressPercent: number;
}

export function parseISODate(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatISODate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysUTC(date: Date, days: number): Date {
  const res = new Date(date.getTime());
  res.setUTCDate(res.getUTCDate() + days);
  return res;
}

export function diffDaysUTC(start: Date, end: Date): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((end.getTime() - start.getTime()) / msPerDay);
}

export function analyzeWorkResources(
  work: Item,
  allSectionItems: Item[],
  estimateNumber: string,
): WorkScheduleMeta {
  const children = allSectionItems.filter((c) => c.parent_id === work.id);

  let laborHours = 0;
  let hasMaterials = false;
  let hasMechanisms = false;
  let hasOverheads = false;

  for (const ch of children) {
    const t = (ch.type || "").toLowerCase();
    if (t === "люди") {
      laborHours += Number(ch.quantity) || 0;
    } else if (t === "материал") {
      hasMaterials = true;
    } else if (t === "механизм") {
      hasMechanisms = true;
    } else if (t === "накладные") {
      hasOverheads = true;
    }
  }

  let progressPercent = 0;
  if (children.length > 0) {
    const sumPlan = children.reduce(
      (s, c) => s + (Number(c.total_cost) || 0),
      0,
    );
    const sumDone = children.reduce((s, c) => {
      const q = Number(c.quantity) || 0;
      const d = Number(c.completed_quantity) || 0;
      return s + (q > 0 ? (Number(c.total_cost) || 0) * (d / q) : 0);
    }, 0);
    progressPercent =
      sumPlan > 0 ? Math.round((sumDone / sumPlan) * 1000) / 10 : 0;
  } else {
    const q = Number(work.quantity) || 0;
    const d = Number(work.completed_quantity) || 0;
    progressPercent = q > 0 ? Math.round((d / q) * 1000) / 10 : 0;
  }

  return {
    work,
    estimateNumber,
    children,
    laborHours: Math.round(laborHours * 100) / 100,
    hasMaterials,
    hasMechanisms,
    hasOverheads,
    progressPercent,
  };
}

export function buildTimelineBounds(project: Project): {
  timelineStart: Date;
  timelineEnd: Date;
  days: Date[];
} {
  let minDate: Date | null = null;
  let maxDate: Date | null = null;

  for (const sec of project.sections || []) {
    for (const item of sec.items || []) {
      const s = parseISODate(item.start_date);
      const e = parseISODate(item.end_date);
      if (s && (!minDate || s < minDate)) minDate = s;
      if (e && (!maxDate || e > maxDate)) maxDate = e;
    }
  }

  const today = new Date();
  const todayUTC = new Date(
    Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()),
  );

  const start = minDate ? addDaysUTC(minDate, -2) : addDaysUTC(todayUTC, -2);
  const rawEnd = maxDate ? addDaysUTC(maxDate, 5) : addDaysUTC(start, 29);
  const totalDays = Math.max(21, diffDaysUTC(start, rawEnd) + 1);
  const end = addDaysUTC(start, totalDays - 1);

  const days: Date[] = [];
  for (let i = 0; i < totalDays; i++) {
    days.push(addDaysUTC(start, i));
  }

  return { timelineStart: start, timelineEnd: end, days };
}
