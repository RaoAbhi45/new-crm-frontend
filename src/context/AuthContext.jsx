import { createContext, useState, useEffect } from "react";
import {
  loginApi,
  logoutApi,
  validateTokenApi,
  getStoredToken,
  setTokens,
  clearAuthStorage,
} from "../services/authApi";

export const AuthContext = createContext();

const mapRole = (backendRole = "") => {
  const r = backendRole.toLowerCase();
  if (r.includes("admin"))   return "admin";
  if (r.includes("manager")) return "manager";
  return "bde";
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // On app load: validate stored token or clear session
  useEffect(() => {
    const initAuth = async () => {
      const token = getStoredToken();
      const raw = localStorage.getItem("user");

      if (token && raw) {
        try {
          const data = await validateTokenApi(token);
          if (data.valid) {
            const cached = JSON.parse(raw);
            const role = mapRole(data.role_id || cached.backendRole || "");
            const freshUser = {
              ...cached,
              id:          data.user_id || cached.id,
              name:        data.name || cached.name,
              email:       data.email || cached.email,
              role,
              backendRole: data.role_id || cached.backendRole,
            };
            setUser(freshUser);
            localStorage.setItem("user", JSON.stringify(freshUser));
            setIsAuthenticated(true);
          } else {
            clearAuthStorage();
          }
        } catch {
          // Backend unreachable — trust cached session until next request fails
          try { setUser(JSON.parse(raw)); setIsAuthenticated(true); }
          catch { clearAuthStorage(); }
        }
      } else if (raw && !token) {
        // Restore session that has no JWT (e.g. after a page refresh mid-session)
        try { setUser(JSON.parse(raw)); setIsAuthenticated(true); }
        catch { localStorage.removeItem("user"); }
      }

      setLoading(false);
    };

    initAuth();
  }, []);

  const login = async (email, password) => {
    setLoading(true);
    setError("");
    try {
      if (!email || !password) throw new Error("Email and password required");

      const data = await loginApi(email, password);
      setTokens(data.token, data.refresh_token);

      let name = data.name || data.fullName || "";
      let userEmail = data.email || email;
      try {
        const validated = await validateTokenApi(data.token);
        if (validated.valid) {
          name = validated.name || name;
          userEmail = validated.email || userEmail;
        }
      } catch { /* ignore – name falls back to email prefix */ }
      if (!name) name = email.split("@")[0];

      const role = mapRole(data.role);
      const userData = {
        id:          data.user_id,
        email:       userEmail,
        name,
        role,
        designation: data.designation || (role === "manager" ? "Sales Manager" : "Sales Executive"),
        backendRole: data.role,
      };

      setUser(userData);
      setIsAuthenticated(true);
      localStorage.setItem("user", JSON.stringify(userData));
      setLoading(false);
      return { success: true, role };
    } catch (err) {
      setError(err.message);
      setLoading(false);
      return { success: false, error: err.message };
    }
  };

  const logout = async () => {
    try {
      const token = getStoredToken();
      if (token) await logoutApi(token).catch(() => {});
    } finally {
      setUser(null);
      setIsAuthenticated(false);
      setError("");
      clearAuthStorage();
    }
  };

  const updateUser = (updatedData) => {
    const newUser = { ...user, ...updatedData };
    setUser(newUser);
    localStorage.setItem("user", JSON.stringify(newUser));
  };

  return (
    <AuthContext.Provider value={{
      user, isAuthenticated, loading, error,
      login, logout, updateUser, setUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
