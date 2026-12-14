import { useEffect, useMemo, useRef, useState } from "react"
import { estimateApi } from "../../../api/estimateApi"
import type { Project, ProjectStage, ProjectStageLog } from "../../../types/estimate"
import { calculateTotals, formatMoney } from "../../../utils/estimateCalculations"
import { CRM_STAGES, getStageMeta, LEAD_SOURCES } from "../model/crmStages"
import { ProjectFilesBlock } from "./ProjectFilesBlock"


interface ProjectCrmModalProps {
  isOpen: boolean
  project: Project | null // null = создание новой заявки (лида)
  onClose: () => void
  onSaved: (saved: Project, isNew: boolean) => void
  onOpenEstimate?: (projectId: string) => void
}

export function ProjectCrmModal({
  isOpen,
  project,
  onClose,
  onSaved,
  onOpenEstimate
}: ProjectCrmModalProps) {
  const isNew = !project

  const [name, setName] = useState("")
  const [stage, setStage] = useState<ProjectStage>("lead")
  const [leadSource, setLeadSource] = useState(LEAD_SOURCES[0])
  const [clientName, setClientName] = useState("")
  const [clientPhone, setClientPhone] = useState("")
  const [objectAddress, setObjectAddress] = useState("")

  // Участники цепочки
  const [managerName, setManagerName] = useState("")
  const [designerName, setDesignerName] = useState("")
  const [architectName, setArchitectName] = useState("")
  const [estimatorName, setEstimatorName] = useState("")
  const [foremanName, setForemanName] = useState("")
  const [supplyManagerName, setSupplyManagerName] = useState("")

  // Комиссии и агентские расходы
  const [managerCommPercent, setManagerCommPercent] = useState(0)
  const [managerCommAmount, setManagerCommAmount] = useState(0)
  const [referralPartnerName, setReferralPartnerName] = useState("")
  const [referralCommPercent, setReferralCommPercent] = useState(0)
  const [referralCommAmount, setReferralCommAmount] = useState(0)

  const [stageNote, setStageNote] = useState("")
  const [logs, setLogs] = useState<ProjectStageLog[]>([])
  const [saving, setSaving] = useState(false)
  const [importingExcel, setImportingExcel] = useState(false)
  const excelInputRef = useRef<HTMLInputElement | null>(null)

  const estimateTotal = useMemo(() => {
    if (!project?.sections?.length) return 0
    return calculateTotals(project.sections).grandTotal
  }, [project])

  useEffect(() => {
    if (!isOpen) return
    if (!project) {
      setName("")
      setStage("lead")
      setLeadSource(LEAD_SOURCES[0])
      setClientName("")
      setClientPhone("")
      setObjectAddress("")
      setManagerName("")
      setDesignerName("")
      setArchitectName("")
      setEstimatorName("")
      setForemanName("")
      setSupplyManagerName("")
      setManagerCommPercent(0)
      setManagerCommAmount(0)
      setReferralPartnerName("")
      setReferralCommPercent(0)
      setReferralCommAmount(0)
      setStageNote("")
      setLogs([])
      return
    }

    setName(project.name || "")
    setStage((project.stage as ProjectStage) || "lead")
    setLeadSource(project.lead_source || LEAD_SOURCES[0])
    setClientName(project.client_name || "")
    setClientPhone(project.client_phone || "")
    setObjectAddress(project.object_address || "")
    setManagerName(project.manager_name || "")
    setDesignerName(project.designer_name || "")
    setArchitectName(project.architect_name || "")
    setEstimatorName(project.estimator_name || "")
    setForemanName(project.foreman_name || "")
    setSupplyManagerName(project.supply_manager_name || "")
    setManagerCommPercent(project.manager_commission_percent || 0)
    setManagerCommAmount(project.manager_commission_amount || 0)
    setReferralPartnerName(project.referral_partner_name || "")
    setReferralCommPercent(project.referral_commission_percent || 0)
    setReferralCommAmount(project.referral_commission_amount || 0)
    setStageNote(project.stage_note || "")

    estimateApi
      .listProjectStageLogs(project.id)
      .then(setLogs)
      .catch(() => {})
  }, [isOpen, project])

  if (!isOpen) return null

  const totalAgentExpenses =
    Math.round((Number(managerCommAmount) + Number(referralCommAmount)) * 100) / 100

  const handleManagerPercentChange = (pct: number) => {
    setManagerCommPercent(pct)
    if (estimateTotal > 0) {
      setManagerCommAmount(Math.round(estimateTotal * (pct / 100) * 100) / 100)
    }
  }

  const handleReferralPercentChange = (pct: number) => {
    setReferralCommPercent(pct)
    if (estimateTotal > 0) {
      setReferralCommAmount(Math.round(estimateTotal * (pct / 100) * 100) / 100)
    }
  }

  const handleExcelFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !project) return
    setImportingExcel(true)
    try {
      const updated = await estimateApi.importExcelIntoProject(project.id, file)
      onSaved(updated, false)
      alert("Смета из Excel успешно загружена в этот объект!")
    } catch (err: any) {
      alert(err?.message || "Ошибка загрузки Excel-сметы")
    } finally {
      setImportingExcel(false)
      if (excelInputRef.current) excelInputRef.current.value = ""
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      alert("Укажите название объекта / заявки")
      return
    }

    setSaving(true)
    try {
      const payload: Partial<Project> = {
        name: name.trim(),
        stage,
        lead_source: leadSource,
        client_name: clientName.trim(),
        client_phone: clientPhone.trim(),
        object_address: objectAddress.trim(),
        manager_name: managerName.trim(),
        designer_name: designerName.trim(),
        architect_name: architectName.trim(),
        estimator_name: estimatorName.trim(),
        foreman_name: foremanName.trim(),
        supply_manager_name: supplyManagerName.trim(),
        manager_commission_percent: Number(managerCommPercent) || 0,
        manager_commission_amount: Number(managerCommAmount) || 0,
        referral_partner_name: referralPartnerName.trim(),
        referral_commission_percent: Number(referralCommPercent) || 0,
        referral_commission_amount: Number(referralCommAmount) || 0,
        stage_note: stageNote.trim()
      }

      if (isNew) {
        const created = await estimateApi.createLeadProject(payload)
        onSaved(created, true)
      } else {
        await estimateApi.updateProjectCRM(project!.id, payload)
        onSaved({ ...project!, ...payload }, false)
      }
      onClose()
    } catch (err: any) {
      alert(err?.message || "Не удалось сохранить карточку")
    } finally {
      setSaving(false)
    }
  }
    return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.55)",
        zIndex: 1300,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 880,
          maxHeight: "92vh",
          backgroundColor: "#fff",
          borderRadius: 10,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 20px 35px rgba(0,0,0,0.25)"
        }}
      >
        <div
          style={{
            padding: "14px 20px",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8
          }}
        >
          <h2 style={{ margin: 0, fontSize: 18 }}>
            {isNew ? "📥 Новая заявка / объект в воронку" : `📋 Карточка объекта: ${project?.name}`}
          </h2>

          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {!isNew && (
              <>
                <input
                  ref={excelInputRef}
                  type="file"
                  accept=".xlsx"
                  onChange={handleExcelFileChange}
                  style={{ display: "none" }}
                />
                <button
                  type="button"
                  disabled={importingExcel}
                  onClick={() => excelInputRef.current?.click()}
                  style={{
                    padding: "6px 12px",
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#065f46",
                    backgroundColor: "#d1fae5",
                    border: "1px solid #a7f3d0",
                    borderRadius: 6,
                    cursor: "pointer"
                  }}
                >
                  {importingExcel ? "Импорт..." : "📥 Загрузить смету (.xlsx)"}
                </button>
              </>
            )}

            {!isNew && onOpenEstimate && (
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onOpenEstimate(project!.id)
                }}
                style={{
                  padding: "6px 12px",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#fff",
                  backgroundColor: "#2563eb",
                  border: "none",
                  borderRadius: 6,
                  cursor: "pointer"
                }}
              >
                🧮 Открыть смету и разделы →
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              style={{ border: "none", background: "none", fontSize: 18, cursor: "pointer" }}
            >
              ✕
            </button>
          </div>
        </div>

        <form onSubmit={handleSave} style={{ padding: 20, overflowY: "auto" }}>
          {/* Блок 1: Заявка и заказчик */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 12,
              marginBottom: 16
            }}
          >
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#0f172a", marginBottom: 4 }}>
                Название объекта / заявки *
              </label>
              <input
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Например: Коттедж КП Николино, 240 м²"
                style={{ width: "100%", padding: "8px 10px", borderRadius: 6, border: "1px solid #94a3b8" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: 12, color: "#475569", marginBottom: 4 }}>
                Источник заявки
              </label>
              <select
                value={leadSource}
                onChange={(e) => setLeadSource(e.target.value)}
                style={{ width: "100%", padding: "7px 9px", borderRadius: 6, border: "1px solid #cbd5e1", backgroundColor: "#fff" }}
              >
                {LEAD_SOURCES.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>

            {isNew && (
              <div>
                <label style={{ display: "block", fontSize: 12, color: "#475569", marginBottom: 4 }}>
                  Начальный этап воронки
                </label>
                <select
                  value={stage}
                  onChange={(e) => setStage(e.target.value as ProjectStage)}
                  style={{ width: "100%", padding: "7px 9px", borderRadius: 6, border: "1px solid #cbd5e1", backgroundColor: "#fff" }}
                >
                  {CRM_STAGES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label style={{ display: "block", fontSize: 12, color: "#475569", marginBottom: 4 }}>
                Заказчик (ФИО / Компания)
              </label>
              <input
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Иван Петров"
                style={{ width: "100%", padding: "7px 9px", borderRadius: 6, border: "1px solid #cbd5e1" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: 12, color: "#475569", marginBottom: 4 }}>
                Телефон заказчика
              </label>
              <input
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+7 (999) 000-00-00"
                style={{ width: "100%", padding: "7px 9px", borderRadius: 6, border: "1px solid #cbd5e1" }}
              />
            </div>

            <div style={{ gridColumn: "1 / -1" }}>
              <label style={{ display: "block", fontSize: 12, color: "#475569", marginBottom: 4 }}>
                Адрес объекта
              </label>
              <input
                value={objectAddress}
                onChange={(e) => setObjectAddress(e.target.value)}
                placeholder="г. Москва, ул. ..."
                style={{ width: "100%", padding: "7px 9px", borderRadius: 6, border: "1px solid #cbd5e1" }}
              />
            </div>
          </div>

          {/* Блок 2: Команда участников цепочки */}
          <div
            style={{
              padding: 14,
              marginBottom: 16,
              backgroundColor: "#f8fafc",
              borderRadius: 8,
              border: "1px solid #e2e8f0"
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10, color: "#0f172a" }}>
              👥 Ответственные по этапам строительной компании
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 10
              }}
            >
              <div>
                <label style={{ display: "block", fontSize: 11, color: "#64748b", marginBottom: 3 }}>
                  Менеджер продаж
                </label>
                <input
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  placeholder="ФИО менеджера"
                  style={{ width: "100%", padding: "6px 8px", borderRadius: 5, border: "1px solid #cbd5e1" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 11, color: "#7c3aed", fontWeight: 600, marginBottom: 3 }}>
                  🎨 Дизайнер
                </label>
                <input
                  value={designerName}
                  onChange={(e) => setDesignerName(e.target.value)}
                  placeholder="ФИО дизайнера"
                  style={{ width: "100%", padding: "6px 8px", borderRadius: 5, border: "1px solid #cbd5e1" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 11, color: "#64748b", marginBottom: 3 }}>
                  📐 Проектировщик
                </label>
                <input
                  value={architectName}
                  onChange={(e) => setArchitectName(e.target.value)}
                  placeholder="ФИО проектировщика"
                  style={{ width: "100%", padding: "6px 8px", borderRadius: 5, border: "1px solid #cbd5e1" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 11, color: "#64748b", marginBottom: 3 }}>
                  🧮 Сметчик (ПТО)
                </label>
                <input
                  value={estimatorName}
                  onChange={(e) => setEstimatorName(e.target.value)}
                  placeholder="ФИО сметчика"
                  style={{ width: "100%", padding: "6px 8px", borderRadius: 5, border: "1px solid #cbd5e1" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 11, color: "#64748b", marginBottom: 3 }}>
                  🚧 Прораб
                </label>
                <input
                  value={foremanName}
                                    onChange={(e) => setForemanName(e.target.value)}
                  placeholder="ФИО прораба"
                  style={{ width: "100%", padding: "6px 8px", borderRadius: 5, border: "1px solid #cbd5e1" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 11, color: "#64748b", marginBottom: 3 }}>
                  🚚 Снабженец
                </label>
                <input
                  value={supplyManagerName}
                  onChange={(e) => setSupplyManagerName(e.target.value)}
                  placeholder="ФИО снабженца"
                  style={{ width: "100%", padding: "6px 8px", borderRadius: 5, border: "1px solid #cbd5e1" }}
                />
              </div>
            </div>
          </div>

          {/* Блок 3: Комиссия менеджера и вознаграждение за привод клиента */}
          <div
            style={{
              padding: 14,
              marginBottom: 16,
              backgroundColor: "#fffbeb",
              borderRadius: 8,
              border: "1px solid #fde68a"
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 8,
                marginBottom: 10
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 700, color: "#92400e" }}>
                💰 Комиссия менеджера и вознаграждение за привод (расходы по объекту)
              </span>
              <span style={{ fontSize: 13, fontWeight: 700, color: "#b45309" }}>
                Итого агентских расходов: {formatMoney(totalAgentExpenses)}
              </span>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: 10
              }}
            >
              <div>
                <label style={{ display: "block", fontSize: 11, color: "#78350f", marginBottom: 3 }}>
                  Комиссия менеджера (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={managerCommPercent}
                  onChange={(e) => handleManagerPercentChange(Number(e.target.value) || 0)}
                  style={{ width: "100%", padding: "6px 8px", borderRadius: 5, border: "1px solid #fcd34d" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 11, color: "#78350f", marginBottom: 3 }}>
                  Комиссия менеджера (₽)
                </label>
                <input
                  type="number"
                  step="100"
                  min={0}
                  value={managerCommAmount}
                  onChange={(e) => setManagerCommAmount(Number(e.target.value) || 0)}
                  style={{ width: "100%", padding: "6px 8px", borderRadius: 5, border: "1px solid #fcd34d" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 11, color: "#78350f", marginBottom: 3 }}>
                  Кто привёл клиента (Агент / Дизайнер)
                </label>
                <input
                  value={referralPartnerName}
                  onChange={(e) => setReferralPartnerName(e.target.value)}
                  placeholder="ФИО или агентство"
                  style={{ width: "100%", padding: "6px 8px", borderRadius: 5, border: "1px solid #fcd34d" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 11, color: "#78350f", marginBottom: 3 }}>
                  За привод клиента (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={referralCommPercent}
                  onChange={(e) => handleReferralPercentChange(Number(e.target.value) || 0)}
                  style={{ width: "100%", padding: "6px 8px", borderRadius: 5, border: "1px solid #fcd34d" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 11, color: "#78350f", marginBottom: 3 }}>
                  За привод клиента (₽)
                </label>
                <input
                  type="number"
                  step="100"
                  min={0}
                  value={referralCommAmount}
                  onChange={(e) => setReferralCommAmount(Number(e.target.value) || 0)}
                  style={{ width: "100%", padding: "6px 8px", borderRadius: 5, border: "1px solid #fcd34d" }}
                />
              </div>
            </div>
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={{ display: "block", fontSize: 12, color: "#475569", marginBottom: 4 }}>
              Текущее примечание / ТЗ на доработку или перепроектирование
            </label>
            <textarea
              rows={2}
              value={stageNote}
              onChange={(e) => setStageNote(e.target.value)}
              placeholder="Например: Заказчик попросил пересчитать электрику и предложить более бюджетный керамогранит"
              style={{ width: "100%", padding: "7px 9px", borderRadius: 6, border: "1px solid #cbd5e1" }}
            />
          </div>

          {!isNew && project && (
            <div style={{ marginBottom: 16 }}>
              <ProjectFilesBlock
                projectId={project.id}
                currentStage={project.stage || "lead"}
              />
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: "8px 14px",
                borderRadius: 6,
                border: "1px solid #cbd5e1",
                backgroundColor: "#f8fafc",
                cursor: "pointer"
              }}
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: "8px 18px",
                fontWeight: 600,
                color: "#fff",
                backgroundColor: "#16a34a",
                border: "none",
                borderRadius: 6,
                cursor: "pointer"
              }}
            >
              {saving ? "Сохраняем..." : isNew ? "✅ Создать заявку" : "✅ Сохранить карточку"}
            </button>
          </div>

          {logs.length > 0 && (
            <div style={{ marginTop: 18, borderTop: "1px solid #e2e8f0", paddingTop: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
                📜 История движения по этапам и возвратов на доработку:
              </div>
              {logs.map((l) => (
                <div
                  key={l.id}
                  style={{
                    fontSize: 12,
                    padding: "6px 10px",
                    marginBottom: 6,
                    backgroundColor: "#f8fafc",
                    borderRadius: 5,
                    borderLeft: "3px solid #2563eb"
                  }}
                >
                  <div>
                    <strong>{getStageMeta(l.from_stage).title}</strong> →{" "}
                    <strong>{getStageMeta(l.to_stage).title}</strong>{" "}
                    <span style={{ color: "#64748b" }}>
                      ({new Date(l.created_at).toLocaleString("ru-RU")})
                    </span>
                  </div>
                  {l.reason && <div style={{ color: "#b91c1c", marginTop: 2 }}>Комментарий: {l.reason}</div>}
                </div>
              ))}
            </div>
          )}
        </form>
      </div>
    </div>
  )
}



