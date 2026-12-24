import { useState } from "react";
import { useAuth } from "../model/AuthContext";

const SAVED_LOGINS_KEY = "crm_saved_logins";

function getSavedLogins(): string[] {
  try {
    const raw = localStorage.getItem(SAVED_LOGINS_KEY);
    const parsed = raw ? (JSON.parse(raw) as string[]) : [];
    return parsed.length > 0 ? parsed : ["admin"];
  } catch {
    return ["admin"];
  }
}

function saveLoginToHistory(loginValue: string): string[] {
  const clean = loginValue.trim();
  if (!clean) return getSavedLogins();
  const current = getSavedLogins().filter((item) => item !== clean);
  const updated = [clean, ...current].slice(0, 15);
  try {
    localStorage.setItem(SAVED_LOGINS_KEY, JSON.stringify(updated));
  } catch {
    // Игнорируем ошибку localStorage
  }
  return updated;
}

export function LoginPage() {
  const { loginUser } = useAuth();
  const [savedLogins, setSavedLogins] = useState<string[]>(() =>
    getSavedLogins(),
  );
  const [login, setLogin] = useState(() => getSavedLogins()[0] || "admin");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await loginUser(login, password);
      setSavedLogins(saveLoginToHistory(login));
    } catch (err: any) {
      setError(err?.message || "Ошибка входа в систему");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#f1f5f9",
        padding: 16,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 400,
          backgroundColor: "#fff",
          borderRadius: 12,
          padding: 28,
          boxShadow: "0 10px 25px rgba(15, 23, 42, 0.1)",
          border: "1px solid #e2e8f0",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <div style={{ fontSize: 32, marginBottom: 6 }}>🏗️</div>
          <h1 style={{ margin: "0 0 6px 0", fontSize: 20, color: "#0f172a" }}>
            СтройСмета ERP
          </h1>
          <div style={{ fontSize: 13, color: "#64748b" }}>
            Вход в рабочее пространство сотрудника
          </div>
        </div>

        {error && (
          <div
            style={{
              padding: "8px 12px",
              marginBottom: 14,
              backgroundColor: "#fee2e2",
              color: "#b91c1c",
              borderRadius: 6,
              fontSize: 13,
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 14 }}>
            <label
              style={{
                display: "block",
                fontSize: 12,
                fontWeight: 600,
                color: "#334155",
                marginBottom: 4,
              }}
            >
              Логин сотрудника
            </label>
            <input
              required
              autoFocus
              name="username"
              autoComplete="username"
              list="saved-logins-list"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              placeholder="Введите или выберите логин"
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "9px 11px",
                borderRadius: 6,
                border: "1px solid #cbd5e1",
                fontSize: 14,
              }}
            />
            <datalist id="saved-logins-list">
              {savedLogins.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>

          <div style={{ marginBottom: 18 }}>
            <label
              style={{
                display: "block",
                fontSize: 12,
                fontWeight: 600,
                color: "#334155",
                marginBottom: 4,
              }}
            >
              Пароль
            </label>
            <div
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
              }}
            >
              <input
                required
                name="password"
                autoComplete="current-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Введите пароль"
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "9px 38px 9px 11px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  fontSize: 14,
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                title={showPassword ? "Скрыть пароль" : "Показать пароль"}
                style={{
                  position: "absolute",
                  right: 8,
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  fontSize: 16,
                  padding: 4,
                  color: "#64748b",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {showPassword ? "🙈" : "👁️"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            style={{
              width: "100%",
              padding: "10px 16px",
              fontSize: 14,
              fontWeight: 700,
              color: "#fff",
              backgroundColor: "#2563eb",
              border: "none",
              borderRadius: 6,
              cursor: "pointer",
            }}
          >
            {submitting ? "Входим..." : "Войти в систему →"}
          </button>
        </form>

        <div
          style={{
            marginTop: 16,
            paddingTop: 12,
            borderTop: "1px solid #f1f5f9",
            fontSize: 12,
            color: "#64748b",
            textAlign: "center",
          }}
        >
          Первый вход руководителя: логин <strong>admin</strong>, пароль{" "}
          <strong>admin123</strong>
        </div>
      </div>
    </div>
  );
}
