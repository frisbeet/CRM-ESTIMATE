import { useEffect, useMemo, useState } from "react";
import { estimateApi } from "../../../api/estimateApi";
import { crmApi } from "../api/crmApi";
import type { Contractor, Project, ProjectTask } from "../../../types/estimate";

interface ProjectTasksBoardProps {
  project: Project;
  contractors: Contractor[];
  onBackToEstimate: () => void;
  onBackToProjects: () => void;
}

const COLUMNS: Array<{
  id: ProjectTask["status"];
  title: string;
  color: string;
  bg: string;
}> = [
  { id: "todo", title: "📋 К выполнению", color: "#475569", bg: "#f1f5f9" },
  { id: "in_progress", title: "🔨 В работе", color: "#2563eb", bg: "#dbeafe" },
  { id: "review", title: "🔍 На проверке", color: "#d97706", bg: "#fef3c7" },
  { id: "done", title: "✅ Готово", color: "#16a34a", bg: "#dcfce7" },
];

export function ProjectTasksBoard({
  project,
  contractors,
  onBackToEstimate,
  onBackToProjects,
}: ProjectTasksBoardProps) {
  const [tasks, setTasks] = useState<ProjectTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newRole, setNewRole] = useState("Прораб");
  const [newAssignee, setNewAssignee] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [newPriority, setNewPriority] = useState<"normal" | "high" | "urgent">(
    "normal",
  );

  const loadTasks = async () => {
    setLoading(true);
    try {
      const list = await estimateApi.listProjectTasks(project.id);
      setTasks(list);
    } catch (err: any) {
      alert(err?.message || "Ошибка загрузки задач");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, [project.id]);

  const contractorMap = useMemo(() => {
    const m = new Map<string, Contractor>();
    contractors.forEach((c) => m.set(c.id, c));
    return m;
  }, [contractors]);

  const todayStr = new Date().toISOString().slice(0, 10);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const created = await estimateApi.createProjectTask(project.id, {
        title: newTitle.trim(),
        assignee_role: newRole,
        assignee_name: newAssignee.trim(),
        due_date: newDueDate || null,
        priority: newPriority,
        status: "todo",
      });
      setTasks((prev) => [created, ...prev]);
      setNewTitle("");
    } catch (err: any) {
      alert(err?.message || "Не удалось создать задачу");
    }
  };

  const handleGenerateFromSchedule = async () => {
    try {
      const res = await estimateApi.generateTasksFromSchedule(project.id);
      alert(`Создано задач из работ графика: ${res.created} шт.`);
      loadTasks();
    } catch (err: any) {
      alert(err?.message || "Ошибка генерации задач");
    }
  };

  const handleDropToColumn = async (targetStatus: ProjectTask["status"]) => {
    if (!draggedTaskId) return;
    const task = tasks.find((t) => t.id === draggedTaskId);
    setDraggedTaskId(null);
    if (!task || task.status === targetStatus) return;

    const updated: ProjectTask = { ...task, status: targetStatus };
    setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));

    try {
      await estimateApi.updateProjectTask(task.id, updated);
    } catch (err: any) {
      alert(err?.message || "Не удалось переместить задачу");
      loadTasks();
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await estimateApi.deleteProjectTask(taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    } catch (err: any) {
      alert(err?.message || "Не удалось удалить задачу");
    }
  };

  const handleReturnTaskForClarification = async (t: ProjectTask) => {
    const reply = window.prompt(
      "Введите ответ или комментарий для возврата задачи на уточнение:",
      "",
    );
    if (reply === null) return;
    const nextRole =
      t.assignee_role === "Дизайнер" || t.assignee_role === "Проектировщик"
        ? "Прораб"
        : "Дизайнер";
    const nextName =
      nextRole === "Прораб"
        ? project.foreman_name || project.estimator_name || ""
        : project.designer_name || "";
    try {
      await crmApi.updateProjectTask(t.id, {
        ...t,
        status: "in_progress",
        assignee_role: nextRole,
        assignee_name: nextName,
        description: reply.trim()
          ? `${t.description ? t.description + "\n" : ""}[Ответ / Уточнение]: ${reply.trim()}`
          : t.description,
      });
      loadTasks();
    } catch (err: any) {
      alert(err?.message || "Не удалось вернуть задачу на уточнение");
    }
  };

  return (
    <div style={{ padding: 20 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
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
            ← К воронке объектов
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
          onClick={handleGenerateFromSchedule}
          style={{
            padding: "8px 14px",
            fontSize: 13,
            fontWeight: 600,
            color: "#fff",
            backgroundColor: "#2563eb",
            border: "none",
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          ⚡ Создать задачи из работ графика Ганта
        </button>
      </div>

      {/* Быстрая постановка задачи */}
      <form
        onSubmit={handleCreateTask}
        style={{
          padding: 14,
          marginBottom: 16,
          backgroundColor: "#f8fafc",
          borderRadius: 8,
          border: "1px solid #e2e8f0",
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Новая задача по объекту (например: Заказать бетон М300 / Согласовать раскладку плитки)..."
          style={{
            flex: 1,
            minWidth: 260,
            padding: "8px 10px",
            borderRadius: 6,
            border: "1px solid #cbd5e1",
          }}
        />

        <select
          value={newRole}
          onChange={(e) => setNewRole(e.target.value)}
          style={{
            padding: "8px 10px",
            borderRadius: 6,
            border: "1px solid #cbd5e1",
            backgroundColor: "#fff",
          }}
        >
          <option value="Прораб">🚧 Прораб</option>
          <option value="Снабженец">🚚 Снабженец</option>
          <option value="Дизайнер">🎨 Дизайнер</option>
          <option value="Проектировщик">📐 Проектировщик</option>
          <option value="Сметчик">🧮 Сметчик</option>
          <option value="Менеджер">👤 Менеджер</option>
        </select>

        <input
          value={newAssignee}
          onChange={(e) => setNewAssignee(e.target.value)}
          placeholder="Исполнитель (ФИО)"
          style={{
            width: 160,
            padding: "8px 10px",
            borderRadius: 6,
            border: "1px solid #cbd5e1",
          }}
        />

        <input
          type="date"
          value={newDueDate}
          onChange={(e) => setNewDueDate(e.target.value)}
          style={{
            padding: "7px 10px",
            borderRadius: 6,
            border: "1px solid #cbd5e1",
          }}
        />

        <select
          value={newPriority}
          onChange={(e) =>
            setNewPriority(e.target.value as "normal" | "high" | "urgent")
          }
          style={{
            padding: "8px 10px",
            borderRadius: 6,
            border: "1px solid #cbd5e1",
            backgroundColor: "#fff",
          }}
        >
          <option value="normal">Обычный</option>
          <option value="high">⚡ Важный</option>
          <option value="urgent">🔥 Срочный</option>
        </select>

        <button
          type="submit"
          style={{
            padding: "8px 16px",
            fontWeight: 600,
            color: "#fff",
            backgroundColor: "#16a34a",
            border: "none",
            borderRadius: 6,
            cursor: "pointer",
          }}
        >
          + Поставить задачу
        </button>
      </form>

      {/* 4 колонки Канбан-доски */}
      {loading ? (
        <div style={{ padding: 24, textAlign: "center", color: "#64748b" }}>
          Загрузка задач...
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: 14,
            alignItems: "start",
          }}
        >
          {COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropToColumn(col.id)}
                style={{
                  backgroundColor: "#f8fafc",
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  minHeight: 420,
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <div
                  style={{
                    padding: "10px 12px",
                    backgroundColor: col.bg,
                    borderBottom: `2px solid ${col.color}`,
                    borderTopLeftRadius: 8,
                    borderTopRightRadius: 8,
                    display: "flex",
                    justifyContent: "space-between",
                    fontWeight: 700,
                    fontSize: 13,
                    color: col.color,
                  }}
                >
                  <span>{col.title}</span>
                  <span>{colTasks.length}</span>
                </div>

                <div
                  style={{
                    padding: 10,
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  {colTasks.map((t) => {
                    const isOverdue = Boolean(
                      t.due_date &&
                      t.due_date < todayStr &&
                      t.status !== "done",
                    );
                    const contractorName = t.contractor_id
                      ? contractorMap.get(t.contractor_id)?.name
                      : undefined;

                    return (
                      <div
                        key={t.id}
                        draggable
                        onDragStart={() => setDraggedTaskId(t.id)}
                        style={{
                          padding: 10,
                          backgroundColor: "#fff",
                          borderRadius: 6,
                          border: isOverdue
                            ? "1px solid #fca5a5"
                            : "1px solid #e2e8f0",
                          boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                          cursor: "grab",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: 6,
                          }}
                        >
                          <span
                            style={{
                              fontWeight: 600,
                              fontSize: 13,
                              color: "#0f172a",
                            }}
                          >
                            {t.priority === "urgent"
                              ? "🔥 "
                              : t.priority === "high"
                                ? "⚡ "
                                : ""}
                            {t.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleReturnTaskForClarification(t)}
                            title="Ответить и вернуть задачу обратно исполнителю"
                            style={{
                              padding: "3px 7px",
                              fontSize: 11,
                              borderRadius: 4,
                              border: "1px solid #fdba74",
                              backgroundColor: "#fff7ed",
                              color: "#c2410c",
                              cursor: "pointer",
                            }}
                          >
                            ↩ На уточнение
                          </button>

                          <button
                            onClick={() => handleDeleteTask(t.id)}
                            style={{
                              border: "none",
                              background: "none",
                              color: "#94a3b8",
                              cursor: "pointer",
                              fontSize: 12,
                            }}
                          >
                            ✕
                          </button>
                        </div>

                        <div
                          style={{
                            fontSize: 11,
                            color: "#475569",
                            marginTop: 6,
                          }}
                        >
                          👤 {t.assignee_role}
                          {t.assignee_name ? `: ${t.assignee_name}` : ""}
                          {contractorName ? ` (${contractorName})` : ""}
                        </div>

                        {t.due_date && (
                          <div
                            style={{
                              marginTop: 6,
                              display: "inline-block",
                              padding: "2px 6px",
                              fontSize: 11,
                              fontWeight: 600,
                              borderRadius: 4,
                              backgroundColor: isOverdue
                                ? "#fee2e2"
                                : "#f1f5f9",
                              color: isOverdue ? "#b91c1c" : "#475569",
                            }}
                          >
                            📅{" "}
                            {isOverdue
                              ? `Просрочено (${t.due_date})`
                              : `Срок: ${t.due_date}`}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
