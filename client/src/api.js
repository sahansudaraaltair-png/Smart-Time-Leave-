// One small helper for talking to the Express API. It adds the login token
// automatically and turns errors into readable messages.
const BASE = import.meta.env.VITE_API_URL || "";

export function getToken() { return localStorage.getItem("token"); }
export function setToken(t) { t ? localStorage.setItem("token", t) : localStorage.removeItem("token"); }

export async function api(path, { method = "GET", body, responseType = "json" } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.ok && responseType === "text") return res.text();
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}
