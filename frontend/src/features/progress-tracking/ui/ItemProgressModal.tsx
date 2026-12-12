import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { estimateApi } from "../../../api/estimateApi"
import type { Item, ProgressEntry } from "../../../types/estimate"
import { formatMoney } from "../../../utils/estimateCalculations"


interface ItemProgressModalProps {
  item: Item | null
  onClose: () => void
  onTotalUpdated: (itemId: string, newCompletedQty: number) => void
  onClosedUpdated: (itemId: string, isClosed: boolean, closedDate: string | null) => void
}

interface DraftLog extends ProgressEntry {
  isNew?: boolean
}

export function ItemProgressModal({
  item,
  onClose,
  onTotalUpdated,
  onClosedUpdated
}: ItemProgressModalProps) {
  const [logs, setLogs] = useState<DraftLog[]>([])
  const [deletedLogIds, setDeletedLogIds] = useState<string[]>([])
  const [loading, setLoading] = useState(false)

  const [workDate, setWorkDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [qtyInput, setQtyInput] = useState("")
  const [percentInput, setPercentInput] = useState("")
  const [note, setNote] = useState("")

  // Локальный черновик статуса завершения
  const [draftIsClosed, setDraftIsClosed] = useState(false)
  const [draftCloseDate, setDraftCloseDate] = useState(() => new Date().toISOString().slice(0, 10))

  const [applying, setApplying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!item) return
    const today = new Date().toISOString().slice(0, 10)
    setWorkDate(today)
    setDraftIsClosed(Boolean(item.is_closed))
    setDraftCloseDate(item.closed_date || today)
    setDeletedLogIds([])
    setQtyInput("")
    setPercentInput("")
    setNote("")
    setError(null)

    let active = true
    setLoading(true)
    estimateApi
      .getItemProgressLogs(item.id)
      .then((data) => {
        if (active) setLogs(data || [])
      })
      .catch((err: any) => {
        if (active) setError(err.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", handleKeyDown)

    return () => {
      active = false
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [item, onClose])

  if (!item) return null

  const planQty = Number(item.quantity) || 0
  const totalDone =
    Math.round(logs.reduce((s, l) => s + (Number(l.quantity) || 0), 0) * 1000) / 1000
  const remainingQty = Math.max(0, Math.round((planQty - totalDone) * 1000) / 1000)
  const totalPercent = planQty > 0 ? Math.round((totalDone / planQty) * 1000) / 10 : 0
  const isOverrun = planQty > 0 && totalDone > planQty

  const handleQtyChange = (val: string) => {
    setQtyInput(val)
    const num = Number(val.replace(",", "."))
    if (!isNaN(num) && planQty > 0) {
      setPercentInput(String(Math.round((num / planQty) * 1000) / 10))
    } else {
      setPercentInput("")
    }
  }

  const handlePercentChange = (val: string) => {
    setPercentInput(val)
    const pct = Number(val.replace(",", "."))
    if (!isNaN(pct) && planQty > 0) {
      setQtyInput(String(Math.round(planQty * (pct / 100) * 1000) / 1000))
    } else {
      setQtyInput("")
    }
  }

  // Добавляем этап только в локальный список (без сохранения в БД до нажатия «Применить»)
  const handleAddStageToDraft = (e: React.FormEvent) => {
    e.preventDefault()
    const qty = Number(qtyInput.replace(",", "."))
    if (isNaN(qty) || qty <= 0) {
      setError("Введите объём или процент выполнения больше 0")
      return
    }
    setError(null)
    const newEntry: DraftLog = {
      id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      item_id: item.id,
      work_date: workDate,
      quantity: qty,
      note: note.trim(),
      isNew: true
    }
    setLogs((prev) =>
      [...prev, newEntry].sort((a, b) => a.work_date.localeCompare(b.work_date))
    )
    setQtyInput("")
    setPercentInput("")
    setNote("")
  }

  // Помечаем этап на удаление в локальном черновике
  const handleDeleteStageFromDraft = (log: DraftLog) => {
    setLogs((prev) => prev.filter((l) => l.id !== log.id))
    if (!log.isNew) {
      setDeletedLogIds((prev) => [...prev, log.id])
    }
  }

  // Сохраняем все накопленные изменения на сервер по кнопке «Применить»
  const handleApplyAll = async () => {
    setApplying(true)
    setError(null)
    try {
      let latestTotal = Number(item.completed_quantity) || 0
      let hasProgressChanges = false

      // 1. Удаляем этапы, которые пользователь убрал из списка
      for (const delId of deletedLogIds) {
        const res = await estimateApi.deleteItemProgressEntry(delId)
        latestTotal = res.completed_quantity
        hasProgressChanges = true
      }

      // 2. Создаём новые добавленные этапы
      const newLogs = logs.filter((l) => l.isNew)
      for (const entry of newLogs) {
        const res = await estimateApi.addItemProgressEntry(
          item.id,
          entry.work_date,
          entry.quantity,
          entry.note
        )
        latestTotal = res.completed_quantity
        hasProgressChanges = true
      }

      if (hasProgressChanges) {
        onTotalUpdated(item.id, latestTotal)
      }

      // 3. Обновляем статус завершения / дату, если они изменились
      const wasClosed = Boolean(item.is_closed)
      const oldDate = item.closed_date || null
      const nextDate = draftIsClosed ? draftCloseDate : null

      if (wasClosed !== draftIsClosed || (draftIsClosed && oldDate !== nextDate)) {
        await estimateApi.setItemClosed(item.id, draftIsClosed, nextDate)
        onClosedUpdated(item.id, draftIsClosed, nextDate)
      }

      onClose()
    } catch (err: any) {
      setError(err.message || "Ошибка при применении изменений")
    } finally {
      setApplying(false)
    }
  }

  return createPortal(
    <div
      onClick={(e) => {
        e.stopPropagation()
        if (!applying) onClose()
      }}
      onKeyDown={(e) => e.stopPropagation()}
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1100,
        padding: 20
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 740,
          maxHeight: "90vh",
          backgroundColor: "#fff",
          borderRadius: 10,
          boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.15)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden"
        }}
      >
        {/* Шапка */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            padding: "14px 18px",
            borderBottom: "1px solid #e2e8f0",
            backgroundColor: "#f8fafc"
          }}
        >
          <div>
            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 2 }}>
              📅 Журнал поэтапного выполнения
            </div>
            <h3 style={{ margin: 0, fontSize: 16, color: "#0f172a" }}>{item.description}</h3>
          </div>
          <button
            type="button"
            disabled={applying}
            onClick={onClose}
            style={{
              width: 30,
              height: 30,
              borderRadius: 6,
              border: "1px solid #cbd5e1",
              backgroundColor: "#fff",
              cursor: "pointer",
              fontWeight: 700
            }}
          >
            ✕
          </button>
        </div>

        {/* Сводка по позиции */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 10,
            padding: "12px 18px",
            backgroundColor: isOverrun ? "#fef2f2" : "#eff6ff",
            borderBottom: "1px solid #dbeafe",
            fontSize: 13
          }}
        >
          <div>
            <div style={{ color: "#64748b", fontSize: 11 }}>План по смете:</div>
            <strong>
              {planQty} {item.unit}
            </strong>
          </div>
          <div>
            <div style={{ color: "#64748b", fontSize: 11 }}>Выполнено всего:</div>
            <strong style={{ color: isOverrun ? "#dc2626" : "#16a34a" }}>
              {totalDone} {item.unit} ({totalPercent}%)
            </strong>
          </div>
          <div>
            <div style={{ color: "#64748b", fontSize: 11 }}>
              {isOverrun ? "Перерасход:" : "Остаток:"}
            </div>
            <strong style={{ color: isOverrun ? "#dc2626" : "#0f172a" }}>
              {isOverrun
                ? `+${Math.round((totalDone - planQty) * 1000) / 1000} ${item.unit}`
                : `${remainingQty} ${item.unit}`}
            </strong>
          </div>
          <div>
            <div style={{ color: "#64748b", fontSize: 11 }}>Закрыто на сумму:</div>
            <strong>
              {formatMoney(
                planQty > 0
                  ? Math.round((Number(item.total_cost) || 0) * (totalDone / planQty) * 100) / 100
                  : 0
              )}
            </strong>
          </div>
        </div>

        {error && (
          <div style={{ padding: "8px 18px", backgroundColor: "#fee2e2", color: "#b91c1c", fontSize: 13 }}>
            {error}
          </div>
        )}

        {/* Форма добавления нового этапа в список */}
        <form
          onSubmit={handleAddStageToDraft}
          style={{
            padding: "14px 18px",
            borderBottom: "1px solid #e2e8f0",
            backgroundColor: "#fff"
          }}
        >
                    <div style={{ fontSize: 13, fontWeight: 600, color: "#1e293b", marginBottom: 8 }}>
            + Добавить этап в список (сохранится после нажатия «Применить»)
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "140px 115px 100px 1fr auto",
              gap: 8,
              alignItems: "end"
            }}
          >
            <div>
              <label style={{ display: "block", fontSize: 11, color: "#64748b", marginBottom: 3 }}>
                Дата этапа
              </label>
              <input
                type="date"
                required
                value={workDate}
                onChange={(e) => setWorkDate(e.target.value)}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "6px 8px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 5,
                  fontSize: 13
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: 11, color: "#64748b", marginBottom: 3 }}>
                Объём ({item.unit})
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={qtyInput}
                onChange={(e) => handleQtyChange(e.target.value)}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "6px 8px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 5,
                  fontSize: 13
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: 11, color: "#64748b", marginBottom: 3 }}>
                Процент (%)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="20%"
                value={percentInput}
                onChange={(e) => handlePercentChange(e.target.value)}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "6px 8px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 5,
                  fontSize: 13
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: 11, color: "#64748b", marginBottom: 3 }}>
                Комментарий (необязательно)
              </label>
              <input
                type="text"
                placeholder="Например: 1 этап, монтаж стояков"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "6px 8px",
                  border: "1px solid #cbd5e1",
                  borderRadius: 5,
                  fontSize: 13
                }}
              />
            </div>

            <button
              type="submit"
              style={{
                padding: "7px 14px",
                fontSize: 13,
                fontWeight: 600,
                color: "#0369a1",
                backgroundColor: "#e0f2fe",
                border: "1px solid #bae6fd",
                borderRadius: 5,
                cursor: "pointer"
              }}
            >
              + В список
            </button>
          </div>
        </form>

        {/* Таблица истории этапов */}
        <div style={{ flex: 1, overflowY: "auto", padding: "12px 18px" }}>
          {loading ? (
            <div style={{ textAlign: "center", padding: 24, color: "#64748b" }}>
              Загрузка истории...
            </div>
          ) : logs.length === 0 ? (
            <div style={{ textAlign: "center", padding: 28, color: "#64748b", fontSize: 13 }}>
              По этой позиции ещё нет этапов. Добавьте этап выше и нажмите «Применить».
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr
                  style={{
                    backgroundColor: "#f8fafc",
                    borderBottom: "2px solid #e2e8f0",
                    textAlign: "left",
                    color: "#475569"
                  }}
                >
                  <th style={{ padding: "8px 10px", width: 125 }}>Дата</th>
                  <th style={{ padding: "8px 10px", width: 110 }}>Объём</th>
                  <th style={{ padding: "8px 10px", width: 90 }}>Доля (%)</th>
                  <th style={{ padding: "8px 10px", width: 130, textAlign: "right" }}>Сумма (₽)</th>
                  <th style={{ padding: "8px 10px" }}>Комментарий</th>
                  <th style={{ padding: "8px 10px", width: 50, textAlign: "center" }}></th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const pct =
                    planQty > 0 ? Math.round((log.quantity / planQty) * 1000) / 10 : 0
                  const stageMoney =
                    planQty > 0
                      ? Math.round((Number(item.total_cost) || 0) * (log.quantity / planQty) * 100) /
                        100
                      : 0

                  return (
                    <tr
                      key={log.id}
                      style={{
                        borderBottom: "1px solid #f1f5f9",
                        backgroundColor: log.isNew ? "#f0f9ff" : "#fff"
                      }}
                    >
                      <td style={{ padding: "8px 10px", fontWeight: 600 }}>
                        {log.work_date}
                        {log.isNew && (
                          <span
                            style={{
                              marginLeft: 6,
                              padding: "1px 4px",
                              fontSize: 10,
                              borderRadius: 3,
                              backgroundColor: "#bae6fd",
                              color: "#0369a1"
                            }}
                          >
                            новый
                          </span>
                        )}
                      </td>
                      <td style={{ padding: "8px 10px" }}>
                        {log.quantity} {item.unit}
                      </td>
                      <td style={{ padding: "8px 10px", color: "#0369a1", fontWeight: 600 }}>
                        {pct}%
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "right" }}>
                        {formatMoney(stageMoney)}
                      </td>
                      <td style={{ padding: "8px 10px", color: "#475569" }}>
                        {log.note || "—"}
                      </td>
                      <td style={{ padding: "8px 10px", textAlign: "center" }}>
                        <button
                          type="button"
                          onClick={() => handleDeleteStageFromDraft(log)}
                          title="Удалить этап из списка"
                          style={{
                            padding: "2px 6px",
                            fontSize: 12,
                            color: "#dc2626",
                            backgroundColor: "#fee2e2",
                            border: "1px solid #fecaca",
                            borderRadius: 4,
                            cursor: "pointer"
                          }}
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Блок завершения позиции */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "10px 18px",
            borderTop: "1px solid #e2e8f0",
            backgroundColor: draftIsClosed ? "#f0fdf4" : "#fff"
          }}
        >
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 600,
              color: draftIsClosed ? "#166534" : "#334155"
            }}
          >
            <input
              type="checkbox"
              checked={draftIsClosed}
              onChange={(e) => setDraftIsClosed(e.target.checked)}
              style={{ width: 16, height: 16, cursor: "pointer" }}
            />
            <span>Позиция полностью завершена</span>
          </label>

          {draftIsClosed && (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 12, color: "#475569" }}>Дата завершения:</span>
              <input
                type="date"
                value={draftCloseDate}
                onChange={(e) => setDraftCloseDate(e.target.value)}
                style={{
                  padding: "5px 8px",
                  border: "1px solid #86efac",
                  borderRadius: 5,
                  fontSize: 13
                }}
              />
            </div>
          )}
        </div>

        {/* Нижние кнопки: Отменить и Применить */}
                <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: 10,
            padding: "12px 18px",
            borderTop: "1px solid #e2e8f0",
            backgroundColor: "#f8fafc"
          }}
        >
          <button
            type="button"
            disabled={applying}
            onClick={onClose}
            style={{
              padding: "8px 16px",
              fontSize: 13,
              fontWeight: 600,
              color: "#475569",
              backgroundColor: "#fff",
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              cursor: "pointer"
            }}
          >
            Отменить
          </button>

          <button
            type="button"
            disabled={applying}
            onClick={handleApplyAll}
            style={{
              padding: "8px 18px",
              fontSize: 13,
              fontWeight: 600,
              color: "#fff",
              backgroundColor: "#2563eb",
              border: "none",
              borderRadius: 6,
              cursor: "pointer"
            }}
          >
            {applying ? "Сохранение..." : "✓ Применить"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
