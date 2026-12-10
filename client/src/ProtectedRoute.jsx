import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext.jsx";

// Wrap a page in <ProtectedRoute roles={["HR"]}> to limit who can open it.
// No roles prop = any logged-in user.
// This guard controls browser navigation. Express still checks the token, role and record ownership.
export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="center">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <main className="page"><h1>No access</h1><p>Your role ({user.role}) cannot open this page.</p></main>;
  }
  return children;
}
