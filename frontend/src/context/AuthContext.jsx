import { createContext, useState, useEffect } from "react";
import { apiFetch } from "../services/api";

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // 🔐 HYDRATE AUTH FROM JWT (SOURCE OF TRUTH = BACKEND)
  useEffect(() => {
    const token = localStorage.getItem("access_token");

    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    apiFetch("/auth/me")
      .then((res) => {
        setUser(res.user);
      })
      .catch(() => {
        localStorage.removeItem("access_token");
        setUser(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  // ✅ LOGIN — MATCH BACKEND RESPONSE
  const login = ({ access_token, user }) => {
    localStorage.setItem("access_token", access_token);
    setUser(user);
  };

  // ✅ LOGOUT
  const logout = () => {
    localStorage.removeItem("access_token");
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
