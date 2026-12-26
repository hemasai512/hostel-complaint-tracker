import { useEffect, useState } from "react";

const BASE = import.meta.env.VITE_API_URL || "http://localhost:8080";
const API = `${BASE}/api/auth/password`;

const passwordIsStrong = (password) =>
  password.length >= 8 &&
  new TextEncoder().encode(password).length <= 72 &&
  /[a-z]/.test(password) &&
  /[A-Z]/.test(password) &&
  /\d/.test(password) &&
  /[^A-Za-z0-9]/.test(password);

const responseMessage = async (response, fallback) => {
  const data = await response.json().catch(() => ({}));
  return data.message || data.error || fallback;
};

function PasswordRecovery({ token, onBack }) {
  const [screen, setScreen] = useState(token ? "validating" : "forgot");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) return undefined;

    let active = true;
    fetch(`${API}/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await responseMessage(response, "This reset link is invalid or has expired."));
        }
        if (active) setScreen("reset");
      })
      .catch((error) => {
        if (active) {
          setScreen("invalid");
          setMessage(error.message || "Cannot connect to the server. Please try again.");
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (screen !== "success") return undefined;
    const timer = setTimeout(onBack, 1800);
    return () => clearTimeout(timer);
  }, [screen, onBack]);

  const requestReset = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage("");
    setIsError(false);
    try {
      const response = await fetch(`${API}/forgot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (!response.ok) {
        throw new Error(await responseMessage(response, "We could not send a reset email right now."));
      }
      setMessage(await responseMessage(response, "If an account exists for that email, a reset link has been sent."));
    } catch (error) {
      setIsError(true);
      setMessage(error.message || "Cannot connect to the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const submitNewPassword = async (event) => {
    event.preventDefault();
    setMessage("");
    setIsError(false);
    if (password !== confirmPassword) {
      setIsError(true);
      setMessage("Passwords do not match.");
      return;
    }
    if (!passwordIsStrong(password)) {
      setIsError(true);
      setMessage("Use at least 8 characters with lowercase, uppercase, a number, and a symbol (up to 72 UTF-8 bytes).");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${API}/reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: password }),
      });
      if (!response.ok) {
        throw new Error(await responseMessage(response, "This reset link is invalid or has expired."));
      }
      setScreen("success");
      setMessage("Password reset successful. Redirecting to login...");
    } catch (error) {
      setIsError(true);
      setMessage(error.message || "Cannot connect to the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="welcome-page">
      <div className="container login-wrap welcome-content">
        <h1>Hostel Complaint Tracker</h1>
        <section className="card auth-card recovery-card" aria-live="polite">
          <div className="auth-icon">{token ? "🔐" : "✉️"}</div>
          <h2 className="auth-title">
            {!token ? "Forgot password?" : screen === "success" ? "Password reset" : "Reset your password"}
          </h2>
          <p className="auth-sub">
            {!token
              ? "Enter the email address registered to your account."
              : screen === "validating"
              ? "Checking your reset link..."
              : screen === "invalid"
              ? "This reset link cannot be used."
              : screen === "success"
              ? "Your password has been updated."
              : "Choose a new password for your account."}
          </p>

          {!token && (
            <form onSubmit={requestReset}>
              <label htmlFor="recovery-email">Email address</label>
              <input
                id="recovery-email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              {message && <p className={isError ? "error" : "message"}>{message}</p>}
              <button type="submit" className="primary btn-full" disabled={submitting} style={{ marginTop: 18 }}>
                {submitting ? "Sending..." : "Send Reset Link"}
              </button>
            </form>
          )}

          {token && screen === "reset" && (
            <form onSubmit={submitNewPassword}>
              <label htmlFor="new-password">New Password</label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                maxLength={72}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <label htmlFor="confirm-password">Confirm Password</label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                required
                maxLength={72}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
              {message && <p className={isError ? "error" : "message"}>{message}</p>}
              <button type="submit" className="primary btn-full" disabled={submitting} style={{ marginTop: 18 }}>
                {submitting ? "Updating..." : "Reset Password"}
              </button>
            </form>
          )}

          {token && ["validating", "invalid", "success"].includes(screen) && message && (
            <p className={isError ? "error" : "message"}>{message}</p>
          )}

          <div className="auth-links">
            <button type="button" className="link-btn" onClick={onBack}>
              ← Back to Login
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

export default PasswordRecovery;
