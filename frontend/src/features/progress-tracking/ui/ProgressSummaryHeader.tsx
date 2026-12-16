import type { Contractor } from "../../../types/estimate";
import { formatMoney } from "../../../utils/estimateCalculations";
import type { ProgressCategoryTab } from "../model/progressItemsOrder";

interface ProgressStats {
  totalCostPlan: number;
  totalCostDone: number;
  totalClientPlan: number;
  totalClientDone: number;
  overallPercent: number;
  overrunCount: number;
}

interface TabCounts {
  works: number;
  materials: number;
  machinery_overhead: number;
  all: number;
}

interface ProgressSummaryHeaderProps {
  projectName: string;
  stats: ProgressStats;
  activeTab: ProgressCategoryTab;
  tabCounts: TabCounts;
  contractors: Contractor[];
  selectedContractorId: string;
  searchQuery: string;
  onTabChange: (tab: ProgressCategoryTab) => void;
  onContractorChange: (id: string) => void;
  onSearchChange: (q: string) => void;
  onBackToProjects: () => void;
  onBackToEstimate: () => void;
}

export function ProgressSummaryHeader({
  projectName,
  stats,
  activeTab,
  tabCounts,
  contractors,
  selectedContractorId,
  searchQuery,
  onTabChange,
  onContractorChange,
  onSearchChange,
  onBackToProjects,
  onBackToEstimate,
}: ProgressSummaryHeaderProps) {
  const tabs: Array<{ id: ProgressCategoryTab; label: string; count: number }> =
    [
      { id: "works", label: "🔨 Работы", count: tabCounts.works },
      { id: "materials", label: "📦 Материалы", count: tabCounts.materials },
      {
        id: "machinery_overhead",
        label: "🚜 Механизмы и накладные",
        count: tabCounts.machinery_overhead,
      },
      { id: "all", label: "📋 Все позиции", count: tabCounts.all },
    ];

  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={onBackToProjects}
            style={{
              padding: "8px 14px",
              fontSize: 14,
              cursor: "pointer",
              borderRadius: 6,
              border: "1px solid #cbd5e1",
              backgroundColor: "#f8fafc",
            }}
          >
            ← К списку проектов
          </button>

          <button
            onClick={onBackToEstimate}
            style={{
              padding: "8px 14px",
              fontSize: 14,
              fontWeight: 600,
              color: "#1e40af",
              cursor: "pointer",
              borderRadius: 6,
              border: "1px solid #bfdbfe",
              backgroundColor: "#eff6ff",
            }}
          >
            📝 Вернуться в смету
          </button>
        </div>

        {stats.overrunCount > 0 && (
          <div
            style={{
              padding: "6px 12px",
              fontSize: 13,
              fontWeight: 600,
              color: "#b91c1c",
              backgroundColor: "#fee2e2",
              border: "1px solid #fecaca",
              borderRadius: 6,
            }}
          >
            ⚠ Обнаружен перерасход по позициям: {stats.overrunCount} шт.
          </div>
        )}
      </div>

      {/* Сводная карточка прогресса */}
      <div
        style={{
          padding: 18,
          marginBottom: 14,
          backgroundColor: "#f1f5f9",
          borderRadius: 8,
          border: "1px solid #e2e8f0",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: 16,
            marginBottom: 14,
          }}
        >
          <div>
            <h1 style={{ margin: "0 0 4px 0", fontSize: 22 }}>
              📊 Выполнение: {projectName}
            </h1>
            <div style={{ fontSize: 14, color: "#475569" }}>
              Раздельный учёт выполнения работ, расхода материалов, механизмов и
              накладных
            </div>
          </div>

          <div style={{ display: "flex", gap: 24, textAlign: "right" }}>
            <div>
              <div style={{ fontSize: 12, color: "#64748b" }}>
                Выполнено (себестоимость):
              </div>
              <div style={{ fontSize: 18, fontWeight: 700, color: "#0f172a" }}>
                {formatMoney(stats.totalCostDone)}{" "}
                <span
                  style={{ fontSize: 13, fontWeight: 400, color: "#64748b" }}
                >
                  из {formatMoney(stats.totalCostPlan)}
                </span>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, color: "#64748b" }}>
                Закрыто для заказчика:
              </div>
              <div style={{ fontSize: 18, fontWeight: 700, color: "#16a34a" }}>
                {formatMoney(stats.totalClientDone)}{" "}
                <span
                  style={{ fontSize: 13, fontWeight: 400, color: "#64748b" }}
                >
                  из {formatMoney(stats.totalClientPlan)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 13,
              fontWeight: 600,
              marginBottom: 6,
              color: "#1e293b",
            }}
          >
            <span>Прогресс по выбранной вкладке</span>
            <span
              style={{
                color: stats.overallPercent > 100 ? "#dc2626" : "#1e293b",
              }}
            >
              {stats.overallPercent}%
            </span>
          </div>
          <div
            style={{
              width: "100%",
              height: 12,
              backgroundColor: "#cbd5e1",
              borderRadius: 999,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${Math.min(100, stats.overallPercent)}%`,
                height: "100%",
                backgroundColor:
                  stats.overallPercent > 100
                    ? "#dc2626"
                    : stats.overallPercent >= 100
                      ? "#16a34a"
                      : "#2563eb",
                transition: "width 0.25s ease",
              }}
            />
          </div>
        </div>
      </div>

      {/* Вкладки категорий прогресса */}
      <div
        style={{
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          marginBottom: 14,
        }}
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              style={{
                padding: "9px 16px",
                fontSize: 14,
                fontWeight: isActive ? 700 : 500,
                color: isActive ? "#fff" : "#334155",
                backgroundColor: isActive ? "#2563eb" : "#fff",
                border: isActive ? "1px solid #2563eb" : "1px solid #cbd5e1",
                borderRadius: 8,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span>{tab.label}</span>
              <span
                style={{
                  padding: "1px 7px",
                  fontSize: 12,
                  borderRadius: 999,
                  backgroundColor: isActive
                    ? "rgba(255,255,255,0.2)"
                    : "#f1f5f9",
                  color: isActive ? "#fff" : "#475569",
                }}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Фильтры по подрядчику и поиску */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          marginBottom: 18,
          padding: "10px 14px",
          backgroundColor: "#fff",
          border: "1px solid #e2e8f0",
          borderRadius: 8,
        }}
      >
        <span style={{ fontSize: 14, fontWeight: 600, color: "#334155" }}>
          Подрядчик:
        </span>
        <select
          value={selectedContractorId}
          onChange={(e) => onContractorChange(e.target.value)}
          style={{
            padding: "7px 12px",
            fontSize: 14,
            border: "1px solid #cbd5e1",
            borderRadius: 6,
            backgroundColor: "#f8fafc",
            minWidth: 220,
          }}
        >
          <option value="ALL">Все подрядчики</option>
          <option value="">— Без подрядчика —</option>
          {contractors.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="🔍 Поиск по наименованию..."
          style={{
            flex: 1,
            padding: "7px 12px",
            fontSize: 14,
            border: "1px solid #cbd5e1",
            borderRadius: 6,
          }}
        />
      </div>
    </>
  );
}
