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
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  // Форма создания нового сотрудника
  const [fullName, setFullName] = useState("");
  const [login, setLogin] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("manager");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  // Редактирование выбранного сотрудника
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editPassword, setEditPassword] = useState("");

  const loadUsers = () => {
    setLoading(true);
    authApi
      .listUsers()
      .then(setUsers)
      .catch((err: any) => alert(err?.message || "Ошибка загрузки сотрудников"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (isOpen) {
      loadUsers();
      setEditingUser(null);
      setEditPassword("");
    }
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

  const handleSaveEdit = async () => {
    if (
      !editingUser ||
      !editingUser.full_name.trim() ||
      !editingUser.login.trim()
    ) {
      alert("ФИО и логин обязательны");
      return;
    }
    if (editPassword.trim() && editPassword.trim().length < 4) {
      alert("Новый пароль должен быть не короче 4 символов");
      return;
    }
    try {
      await authApi.updateUser(editingUser.id, {
        full_name: editingUser.full_name.trim(),
        login: editingUser.login.trim(),
        phone: editingUser.phone.trim(),
        role: editingUser.role,
        is_active: editingUser.is_active,
        password: editPassword.trim() || undefined,
      });
      setEditingUser(null);
      setEditPassword("");
      loadUsers();
    } catch (err: any) {
      alert(err?.message || "Не удалось сохранить изменения");
    }
  };

  const handleResetPassword = async (u: User) => {
    const newPass = window.prompt(
      `Введите новый пароль для сотрудника «${u.full_name}» (минимум 4 символа):`,
      "",
    );
    if (!newPass) return;
    if (newPass.trim().length < 4) {
      alert("Пароль должен содержать минимум 4 символа");
      return;
    }
    try {
      await authApi.updateUser(u.id, {
        full_name: u.full_name,
        login: u.login,
        phone: u.phone,
        role: u.role,
        is_active: u.is_active,
        password: newPass.trim(),
      });
      alert(`Пароль для «${u.full_name}» успешно изменён!`);
    } catch (err: any) {
      alert(err?.message || "Не удалось сменить пароль");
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

  const handleDeleteUser = async (u: User) => {
    if (
      !window.confirm(
        `Удалить сотрудника «${u.full_name}» (${u.login}) безвозвратно?`,
      )
    ) {
      return;
    }
    try {
      await authApi.deleteUser(u.id);
      if (selectedUserId === u.id) setSelectedUserId(null);
      if (editingUser?.id === u.id) setEditingUser(null);
      loadUsers();
    } catch (err: any) {
      alert(err?.message || "Не удалось удалить сотрудника");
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
          maxWidth: 940,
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
                  <th style={{ padding: "8px 10px" }}>ФИО и телефон</th>
                  <th style={{ padding: "8px 10px" }}>Логин</th>
                  <th style={{ padding: "8px 10px" }}>Роль / Должность</th>
                  <th style={{ padding: "8px 10px" }}>Статус</th>
                  <th style={{ padding: "8px 10px", textAlign: "right" }}>
                    Действия
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelected = selectedUserId === u.id;
                  const isEditing = editingUser?.id === u.id;

                  if (isEditing && editingUser) {
                    return (
                      <tr
                        key={u.id}
                        style={{
                          borderBottom: "1px solid #cbd5e1",
                          backgroundColor: "#eff6ff",
                        }}
                      >
                        <td style={{ padding: "8px 10px" }}>
                          <input
                            value={editingUser.full_name}
                            onChange={(e) =>
                              setEditingUser({
                                ...editingUser,
                                full_name: e.target.value,
                              })
                            }
                            placeholder="ФИО"
                            style={{
                              width: "100%",
                              padding: "5px 7px",
                              marginBottom: 4,
                              borderRadius: 4,
                              border: "1px solid #94a3b8",
                            }}
                          />
                          <input
                            value={editingUser.phone}
                            onChange={(e) =>
                              setEditingUser({
                                ...editingUser,
                                phone: e.target.value,
                              })
                            }
                            placeholder="Телефон"
                            style={{
                              width: "100%",
                              padding: "4px 7px",
                              borderRadius: 4,
                              border: "1px solid #cbd5e1",
                              fontSize: 12,
                            }}
                          />
                        </td>
                        <td style={{ padding: "8px 10px" }}>
                          <input
                            value={editingUser.login}
                            onChange={(e) =>
                              setEditingUser({
                                ...editingUser,
                                login: e.target.value,
                              })
                            }
                            disabled={u.login === "admin"}
                            style={{
                              width: "100%",
                              padding: "5px 7px",
                              borderRadius: 4,
                              border: "1px solid #94a3b8",
                            }}
                          />
                        </td>
                        <td style={{ padding: "8px 10px" }}>
                          <select
                            value={editingUser.role}
                            disabled={u.login === "admin"}
                            onChange={(e) =>
                              setEditingUser({
                                ...editingUser,
                                role: e.target.value as UserRole,
                              })
                            }
                            style={{
                              width: "100%",
                              padding: "5px 7px",
                              borderRadius: 4,
                              border: "1px solid #94a3b8",
                              backgroundColor: "#fff",
                            }}
                          >
                            {(Object.keys(USER_ROLE_LABELS) as UserRole[]).map(
                              (r) => (
                                <option key={r} value={r}>
                                  {USER_ROLE_LABELS[r]}
                                </option>
                              ),
                            )}
                          </select>
                        </td>
                        <td style={{ padding: "8px 10px" }}>
                          <input
                            type="text"
                            value={editPassword}
                            onChange={(e) => setEditPassword(e.target.value)}
                            placeholder="Новый пароль (если менять)"
                            style={{
                              width: "100%",
                              padding: "5px 7px",
                              borderRadius: 4,
                              border: "1px solid #94a3b8",
                              fontSize: 12,
                            }}
                          />
                        </td>
                        <td
                          style={{
                            padding: "8px 10px",
                            textAlign: "right",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <button
                            type="button"
                            onClick={handleSaveEdit}
                            style={{
                              marginRight: 4,
                              padding: "5px 10px",
                              fontSize: 12,
                              fontWeight: 700,
                              color: "#fff",
                              backgroundColor: "#16a34a",
                              border: "none",
                              borderRadius: 4,
                              cursor: "pointer",
                            }}
                          >
                            💾 Сохранить
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUser(null);
                              setEditPassword("");
                            }}
                            style={{
                              padding: "5px 8px",
                              fontSize: 12,
                              borderRadius: 4,
                              border: "1px solid #cbd5e1",
                              backgroundColor: "#fff",
                              cursor: "pointer",
                            }}
                          >
                            Отмена
                          </button>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr
                      key={u.id}
                      onClick={() => setSelectedUserId(u.id)}
                      style={{
                        borderBottom: "1px solid #e2e8f0",
                        backgroundColor: isSelected ? "#eff6ff" : "#fff",
                        opacity: u.is_active ? 1 : 0.6,
                        cursor: "pointer",
                      }}
                    >
                      <td style={{ padding: "8px 10px", fontWeight: 600 }}>
                        <div>{u.full_name}</div>
                        {u.phone && (
                          <div style={{ fontSize: 11, color: "#64748b" }}>
                            📞 {u.phone}
                          </div>
                        )}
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
                      <td
                        style={{
                          padding: "8px 10px",
                          textAlign: "right",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingUser({ ...u });
                            setEditPassword("");
                          }}
                          title="Редактировать ФИО, роль, логин или пароль"
                          style={{
                            marginRight: 4,
                            padding: "4px 8px",
                            fontSize: 12,
                            borderRadius: 4,
                            border: "1px solid #bfdbfe",
                            backgroundColor: "#eff6ff",
                            color: "#1d4ed8",
                            cursor: "pointer",
                          }}
                        >
                          ✏️ Изменить
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleResetPassword(u);
                          }}
                          title="Быстро установить новый пароль"
                          style={{
                            marginRight: 4,
                            padding: "4px 8px",
                            fontSize: 12,
                            borderRadius: 4,
                            border: "1px solid #fde68a",
                            backgroundColor: "#fffbeb",
                            color: "#b45309",
                            cursor: "pointer",
                          }}
                        >
                          🔑 Пароль
                        </button>

                        {u.login !== "admin" && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleUserActive(u);
                              }}
                              style={{
                                marginRight: 4,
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

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteUser(u);
                              }}
                              title="Удалить сотрудника"
                              style={{
                                padding: "4px 8px",
                                fontSize: 12,
                                borderRadius: 4,
                                border: "none",
                                backgroundColor: "#fee2e2",
                                color: "#dc2626",
                                cursor: "pointer",
                              }}
                            >
                              🗑️
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
