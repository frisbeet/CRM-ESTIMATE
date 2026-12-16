import { useEffect, useState } from "react";
import { authApi } from "../../auth/api/authApi";
import type { MyTaskItem } from "../../auth/model/types";
import { crmApi } from "../api/crmApi";
import { getStageMeta } from "../model/crmStages";

interface MyTasksModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenProject: (projectId: string) => void;
}

export function MyTasksModal({
  isOpen,
  onClose,
  onOpenProject,
}: MyTasksModalProps) {
  const [tasks, setTasks] = useState<MyTaskItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadMyTasks = () => {
    setLoading(true);
    authApi
      .listMyTasks()
      .then(setTasks)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (isOpen) loadMyTasks();
  }, [isOpen]);

  if (!isOpen) return null;

  const todayStr = new Date().toISOString().slice(0, 10);

  const handleCompleteTask = async (t: MyTaskItem) => {
    try {
      await crmApi.updateProjectTask(t.id, { ...t, status: "done" });
      setTasks((prev) =>
        prev.map((x) => (x.id === t.id ? { ...x, status: "done" } : x)),
      );
    } catch (err: any) {
      alert(err?.message || "Не удалось закрыть задачу");
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.55)",
        zIndex: 1400,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 820,
          maxHeight: "90vh",
          backgroundColor: "#fff",
          borderRadius: 10,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "14px 20px",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h2 style={{ margin: 0, fontSize: 18 }}>
            ✅ Мои задачи по всем объектам (
            {tasks.filter((t) => t.status !== "done").length} активных)
          </h2>
          <button
            onClick={onClose}
            style={{
              border: "none",
              background: "none",
              fontSize: 18,
              cursor: "pointer",
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ padding: 20, overflowY: "auto" }}>
          {loading ? (
            <div style={{ textAlign: "center", padding: 24, color: "#64748b" }}>
              Загрузка ваших задач...
            </div>
          ) : tasks.length === 0 ? (
            <div style={{ textAlign: "center", padding: 28, color: "#64748b" }}>
              У вас пока нет назначенных задач. Когда руководитель или прораб
              назначит вам задачу по объекту, она появится здесь.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {tasks.map((t) => {
                const isDone = t.status === "done";
                const isOverdue = Boolean(
                  t.due_date && t.due_date < todayStr && !isDone,
                );
                return (
                  <div
                    key={t.id}
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      border: isOverdue
                        ? "1px solid #fca5a5"
                        : "1px solid #e2e8f0",
                      backgroundColor: isDone ? "#f8fafc" : "#fff",
                      opacity: isDone ? 0.65 : 1,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: 11,
                          color: "#2563eb",
                          fontWeight: 700,
                          marginBottom: 3,
                        }}
                      >
                        🏗️ {t.project_name} •{" "}
                        {getStageMeta(t.project_stage).title}
                      </div>
                      <div
                        style={{
                          fontSize: 14,
                          fontWeight: 600,
                          color: "#0f172a",
                          textDecoration: isDone ? "line-through" : "none",
                        }}
                      >
                        {t.priority === "urgent"
                          ? "🔥 "
                          : t.priority === "high"
                            ? "⚡ "
                            : ""}
                        {t.title}
                      </div>
                      {t.due_date && (
                        <div
                          style={{
                            fontSize: 12,
                            color: isOverdue ? "#dc2626" : "#64748b",
                            marginTop: 4,
                          }}
                        >
                          📅 Срок: {t.due_date}{" "}
                          {isOverdue ? "(Просрочено!)" : ""}
                        </div>
                      )}
                    </div>

                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        onClick={() => {
                          onClose();
                          onOpenProject(t.project_id);
                        }}
                        style={{
                          padding: "6px 10px",
                          fontSize: 12,
                          borderRadius: 5,
                          border: "1px solid #cbd5e1",
                          backgroundColor: "#f8fafc",
                          cursor: "pointer",
                        }}
                      >
                        Открыть объект →
                      </button>
                      {!isDone && (
                        <button
                          onClick={() => handleCompleteTask(t)}
                          style={{
                            padding: "6px 12px",
                            fontSize: 12,
                            fontWeight: 600,
                            color: "#fff",
                            backgroundColor: "#16a34a",
                            border: "none",
                            borderRadius: 5,
                            cursor: "pointer",
                          }}
                        >
                          ✓ Выполнено
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
