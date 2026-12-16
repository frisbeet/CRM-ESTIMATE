import { createContext, useContext, useEffect, useState } from "react";
import { authApi, getStoredToken, setStoredToken } from "../api/authApi";
import type { User } from "./types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  loginUser: (login: string, password: string) => Promise<void>;
  logoutUser: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    authApi
      .getMe()
      .then(setUser)
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const loginUser = async (login: string, password: string) => {
    const res = await authApi.login(login, password);
    setStoredToken(res.token);
    setUser(res.user);
  };

  const logoutUser = () => {
    localStorage.removeItem("crm_estimate_active_project_id");
    setStoredToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, loginUser, logoutUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
