import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

// Placeholder home page. The BA's UI designs decide what really goes here (TL-36).
export default function Dashboard() {
  const { user, logout } = useAuth();
  return (
    <main className="page">
      <header className="bar">
        <h1>Welcome, {user.name}</h1>
        <button className="ghost" onClick={logout}>Sign out</button>
      </header>
      <p>You are signed in as <strong>{user.role}</strong>.</p>
      {user.role === "HR" && <p><Link to="/hr">Open the HR area</Link></p>}
      <p className="muted">Leave, timesheet and approval screens will appear here as they are built.</p>
    </main>
  );
}
