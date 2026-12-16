import type { Project } from "../../../types/estimate";

export type StageGroupFilter =
  | "ALL"
  | "PRE_ESTIMATE"
  | "ESTIMATION"
  | "CONSTRUCTION"
  | "WARRANTY";

interface ExecutiveDashboardBarProps {
  projects: Project[];
  activeGroup: StageGroupFilter;
  onSelectGroup: (group: StageGroupFilter) => void;
}

export function ExecutiveDashboardBar({
  projects,
  activeGroup,
  onSelectGroup,
}: ExecutiveDashboardBarProps) {
  const preEstimate = projects.filter((p) =>
    [
      "lead",
      "measurement",
      "design",
      "architecture",
      "client_approval",
    ].includes(p.stage || "lead"),
  );
  const estimation = projects.filter((p) =>
    ["estimation", "optimization", "contract"].includes(p.stage || ""),
  );
  const construction = projects.filter((p) =>
    ["construction", "handover"].includes(p.stage || ""),
  );
  const warranty = projects.filter((p) => p.stage === "warranty");

  const cards: Array<{
    id: StageGroupFilter;
    title: string;
    count: number;
    subtitle: string;
    color: string;
    bg: string;
  }> = [
    {
      id: "ALL",
      title: "📊 Все активные объекты",
      count: projects.filter((p) => p.stage !== "closed").length,
      subtitle: "Показать всю воронку",
      color: "#0f172a",
      bg: "#f8fafc",
    },
    {
      id: "PRE_ESTIMATE",
      title: "🎨 Замер, Дизайн и Проект",
      count: preEstimate.length,
      subtitle: "Этапы 1–5 (до осмечивания)",
      color: "#6d28d9",
      bg: "#f5f3ff",
    },
    {
      id: "ESTIMATION",
      title: "🧮 Смета, Защита и Договор",
      count: estimation.length,
      subtitle: "Этапы 6–8 (подготовка к старту)",
      color: "#1d4ed8",
      bg: "#eff6ff",
    },
    {
      id: "CONSTRUCTION",
      title: "🚧 В стройке и на сдаче",
      count: construction.length,
      subtitle: "Этапы 9–10 (активные объекты)",
      color: "#15803d",
      bg: "#f0fdf4",
    },
    {
      id: "WARRANTY",
      title: "🛡️ На гарантии",
      count: warranty.length,
      subtitle: "Этап 11 (сервисный контроль)",
      color: "#4338ca",
      bg: "#eef2ff",
    },
  ];

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
        gap: 10,
        marginBottom: 14,
      }}
    >
      {cards.map((c) => {
        const isSelected = activeGroup === c.id;
        return (
          <div
            key={c.id}
            onClick={() =>
              onSelectGroup(isSelected && c.id !== "ALL" ? "ALL" : c.id)
            }
            style={{
              padding: "10px 14px",
              borderRadius: 8,
              backgroundColor: c.bg,
              border: isSelected ? `2px solid ${c.color}` : "1px solid #cbd5e1",
              cursor: "pointer",
              transition: "all 0.15s ease",
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, color: c.color }}>
              {c.title}
            </div>
            <div
              style={{
                fontSize: 22,
                fontWeight: 800,
                color: "#0f172a",
                margin: "2px 0",
              }}
            >
              {c.count}
            </div>
            <div style={{ fontSize: 11, color: "#64748b" }}>{c.subtitle}</div>
          </div>
        );
      })}
    </div>
  );
}
