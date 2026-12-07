import { createContext, useContext, useEffect, useState } from "react";
import { api, getToken, setToken } from "./api.js";

// Holds "who is logged in" for the whole app.
const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken()); // true while we check a saved token

  // On reload, ask the API to restore the saved session before showing protected pages.
  useEffect(() => {
    if (!getToken()) return;
    api("/api/auth/me")
      .then((d) => setUser({ ...d.user }))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const data = await api("/api/auth/login", { method: "POST", body: { email, password } });
    setToken(data.token);
    setUser(data.user);
  }
  function logout() { setToken(null); setUser(null); }

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
}
