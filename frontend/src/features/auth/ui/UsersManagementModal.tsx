import { useEffect, useState } from "react";
import { authApi } from "../api/authApi";
import { USER_ROLE_LABELS, type User, type UserRole } from "../model/types";

interface UsersManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function UsersManagementModal({
  isOpen,
  onClose,
}: UsersManagementModalProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [fullName, setFullName] = useState("");
  const [login, setLogin] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("manager");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const loadUsers = () => {
    setLoading(true);
    authApi
      .listUsers()
      .then(setUsers)
      .catch((err: any) => alert(err?.message || "Ошибка загрузки сотрудников"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (isOpen) loadUsers();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !login.trim() || password.length < 4) {
      alert("Укажите ФИО, логин и пароль (минимум 4 символа)");
      return;
    }
    setSaving(true);
    try {
      await authApi.createUser({
        full_name: fullName.trim(),
        login: login.trim(),
        phone: phone.trim(),
        role,
        password,
      });
      setFullName("");
      setLogin("");
      setPhone("");
      setPassword("");
      loadUsers();
    } catch (err: any) {
      alert(err?.message || "Не удалось добавить сотрудника");
    } finally {
      setSaving(false);
    }
  };

  const toggleUserActive = async (u: User) => {
    try {
      await authApi.updateUser(u.id, {
        full_name: u.full_name,
        login: u.login,
        phone: u.phone,
        role: u.role,
        is_active: !u.is_active,
      });
      loadUsers();
    } catch (err: any) {
      alert(err?.message || "Не удалось изменить статус");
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
            👥 Сотрудники компании и права доступа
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
          <form
            onSubmit={handleCreate}
            style={{
              padding: 14,
              marginBottom: 16,
              backgroundColor: "#f8fafc",
              borderRadius: 8,
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>
              + Добавить нового сотрудника
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: 8,
              }}
            >
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="ФИО сотрудника *"
                style={{
                  padding: "7px 9px",
                  borderRadius: 5,
                  border: "1px solid #cbd5e1",
                }}
              />
              <input
                required
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="Логин для входа *"
                style={{
                  padding: "7px 9px",
                  borderRadius: 5,
                  border: "1px solid #cbd5e1",
                }}
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                style={{
                  padding: "7px 9px",
                  borderRadius: 5,
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#fff",
                }}
              >
                {(Object.keys(USER_ROLE_LABELS) as UserRole[]).map((r) => (
                  <option key={r} value={r}>
                    {USER_ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Телефон"
                style={{
                  padding: "7px 9px",
                  borderRadius: 5,
                  border: "1px solid #cbd5e1",
                }}
              />
              <input
                required
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Пароль (от 4 симв.) *"
                style={{
                  padding: "7px 9px",
                  borderRadius: 5,
                  border: "1px solid #cbd5e1",
                }}
              />
              <button
                type="submit"
                disabled={saving}
                style={{
                  padding: "7px 14px",
                  fontWeight: 600,
                  color: "#fff",
                  backgroundColor: "#16a34a",
                  border: "none",
                  borderRadius: 5,
                  cursor: "pointer",
                }}
              >
                {saving ? "Создаём..." : "Добавить"}
              </button>
            </div>
          </form>

          {loading ? (
            <div style={{ textAlign: "center", padding: 20 }}>Загрузка...</div>
          ) : (
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 13,
              }}
            >
              <thead>
                <tr
                  style={{
                    backgroundColor: "#f1f5f9",
                    textAlign: "left",
                    borderBottom: "2px solid #cbd5e1",
                  }}
                >
                  <th style={{ padding: "8px 10px" }}>ФИО</th>
                  <th style={{ padding: "8px 10px" }}>Логин</th>
                  <th style={{ padding: "8px 10px" }}>Роль / Должность</th>
                  <th style={{ padding: "8px 10px" }}>Статус</th>
                  <th style={{ padding: "8px 10px", textAlign: "right" }}>
                    Действие
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr
                    key={u.id}
                    style={{
                      borderBottom: "1px solid #e2e8f0",
                      opacity: u.is_active ? 1 : 0.55,
                    }}
                  >
                    <td style={{ padding: "8px 10px", fontWeight: 600 }}>
                      {u.full_name}
                    </td>
                    <td style={{ padding: "8px 10px", color: "#475569" }}>
                      {u.login}
                    </td>
                    <td style={{ padding: "8px 10px" }}>
                      {USER_ROLE_LABELS[u.role] || u.role}
                    </td>
                    <td style={{ padding: "8px 10px" }}>
                      {u.is_active ? "✅ Активен" : "⛔ Отключён"}
                    </td>
                    <td style={{ padding: "8px 10px", textAlign: "right" }}>
                      {u.login !== "admin" && (
                        <button
                          onClick={() => toggleUserActive(u)}
                          style={{
                            padding: "4px 8px",
                            fontSize: 12,
                            borderRadius: 4,
                            border: "1px solid #cbd5e1",
                            backgroundColor: "#f8fafc",
                            cursor: "pointer",
                          }}
                        >
                          {u.is_active ? "Отключить" : "Включить"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
