import { useEffect, useState } from "react";
import { estimateApi } from "../../../api/estimateApi";
import { authApi } from "../../../features/auth/api/authApi";
import type { User } from "../../../features/auth/model/types";
import { crmApi } from "../../../features/crm-funnel/api/crmApi";
import type { Item, Project } from "../../../types/estimate";

interface ItemActionModalProps {
  project: Project;
  item: Item | null;
  initialTab: "task" | "supply";
  onClose: () => void;
  onSuccess: () => void;
}

export function ItemActionModal({
  project,
  item,
  initialTab,
  onClose,
  onSuccess,
}: ItemActionModalProps) {
  const [tab, setTab] = useState<"task" | "supply">(initialTab);
  const [users, setUsers] = useState<User[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Поля задачи (Дизайнеру / Проектировщику / Прорабу / Сметчику)
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [assigneeRole, setAssigneeRole] = useState("Дизайнер");
  const [assigneeName, setAssigneeName] = useState("");
  const [priority, setPriority] = useState<"normal" | "high" | "urgent">(
    "high",
  );
  const [dueDate, setDueDate] = useState("");

  // Поля заявки в снабжение
  const [supplyQty, setSupplyQty] = useState(1);
  const [supplyDate, setSupplyDate] = useState("");
  const [supplyComment, setSupplyComment] = useState("");

  useEffect(() => {
    setTab(initialTab);
    if (!item) return;
    setTaskTitle(`Уточнить по смете: ${item.description}`);
    setTaskDesc(item.note ? `Примечание из сметы: ${item.note}` : "");
    setAssigneeName(project.designer_name || project.architect_name || "");
    setSupplyQty(item.quantity || 1);
    setSupplyComment(item.note || "");
    authApi
      .listUsers()
      .then((list) => setUsers(list.filter((u) => u.is_active)))
      .catch(() => {});
  }, [item, initialTab, project]);

  if (!item) return null;

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setSubmitting(true);
    try {
      await crmApi.createProjectTask(project.id, {
        item_id: item.id,
        title: taskTitle.trim(),
        description: taskDesc.trim(),
        status: "todo",
        priority,
        assignee_role: assigneeRole,
        assignee_name: assigneeName.trim(),
        due_date: dueDate || null,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      alert(err?.message || "Не удалось создать задачу");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSupplyRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (supplyQty <= 0) return;
    setSubmitting(true);
    try {
      await estimateApi.createSupplyRequest(project.id, {
        item_id: item.id,
        supplier_name: "",
        needed_by_date: supplyDate || null,
        ordered_qty: supplyQty,
        fact_unit_price: item.cost_unit_price || 0,
        status: "requested",
        note: supplyComment.trim(),
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      alert(err?.message || "Не удалось создать заявку в снабжение");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.55)",
        zIndex: 1450,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 560,
          backgroundColor: "#fff",
          borderRadius: 10,
          padding: 20,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 10,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 17 }}>
            ⚡ Действие по позиции сметы
          </h3>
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

        <div
          style={{
            padding: 10,
            marginBottom: 12,
            backgroundColor: "#f8fafc",
            borderRadius: 6,
            fontSize: 12,
            border: "1px solid #e2e8f0",
          }}
        >
          <strong>{item.description}</strong> • {item.quantity} {item.unit}
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
          <button
            type="button"
            onClick={() => setTab("task")}
            style={{
              flex: 1,
              padding: "8px 12px",
              fontWeight: 700,
              fontSize: 13,
              borderRadius: 6,
              border: "1px solid #c4b5fd",
              backgroundColor: tab === "task" ? "#6d28d9" : "#f5f3ff",
              color: tab === "task" ? "#fff" : "#5b21b6",
              cursor: "pointer",
            }}
          >
            💬 Вопрос / Задача (Дизайн, РД, Смета)
          </button>
          <button
            type="button"
            onClick={() => setTab("supply")}
            style={{
              flex: 1,
              padding: "8px 12px",
              fontWeight: 700,
              fontSize: 13,
              borderRadius: 6,
              border: "1px solid #bae6fd",
              backgroundColor: tab === "supply" ? "#0284c7" : "#f0f9ff",
              color: tab === "supply" ? "#fff" : "#0369a1",
              cursor: "pointer",
            }}
          >
            🚚 Заявка в снабжение
          </button>
        </div>

        {tab === "task" ? (
          <form onSubmit={handleCreateTask}>
            <div style={{ marginBottom: 10 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  color: "#475569",
                  marginBottom: 3,
                }}
              >
                Суть вопроса / задачи
              </label>
              <input
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                style={{
                  width: "100%",
                  padding: "7px 9px",
                  borderRadius: 5,
                  border: "1px solid #cbd5e1",
                }}
              />
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
                marginBottom: 10,
              }}
            >
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 12,
                    color: "#475569",
                    marginBottom: 3,
                  }}
                >
                  Кому направить (Отдел)
                </label>
                <select
                  value={assigneeRole}
                  onChange={(e) => {
                    const r = e.target.value;
                    setAssigneeRole(r);
                    if (r === "Дизайнер" && project.designer_name)
                      setAssigneeName(project.designer_name);
                    if (r === "Проектировщик" && project.architect_name)
                      setAssigneeName(project.architect_name);
                    if (r === "Сметчик" && project.estimator_name)
                      setAssigneeName(project.estimator_name);
                    if (r === "Прораб" && project.foreman_name)
                      setAssigneeName(project.foreman_name);
                  }}
                  style={{
                    width: "100%",
                    padding: "7px 9px",
                    borderRadius: 5,
                    border: "1px solid #cbd5e1",
                  }}
                >
                  <option value="Дизайнер">
                    🎨 Дизайнер (авторский надзор)
                  </option>
                  <option value="Проектировщик">
                    📐 Проектировщик (узлы РД)
                  </option>
                  <option value="Сметчик">🧮 Сметчик (пересчёт сметы)</option>
                  <option value="Прораб">
                    🚧 Прораб (исполнение на объекте)
                  </option>
                </select>
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 12,
                    color: "#475569",
                    marginBottom: 3,
                  }}
                >
                  Исполнитель (Сотрудник)
                </label>
                <input
                  list="item-action-users"
                  value={assigneeName}
                  onChange={(e) => setAssigneeName(e.target.value)}
                  placeholder="Выберите из списка..."
                  style={{
                    width: "100%",
                    padding: "7px 9px",
                    borderRadius: 5,
                    border: "1px solid #cbd5e1",
                  }}
                />
                <datalist id="item-action-users">
                  {users.map((u) => (
                    <option key={u.id} value={u.full_name} />
                  ))}
                </datalist>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
                marginBottom: 10,
              }}
            >
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 12,
                    color: "#475569",
                    marginBottom: 3,
                  }}
                >
                  Срочность
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  style={{
                    width: "100%",
                    padding: "7px 9px",
                    borderRadius: 5,
                    border: "1px solid #cbd5e1",
                  }}
                >
                  <option value="normal">Обычная</option>
                  <option value="high">⚡ Высокая</option>
                  <option value="urgent">🔥 Срочно (остановка работ)</option>
                </select>
              </div>
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 12,
                    color: "#475569",
                    marginBottom: 3,
                  }}
                >
                  Срок ответа
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "7px 9px",
                    borderRadius: 5,
                    border: "1px solid #cbd5e1",
                  }}
                />
              </div>
            </div>

            <div style={{ marginBottom: 14 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  color: "#475569",
                  marginBottom: 3,
                }}
              >
                Детали вопроса / ссылки на чертёж
              </label>
              <textarea
                rows={3}
                value={taskDesc}
                onChange={(e) => setTaskDesc(e.target.value)}
                placeholder="Опишите, что нужно уточнить или исправить..."
                style={{
                  width: "100%",
                  padding: 8,
                  borderRadius: 5,
                  border: "1px solid #cbd5e1",
                }}
              />
            </div>

            <div
              style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}
            >
              <button
                type="button"
                onClick={onClose}
                style={{
                  padding: "7px 14px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#f8fafc",
                  cursor: "pointer",
                }}
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={submitting}
                style={{
                  padding: "7px 16px",
                  fontWeight: 700,
                  color: "#fff",
                  backgroundColor: "#6d28d9",
                  border: "none",
                  borderRadius: 6,
                  cursor: "pointer",
                }}
              >
                {submitting ? "Отправка..." : "📨 Поставить задачу"}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleCreateSupplyRequest}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
                marginBottom: 10,
              }}
            >
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 12,
                    color: "#475569",
                    marginBottom: 3,
                  }}
                >
                  Количество к заказу ({item.unit})
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={supplyQty}
                  onChange={(e) => setSupplyQty(Number(e.target.value) || 0)}
                  style={{
                    width: "100%",
                    padding: "7px 9px",
                    borderRadius: 5,
                    border: "1px solid #cbd5e1",
                  }}
                />
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: 12,
                    color: "#475569",
                    marginBottom: 3,
                  }}
                >
                  Нужно на объект к дате
                </label>
                <input
                  type="date"
                  value={supplyDate}
                  onChange={(e) => setSupplyDate(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "7px 9px",
                    borderRadius: 5,
                    border: "1px solid #cbd5e1",
                  }}
                />
              </div>
            </div>

            <div style={{ marginBottom: 14 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 12,
                  color: "#475569",
                  marginBottom: 3,
                }}
              >
                Комментарий снабженцу (поставщик, ссылка, артикул)
              </label>
              <textarea
                rows={3}
                value={supplyComment}
                onChange={(e) => setSupplyComment(e.target.value)}
                placeholder="Например: заказать по КП ЭТМ..."
                style={{
                  width: "100%",
                  padding: 8,
                  borderRadius: 5,
                  border: "1px solid #cbd5e1",
                }}
              />
            </div>

            <div
              style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}
            >
              <button
                type="button"
                onClick={onClose}
                style={{
                  padding: "7px 14px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#f8fafc",
                  cursor: "pointer",
                }}
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={submitting}
                style={{
                  padding: "7px 16px",
                  fontWeight: 700,
                  color: "#fff",
                  backgroundColor: "#0284c7",
                  border: "none",
                  borderRadius: 6,
                  cursor: "pointer",
                }}
              >
                {submitting ? "Отправка..." : "🚚 Отправить заявку снабженцу"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
