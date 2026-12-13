import { estimateApi } from "../../../api/estimateApi"

interface EstimateTopBarProps {
  projectId: string
  projectName: string
  projectStatus: "draft" | "in_progress"
  isInWork: boolean
  onBack: () => void
  onStatusChange: (nextStatus: "draft" | "in_progress") => void
  onOpenSchedule: () => void
  onOpenSupply: () => void
  onOpenProgress: () => void
  onOpenActs: () => void
}

export function EstimateTopBar({
  projectId,
  projectName,
  projectStatus,
  isInWork,
  onBack,
  onStatusChange,
  onOpenSchedule,
  onOpenSupply,
  onOpenProgress,
  onOpenActs
}: EstimateTopBarProps) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 10,
        marginBottom: 16
      }}
    >
      <button
        onClick={onBack}
        style={{
          padding: "8px 14px",
          fontSize: 14,
          cursor: "pointer",
          borderRadius: 6,
          border: "1px solid #cbd5e1",
          backgroundColor: "#f8fafc"
        }}
      >
        ← Назад к списку проектов
      </button>

      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            padding: "5px 10px",
            borderRadius: 6,
            border: "1px solid #cbd5e1",
            backgroundColor: isInWork ? "#fef3c7" : "#f8fafc"
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 600, color: "#334155" }}>Статус:</span>
          <select
            value={projectStatus}
            onChange={(e) => onStatusChange(e.target.value as "draft" | "in_progress")}
            style={{
              padding: "4px 8px",
              fontSize: 13,
              fontWeight: 600,
              borderRadius: 4,
              border: "1px solid #cbd5e1",
              backgroundColor: "#fff",
              cursor: "pointer"
            }}
          >
            <option value="draft">📝 В разработке</option>
            <option value="in_progress">🚧 В работе</option>
          </select>
        </div>

        <button
          onClick={onOpenSchedule}
          title="Открыть календарный график работ (диаграмму Ганта)"
          style={{
            padding: "8px 14px",
            fontSize: 14,
            fontWeight: 600,
            color: "#0f172a",
            backgroundColor: "#e0f2fe",
            border: "1px solid #bae6fd",
            borderRadius: 6,
            cursor: "pointer"
          }}
        >
          📅 График работ
        </button>

        <button
          onClick={onOpenSupply}
          title="Планирование закупок, приход материалов и контроль перерасхода"
          style={{
            padding: "8px 14px",
            fontSize: 14,
            fontWeight: 600,
            color: "#065f46",
            backgroundColor: "#d1fae5",
            border: "1px solid #a7f3d0",
            borderRadius: 6,
            cursor: "pointer"
          }}
        >
          🚚 Снабжение
        </button>

        <button
          disabled={!isInWork}
          onClick={onOpenProgress}
          title={
            isInWork
              ? "Открыть учёт выполнения работ"
              : "Переведите смету в статус «В работе», чтобы фиксировать прогресс"
          }
          style={{
            padding: "8px 14px",
            fontSize: 14,
            fontWeight: 600,
            color: "#fff",
            backgroundColor: isInWork ? "#2563eb" : "#94a3b8",
            border: "none",
            borderRadius: 6,
            cursor: isInWork ? "pointer" : "not-allowed"
          }}
        >
          📊 Прогресс выполнения
        </button>

        <button
          disabled={!isInWork}
          onClick={onOpenActs}
          title={
            isInWork
              ? "Формирование актов КС-2 и справок КС-3 для заказчика и подрядчиков"
              : "Переведите смету в статус «В работе», чтобы формировать акты"
          }
          style={{
            padding: "8px 14px",
            fontSize: 14,
            fontWeight: 600,
            color: isInWork ? "#1e3a8a" : "#fff",
            backgroundColor: isInWork ? "#dbeafe" : "#94a3b8",
            border: isInWork ? "1px solid #93c5fd" : "none",
            borderRadius: 6,
            cursor: isInWork ? "pointer" : "not-allowed"
          }}
        >
          📄 Акты КС-2 / 3
        </button>

        <a
          href={estimateApi.getExportUrl(projectId)}
          download={projectName}
          style={{
            padding: "8px 14px",
            fontSize: 14,
            fontWeight: 600,
            color: "#fff",
            backgroundColor: "#16a34a",
            borderRadius: 6,
            textDecoration: "none"
          }}
        >
          ⬇ Скачать (.xlsx)
        </a>
      </div>
    </div>
  )
}
