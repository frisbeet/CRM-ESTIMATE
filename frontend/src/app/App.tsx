import { useState } from "react";
import { AuthProvider, useAuth } from "../features/auth/model/AuthContext";
import { USER_ROLE_LABELS } from "../features/auth/model/types";
import { LoginPage } from "../features/auth/ui/LoginPage";
import { UsersManagementModal } from "../features/auth/ui/UsersManagementModal";
import { MyTasksModal } from "../features/crm-funnel/ui/MyTasksModal";
import ProjectsPage from "../pages/ProjectsListPage/ProjectsPage";
import "./styles/App.css";

function AppShell() {
  const { user, loading, logoutUser } = useAuth();
  const [isUsersOpen, setIsUsersOpen] = useState(false);
  const [isMyTasksOpen, setIsMyTasksOpen] = useState(false);
  const [jumpProjectId, setJumpProjectId] = useState<string | null>(null);

  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: "center" }}>Проверка сессии...</div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <div>
      <div
        style={{
          padding: "8px 20px",
          backgroundColor: "#0f172a",
          color: "#f8fafc",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          fontSize: 13,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <strong>🏗️ СтройСмета ERP</strong>
          <span style={{ color: "#94a3b8" }}>|</span>
          <span>👤 {user.full_name}</span>
          <span
            style={{
              padding: "2px 8px",
              borderRadius: 999,
              backgroundColor: "#1e293b",
              fontSize: 12,
              color: "#93c5fd",
            }}
          >
            {USER_ROLE_LABELS[user.role] || user.role}
          </span>
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button
            onClick={() => setIsMyTasksOpen(true)}
            style={{
              padding: "5px 12px",
              fontSize: 12,
              fontWeight: 700,
              color: "#fff",
              backgroundColor: "#2563eb",
              border: "none",
              borderRadius: 5,
              cursor: "pointer",
            }}
          >
            ✅ Мои задачи
          </button>

          {user.role === "admin" && (
            <button
              onClick={() => setIsUsersOpen(true)}
              style={{
                padding: "5px 12px",
                fontSize: 12,
                fontWeight: 600,
                color: "#e2e8f0",
                backgroundColor: "#1e293b",
                border: "1px solid #334155",
                borderRadius: 5,
                cursor: "pointer",
              }}
            >
              👥 Сотрудники
            </button>
          )}

          <button
            onClick={logoutUser}
            style={{
              padding: "5px 10px",
              fontSize: 12,
              color: "#cbd5e1",
              backgroundColor: "transparent",
              border: "1px solid #334155",
              borderRadius: 5,
              cursor: "pointer",
            }}
          >
            Выйти
          </button>
        </div>
      </div>

      <ProjectsPage
        externalProjectId={jumpProjectId}
        onExternalProjectHandled={() => setJumpProjectId(null)}
      />

      <UsersManagementModal
        isOpen={isUsersOpen}
        onClose={() => setIsUsersOpen(false)}
      />
      <MyTasksModal
        isOpen={isMyTasksOpen}
        onClose={() => setIsMyTasksOpen(false)}
        onOpenProject={(id) => setJumpProjectId(id)}
      />
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

export default App;
