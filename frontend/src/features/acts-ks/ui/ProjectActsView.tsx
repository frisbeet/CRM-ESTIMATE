import { useEffect, useMemo, useState } from "react";
import { actsApi } from "../api/actsApi";
import type { Act, Contractor, Project } from "../../../types/estimate";
import {
  calculateTotals,
  formatMoney,
} from "../../../utils/estimateCalculations";
import { ActCreateModal } from "./ActCreateModal";
import { ActDetailsModal } from "./ActDetailsModal";

interface ProjectActsViewProps {
  project: Project;
  contractors: Contractor[];
  onBackToEstimate: () => void;
  onBackToProjects: () => void;
}

export function ProjectActsView({
  project,
  contractors,
  onBackToEstimate,
  onBackToProjects,
}: ProjectActsViewProps) {
  const [targetTab, setTargetTab] = useState<"client" | "contractor">("client");
  const [contractorFilter, setContractorFilter] = useState<string>("ALL");
  const [acts, setActs] = useState<Act[]>([]);
  const [loading, setLoading] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [openedAct, setOpenedAct] = useState<Act | null>(null);

  const loadActs = async () => {
    setLoading(true);
    try {
      const list = await actsApi.listActs(project.id);
      setActs(list);
    } catch (err: any) {
      alert(err?.message || "Ошибка загрузки актов");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActs();
  }, [project.id]);

  const { grandCost, grandTotal } = useMemo(
    () => calculateTotals(project.sections || []),
    [project.sections],
  );
  const vatRate = project.vat_rate || 0;
  const clientEstimateTotalWithVat =
    Math.round(grandTotal * (1 + vatRate / 100) * 100) / 100;

  const contourActs = useMemo(() => {
    return acts.filter((a) => {
      if (a.target_type !== targetTab) return false;
      if (targetTab === "contractor" && contractorFilter !== "ALL") {
        return (a.contractor_id || "") === contractorFilter;
      }
      return true;
    });
  }, [acts, targetTab, contractorFilter]);

  const balance = useMemo(() => {
    const estimateSum =
      targetTab === "client" ? clientEstimateTotalWithVat : grandCost;

    const signedSum = contourActs
      .filter((a) => a.status === "signed")
      .reduce((s, a) => s + a.total_with_vat, 0);

    const draftSum = contourActs
      .filter((a) => a.status === "draft")
      .reduce((s, a) => s + a.total_with_vat, 0);

    const totalActed = Math.round((signedSum + draftSum) * 100) / 100;
    const remaining = Math.round((estimateSum - totalActed) * 100) / 100;

    return { estimateSum, signedSum, draftSum, totalActed, remaining };
  }, [contourActs, targetTab, clientEstimateTotalWithVat, grandCost]);

  const handleOpenDetails = async (actId: string) => {
    try {
      const full = await actsApi.getActById(actId);
      setOpenedAct(full);
    } catch (err: any) {
      alert(err?.message || "Не удалось открыть акт");
    }
  };

  const handleDeleteAct = async (act: Act) => {
    if (
      !window.confirm(
        `Удалить акт «${act.act_number}»? Все его позиции вернутся в пул незаактированных.`,
      )
    ) {
      return;
    }
    try {
      await actsApi.deleteAct(act.id);
      setActs((prev) => prev.filter((a) => a.id !== act.id));
    } catch (err: any) {
      alert(err?.message || "Не удалось удалить акт");
    }
  };

  return (
    <div style={{ padding: 20 }}>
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

        <button
          onClick={() => setIsCreateOpen(true)}
          style={{
            padding: "9px 18px",
            fontSize: 14,
            fontWeight: 700,
            color: "#fff",
            backgroundColor: "#16a34a",
            border: "none",
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          + Сформировать акт КС-2 / КС-3
        </button>
      </div>

      <div
        style={{
          padding: 18,
          marginBottom: 16,
          backgroundColor: "#f1f5f9",
          borderRadius: 8,
          border: "1px solid #e2e8f0",
        }}
      >
        <h1 style={{ margin: "0 0 12px 0", fontSize: 21 }}>
          📄 Акты выполненных работ (КС-2 / КС-3): {project.name}
        </h1>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: 12,
          }}
        >
          <div
            style={{
              padding: 12,
              backgroundColor: "#fff",
              borderRadius: 6,
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: 12, color: "#64748b" }}>
              {targetTab === "client"
                ? "Итого по смете (с НДС):"
                : "Себестоимость по смете:"}
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#0f172a" }}>
              {formatMoney(balance.estimateSum)}
            </div>
          </div>

          <div
            style={{
              padding: 12,
              backgroundColor: "#fff",
              borderRadius: 6,
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: 12, color: "#64748b" }}>
              Заактировано всего:
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#16a34a" }}>
              {formatMoney(balance.totalActed)}
            </div>
            <div style={{ fontSize: 11, color: "#64748b" }}>
              Подписано: {formatMoney(balance.signedSum)} | Черновики:{" "}
              {formatMoney(balance.draftSum)}
            </div>
          </div>

          <div
            style={{
              padding: 12,
              backgroundColor: "#fff",
              borderRadius: 6,
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: 12, color: "#64748b" }}>
              Осталось закрыть по смете:
            </div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 700,
                color: balance.remaining < 0 ? "#dc2626" : "#2563eb",
              }}
            >
              {formatMoney(balance.remaining)}
            </div>
          </div>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={() => setTargetTab("client")}
            style={{
              padding: "9px 16px",
              fontSize: 14,
              fontWeight: targetTab === "client" ? 700 : 500,
              color: targetTab === "client" ? "#fff" : "#334155",
              backgroundColor: targetTab === "client" ? "#2563eb" : "#fff",
              border:
                targetTab === "client"
                  ? "1px solid #2563eb"
                  : "1px solid #cbd5e1",
              borderRadius: 8,
              cursor: "pointer",
            }}
          >
            🏢 Акты Заказчику (
            {acts.filter((a) => a.target_type === "client").length})
          </button>

          <button
            onClick={() => setTargetTab("contractor")}
            style={{
              padding: "9px 16px",
              fontSize: 14,
              fontWeight: targetTab === "contractor" ? 700 : 500,
              color: targetTab === "contractor" ? "#fff" : "#334155",
              backgroundColor: targetTab === "contractor" ? "#2563eb" : "#fff",
              border:
                targetTab === "contractor"
                  ? "1px solid #2563eb"
                  : "1px solid #cbd5e1",
              borderRadius: 8,
              cursor: "pointer",
            }}
          >
            👷 Акты Подрядчикам (
            {acts.filter((a) => a.target_type === "contractor").length})
          </button>
        </div>

        {targetTab === "contractor" && (
          <select
            value={contractorFilter}
            onChange={(e) => setContractorFilter(e.target.value)}
            style={{
              padding: "8px 12px",
              fontSize: 14,
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              backgroundColor: "#fff",
            }}
          >
            <option value="ALL">Все подрядчики</option>
            {contractors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div
        style={{
          backgroundColor: "#fff",
          border: "1px solid #e2e8f0",
          borderRadius: 8,
          overflow: "hidden",
        }}
      >
        {loading ? (
          <div style={{ padding: 24, textAlign: "center", color: "#64748b" }}>
            Загрузка актов...
          </div>
        ) : contourActs.length === 0 ? (
          <div style={{ padding: 30, textAlign: "center", color: "#64748b" }}>
            В этом разделе пока нет сформированных актов. Нажмите «+
            Сформировать акт КС-2 / КС-3».
          </div>
        ) : (
          <table
            style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}
          >
            <thead>
              <tr
                style={{
                  backgroundColor: "#f8fafc",
                  borderBottom: "2px solid #e2e8f0",
                  textAlign: "left",
                }}
              >
                <th style={{ padding: 10 }}>Номер и дата</th>
                <th style={{ padding: 10 }}>Период</th>
                {targetTab === "contractor" && (
                  <th style={{ padding: 10 }}>Подрядчик</th>
                )}
                <th style={{ padding: 10 }}>Статус</th>
                <th style={{ padding: 10, textAlign: "right" }}>
                  Сумма без НДС
                </th>
                <th style={{ padding: 10, textAlign: "right" }}>Итого с НДС</th>
                <th style={{ padding: 10, textAlign: "right" }}>Действия</th>
              </tr>
            </thead>
            <tbody>
              {contourActs.map((act) => {
                const isDraft = act.status === "draft";
                return (
                  <tr
                    key={act.id}
                    style={{ borderBottom: "1px solid #f1f5f9" }}
                  >
                    <td style={{ padding: 10, fontWeight: 600 }}>
                      {act.act_number} от {act.act_date}
                    </td>
                    <td style={{ padding: 10, color: "#475569" }}>
                      {act.period_from} — {act.period_to}
                    </td>
                    {targetTab === "contractor" && (
                      <td style={{ padding: 10 }}>
                        {act.contractor_name || "—"}
                      </td>
                    )}
                    <td style={{ padding: 10 }}>
                      <span
                        style={{
                          padding: "2px 8px",
                          fontSize: 12,
                          fontWeight: 600,
                          borderRadius: 999,
                          backgroundColor: isDraft ? "#fef3c7" : "#dcfce7",
                          color: isDraft ? "#92400e" : "#166534",
                        }}
                      >
                        {isDraft ? "📝 Черновик" : "✅ Подписан"}
                      </span>
                    </td>
                    <td style={{ padding: 10, textAlign: "right" }}>
                      {formatMoney(act.total_amount)}
                    </td>
                    <td
                      style={{
                        padding: 10,
                        textAlign: "right",
                        fontWeight: 700,
                      }}
                    >
                      {formatMoney(act.total_with_vat)}
                    </td>
                    <td style={{ padding: 10, textAlign: "right" }}>
                      <div style={{ display: "inline-flex", gap: 6 }}>
                        <button
                          onClick={() => handleOpenDetails(act.id)}
                          style={{
                            padding: "5px 10px",
                            fontSize: 12,
                            fontWeight: 600,
                            color: "#1e40af",
                            backgroundColor: "#eff6ff",
                            border: "1px solid #bfdbfe",
                            borderRadius: 5,
                            cursor: "pointer",
                          }}
                        >
                          Открыть КС-2/3
                        </button>
                        <button
                          onClick={() => handleDeleteAct(act)}
                          title="Удалить акт (позиции вернутся в доступные)"
                          style={{
                            padding: "5px 8px",
                            fontSize: 12,
                            color: "#dc2626",
                            backgroundColor: "#fee2e2",
                            border: "1px solid #fecaca",
                            borderRadius: 5,
                            cursor: "pointer",
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <ActCreateModal
        isOpen={isCreateOpen}
        project={project}
        contractors={contractors}
        defaultTargetType={targetTab}
        existingActsCount={contourActs.length}
        onClose={() => setIsCreateOpen(false)}
        onCreated={loadActs}
      />

      <ActDetailsModal
        act={openedAct}
        projectName={project.name}
        previousActsTotal={
          openedAct
            ? contourActs
                .filter(
                  (a) =>
                    a.id !== openedAct.id && a.act_date <= openedAct.act_date,
                )
                .reduce((s, a) => s + a.total_with_vat, 0)
            : 0
        }
        onClose={() => setOpenedAct(null)}
        onActUpdated={(updated) => {
          setOpenedAct(updated);
          setActs((prev) =>
            prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)),
          );
        }}
      />
    </div>
  );
}
