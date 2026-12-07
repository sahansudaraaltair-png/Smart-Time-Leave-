import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import SurgeWordmark from "../components/SurgeWordmark.jsx";

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-screen">
      <header className="login-header">
        <SurgeWordmark />
        <span className="login-context">Internal workspace</span>
      </header>

      <main className="login-main">
        <section className="login-card" aria-labelledby="login-heading">
          <h1 id="login-heading">Sign in</h1>
          <p className="login-intro">Access your Surge workspace.</p>

          <form onSubmit={onSubmit} className="login-form" aria-busy={busy}>
            <div className="login-field">
              <label htmlFor="login-email">Work email</label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                placeholder="Enter your work email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="login-field">
              <label htmlFor="login-password">Password</label>
              <div className="login-password">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  className="login-password-toggle"
                  aria-controls="login-password"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  <span className="login-password-icon" aria-hidden="true" />
                </button>
              </div>
            </div>

            {error && <p className="login-error error" role="alert">{error}</p>}
            <button type="submit" className="login-submit" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </section>
      </main>

      <footer className="login-footer">© {new Date().getFullYear()} Surge</footer>
    </div>
  );
}
