import { useState } from "react";
import HowItWorks from "./HowItWorks";

const BASE = import.meta.env.VITE_API_URL || "http://localhost:8080";

const getStrength = (pw) => {
  if (!pw) return { level: 0, label: "" };
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 2) return { level: 1, label: "Weak" };
  if (score === 3) return { level: 2, label: "Medium" };
  return { level: 3, label: "Strong" };
};

const EyeIcon = ({ open }) =>
  open ? (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );

function Login({ onLogin, onForgotPassword, skipIntro }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    identifier: "",
    password: "",
    confirm: "",
  });
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [started, setStarted] = useState(!!skipIntro);
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const strength = getStrength(form.password);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const switchMode = (newMode) => {
    setMode(newMode);
    setMessage("");
    setIsError(false);
    setShowPw(false);
    setShowConfirm(false);
    setForm((current) => ({
      ...current,
      password: "",
      confirm: "",
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    if (mode === "login" && (!form.identifier.trim() || !form.password)) {
      setIsError(true);
      setMessage("Enter your email or mobile number and password.");
      return;
    }

    if (
      mode === "signup" &&
      (!form.name.trim() || (!form.email.trim() && !form.mobile.trim()))
    ) {
      setIsError(true);
      setMessage("Enter your name and an email or mobile number.");
      return;
    }

    if (mode === "signup" && form.password !== form.confirm) {
      setIsError(true);
      setMessage("Passwords do not match.");
      return;
    }

    if (mode === "signup" && form.password.length < 6) {
      setIsError(true);
      setMessage("Password must be at least 6 characters.");
      return;
    }

    const endpoints = {
      login: { path: "/login", body: { identifier: form.identifier, password: form.password } },
      signup: {
        path: "/signup",
        body: { name: form.name, email: form.email, mobile: form.mobile, password: form.password },
      },
    };
    const request = endpoints[mode];

    try {
      const res = await fetch(`${BASE}/api/auth${request.path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request.body),
      });
      const text = await res.text();
      let data = {};
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = {};
        }
      }

      if (!res.ok) {
        setIsError(true);
        setMessage(data.message || data.error || "Something went wrong.");
        return;
      }

      if (mode === "login") {
        onLogin(data);
      } else if (mode === "signup") {
        setIsError(false);
        setMessage(data.message);
        setMode("login");
        setForm({ name: "", email: "", mobile: "", identifier: "", password: "", confirm: "" });
      }
    } catch {
      setIsError(true);
      setMessage("Cannot connect to the server. Please try again.");
    }
  };

  // Welcome page: 3 steps with animated background
  if (!started) {
    return (
      <div className="welcome-page">
        <div className="container welcome-content">
          <HowItWorks />
          <div className="center-btn intro-start">
            <button type="button" className="primary big" onClick={() => setStarted(true)}>
              Get Started
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="welcome-page">
      <div className="container login-wrap welcome-content">
        <h1>Hostel Complaint Tracker</h1>

        <form className="card auth-card" onSubmit={handleSubmit}>
          <div className="auth-icon">{mode === "login" ? "🔐" : "📝"}</div>
          <h2 className="auth-title">
            {mode === "login"
              ? "Welcome back"
              : "Create your account"}
          </h2>
          <p className="auth-sub">
            {mode === "login"
              ? "Log in to submit and track your complaints."
              : "Sign up with an email or a mobile number."}
          </p>

          {mode === "signup" && (
            <>
              <label>Name</label>
              <input name="name" value={form.name} onChange={handleChange} />

              <label>Email (optional if you enter a mobile number)</label>
              <input name="email" value={form.email} onChange={handleChange} />

              <label>Mobile Number (optional if you enter an email)</label>
              <input name="mobile" value={form.mobile} onChange={handleChange} />
            </>
          )}

          {mode === "login" && (
            <>
              <label>Email or Mobile Number</label>
              <input name="identifier" value={form.identifier} onChange={handleChange} />
            </>
          )}

          {mode === "login" || mode === "signup" ? (
            <>
              <label>Password</label>
              <div className="pw-wrap">
                <input
                  type={showPw ? "text" : "password"}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                />
                <button
                  type="button"
                  className="pw-toggle"
                  onClick={() => setShowPw(!showPw)}
                  title={showPw ? "Hide password" : "Show password"}
                  aria-label={showPw ? "Hide password" : "Show password"}
                >
                  <EyeIcon open={showPw} />
                </button>
              </div>
            </>
          ) : null}

          {mode === "login" && (
            <button
              type="button"
              className="link-btn forgot-link"
              onClick={onForgotPassword}
            >
              Forgot password?
            </button>
          )}

          {mode === "signup" && form.password && (
            <div className="strength">
              <div className="strength-bar">
                <div className={`strength-fill s${strength.level}`}></div>
              </div>
              <span className={`strength-text s${strength.level}`}>{strength.label}</span>
            </div>
          )}

          {mode === "signup" && (
            <>
              <label>Confirm Password</label>
              <div className="pw-wrap">
                <input
                  type={showConfirm ? "text" : "password"}
                  name="confirm"
                  value={form.confirm}
                  onChange={handleChange}
                />
                <button
                  type="button"
                  className="pw-toggle"
                  onClick={() => setShowConfirm(!showConfirm)}
                  title={showConfirm ? "Hide password" : "Show password"}
                  aria-label={showConfirm ? "Hide password" : "Show password"}
                >
                  <EyeIcon open={showConfirm} />
                </button>
              </div>
              {form.confirm && form.confirm !== form.password && (
                <p className="error">Passwords do not match.</p>
              )}
              {form.confirm && form.confirm === form.password && (
                <p className="ok">Passwords match.</p>
              )}
            </>
          )}

          {message && <p className={isError ? "error" : "message"}>{message}</p>}

          <button type="submit" className="primary btn-full" style={{ marginTop: 18 }}>
            {mode === "login"
              ? "Login"
              : "Create Account"}
          </button>

          <div className="auth-links">
            {["login", "signup"].includes(mode) ? (
              <button type="button" className="link-btn" onClick={() => setStarted(false)}>
                ← Back
              </button>
            ) : (
              <button type="button" className="link-btn" onClick={() => switchMode("login")}>
                Back to Login
              </button>
            )}
            {mode === "login" && (
              <>
                <button type="button" className="link-btn" onClick={() => switchMode("signup")}>
                  New user? Sign Up
                </button>
              </>
            )}
            {mode === "signup" && (
              <button type="button" className="link-btn" onClick={() => switchMode("login")}>
                Already have an account? Login
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export default Login;