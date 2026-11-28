import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

// Proves the role check works on BOTH sides: the route is HR-only here,
// and the API call below is HR-only on the server.
export default function HrArea() {
  const [msg, setMsg] = useState("Checking…");
  useEffect(() => { api("/api/hr/ping").then((d) => setMsg(d.message)).catch((e) => setMsg(e.message)); }, []);
  return (
    <main className="page">
      <h1>HR area</h1>
      <p>Server says: {msg}</p>
      <p><Link to="/">Back</Link></p>
    </main>
  );
}
