import { API_URL, handleResponse } from "../../../shared/api/baseApi";
import type { MyTaskItem, User, UserRole } from "../model/types";

const TOKEN_KEY = "crm_estimate_auth_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function authHeaders(): Record<string, string> {
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const authApi = {
  login: (login: string, password: string) =>
    fetch(`${API_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ login, password }),
    }).then((r) =>
      handleResponse<{ token: string; user: User }>(
        r,
        "Неверный логин или пароль",
      ),
    ),

  getMe: () =>
    fetch(`${API_URL}/auth/me`, {
      headers: { ...authHeaders() },
    }).then((r) => handleResponse<User>(r, "Сессия истекла")),

  listUsers: () =>
    fetch(`${API_URL}/users`, {
      headers: { ...authHeaders() },
    }).then((r) =>
      handleResponse<User[]>(r, "Ошибка загрузки списка сотрудников"),
    ),

  createUser: (payload: {
    full_name: string;
    login: string;
    phone: string;
    role: UserRole;
    password: string;
  }) =>
    fetch(`${API_URL}/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(payload),
    }).then((r) => handleResponse<User>(r, "Не удалось создать сотрудника")),

  updateUser: (
    userId: string,
    payload: {
      full_name: string;
      login: string;
      phone: string;
      role: UserRole;
      is_active: boolean;
      password?: string;
    },
  ) =>
    fetch(`${API_URL}/users/${userId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(payload),
    }).then((r) => handleResponse<User>(r, "Не удалось обновить сотрудника")),

  listMyTasks: () =>
    fetch(`${API_URL}/tasks/my`, {
      headers: { ...authHeaders() },
    }).then((r) =>
      handleResponse<MyTaskItem[]>(r, "Ошибка загрузки личных задач"),
    ),

  deleteUser: (userId: string) =>
    fetch(`${API_URL}/users/${userId}`, {
      method: "DELETE",
      headers: { ...authHeaders() },
    }).then((r) =>
      handleResponse<{ ok: boolean }>(r, "Не удалось удалить сотрудника"),
    ),
};
