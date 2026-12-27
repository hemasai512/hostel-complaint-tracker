import { useRef, useState } from "react";
import HowItWorks, { BrandMark } from "./HowItWorks";
import { fetchWithTimeout } from "./fetchWithTimeout";
import "./Auth.css";
import "./Landing.css";

const BASE = import.meta.env.PROD
  ? ""
  : import.meta.env.VITE_API_URL || "http://localhost:8080";
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const INDIAN_MOBILE_PATTERN = /^[6-9][0-9]{9}$/;
const TEN_DIGITS_PATTERN = /^[0-9]{10}$/;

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

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

function PasswordField({ id, name, label, value, onChange, show, onToggle, autoComplete, className = "" }) {
  return (
    <div className={className}>
      <label htmlFor={id}>{label}</label>
      <div className="pw-wrap">
        <input
          id={id}
          type={show ? "text" : "password"}
          name={name}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required
        />
        <button
          type="button"
          className="pw-toggle"
          onClick={onToggle}
          title={show ? "Hide password" : "Show password"}
          aria-label={show ? "Hide password" : "Show password"}
        >
          <EyeIcon open={show} />
        </button>
      </div>
    </div>
  );
}

function Login({ onLogin, initialMessage = "" }) {
  // Screens: "landing" (welcome + How It Works on one page) | "login" | "signup"
  const [screen, setScreen] = useState("landing");
  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    identifier: "",
    password: "",
    confirm: "",
  });
  const [message, setMessage] = useState(initialMessage);
  const [isError, setIsError] = useState(!!initialMessage);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const pageRef = useRef(null);
  const welcomeRef = useRef(null);
  const howRef = useRef(null);
  const strength = getStrength(form.password);

  // Adds a soft shadow under the fixed bar once the page has been scrolled

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const goTo = (next) => {
    if (submitLock.current) return;
    setScreen(next);
    setMessage("");
    setIsError(false);
    setShowPw(false);
    setShowConfirm(false);
    setForm((current) => ({
      ...current,
      password: "",
      confirm: "",
    }));
    window.scrollTo(0, 0);
  };

    const scrollToSlide = (ref) => {
      const page = pageRef.current;
      const slide = ref.current;
      if (!page || !slide) return;

      const headerHeight = page.querySelector(".ld-bar")?.getBoundingClientRect().height || 0;
      const targetTop =
        slide.getBoundingClientRect().top -
        page.getBoundingClientRect().top +
        page.scrollTop -
        headerHeight;
      page.scrollTo({
        top: targetTop,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
  };

  const scrollToHow = () => {
    scrollToSlide(howRef);
    // move keyboard focus to the heading once the slide is in view
    setTimeout(() => {
      const heading = howRef.current && howRef.current.querySelector("h2");
      if (heading) heading.focus({ preventScroll: true });
    }, 700);
  };

  const scrollToWelcome = () => scrollToSlide(welcomeRef);

  const fail = (text) => {
    setIsError(true);
    setMessage(text);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitLock.current) return;
    setMessage("");
    const mode = screen;

    if (mode === "login") {
      const id = form.identifier.trim();
      if (!id) return fail("Enter your email address.");
      if (id.includes("@") ? !EMAIL_PATTERN.test(id) : !TEN_DIGITS_PATTERN.test(id)) {
        return fail("Enter a valid email address.");
      }
      if (!form.password) return fail("Enter your password.");
    }

    if (mode === "signup") {
      if (!form.name.trim()) return fail("Full name is required.");
      if (!form.email.trim()) return fail("Email address is required.");
      if (!EMAIL_PATTERN.test(form.email.trim())) return fail("Enter a valid email address.");
      if (!form.mobile.trim()) return fail("Phone number is required.");
      if (!INDIAN_MOBILE_PATTERN.test(form.mobile.trim())) {
        return fail("Enter a valid 10-digit Indian mobile number.");
      }
      if (!form.confirm) return fail("Confirm your password.");
      if (form.password !== form.confirm) return fail("Passwords do not match.");
      if (form.password.length < 6) return fail("Password must be at least 6 characters.");
    }

    const endpoints = {
      login: { path: "/login", body: { identifier: form.identifier.trim(), password: form.password } },
      signup: {
        path: "/signup",
        body: {
          name: form.name.trim(),
          email: form.email.trim(),
          mobile: form.mobile.trim(),
          password: form.password,
          confirmPassword: form.confirm,
        },
      },
    };
    const request = endpoints[mode];

    submitLock.current = true;
    setIsSubmitting(true);
    try {
      const res = await fetchWithTimeout(`${BASE}/api/auth${request.path}`, {
        method: "POST",
        credentials: "include",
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
        const validationMessage = Object.values(data).find(
          (value) => typeof value === "string" && value.trim()
        );
        setMessage(data.message || data.error || validationMessage || "Something went wrong.");
        return;
      }

      if (mode === "login") {
        onLogin(data);
      } else if (mode === "signup") {
        setIsError(false);
        setMessage(data.message);
        setScreen("login");
        setForm({ name: "", email: "", mobile: "", identifier: "", password: "", confirm: "" });
      }
    } catch {
      setIsError(true);
      setMessage("Cannot connect to the server. Please try again.");
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  };

  const alertBox = message && (
    <p
      className={isError ? "au-alert au-alert-error" : "au-alert au-alert-ok"}
      role={isError ? "alert" : "status"}
    >
      {message}
    </p>
  );

  // ---------- Landing page: fixed bar, welcome section, How It Works section ----------
    if (screen === "landing") {
    return (
      <div className="ld-page screen-enter" key="landing" ref={pageRef}>
        <header className="ld-bar">
          <button
            type="button"
            className="ld-brand"
            onClick={scrollToWelcome}
            aria-label="Hostel Complaint Tracker, back to the welcome screen"
            title="Back to the welcome screen"
          >
            <BrandMark size={36} />
            <span className="ld-brand-name">Hostel Complaint Tracker</span>
          </button>
          <nav className="ld-actions" aria-label="Account">
            <button type="button" className="au-btn-outline" onClick={() => goTo("login")}>
              Log in
            </button>
            <button type="button" className="primary" onClick={() => goTo("signup")}>
              Create Account
            </button>
          </nav>
        </header>

        {/* Slide 1: only the title, the description and the link */}
        <section
          className="ld-slide ld-welcome"
          id="welcome"
          ref={welcomeRef}
          aria-labelledby="ld-title"
        >
          <h1 id="ld-title" className="ld-title">Hostel Complaint Tracker</h1>
          <p className="ld-desc">
            Report problems in your hostel room or block and follow each one until it is fixed.
          </p>
          <button type="button" className="ld-more" onClick={scrollToHow}>
            See how residents and administrators use it
            <span className="ld-arrow" aria-hidden="true">↓</span>
          </button>
        </section>

        {/* Slide 2: How It Works, with Log in and Create Account */}
        <section
          className="ld-slide ld-how"
          id="how-it-works"
          ref={howRef}
          aria-labelledby="how-it-works-title"
        >
          <div className="ld-body">
            <HowItWorks variant="full" />
          </div>
        </section>
      </div>
    );
  }

  // ---------- Login page ----------
  if (screen === "login") {
    return (
      <main className="au-page screen-enter" key="login">
        <div className="au-wrap">
          <button
            type="button"
            className="link-btn au-back"
            onClick={() => goTo("landing")}
            disabled={isSubmitting}
          >
            ← Back to home
          </button>
          <form className="au-card" onSubmit={handleSubmit} noValidate>
            <div className="au-brand">
              <BrandMark />
              <span className="au-brand-name">Hostel Complaint Tracker</span>
            </div>
            <h1 className="au-title">Log in</h1>
            <p className="au-sub">Welcome Back! Login to Continue...</p>

            <label htmlFor="login-email">Email Address</label>
            <input
              id="login-email"
              name="identifier"
              type="text"
              inputMode="email"
              autoComplete="username"
              placeholder="you@example.com"
              value={form.identifier}
              onChange={handleChange}
            />

            <PasswordField
              id="login-password"
              name="password"
              label="Password"
              value={form.password}
              onChange={handleChange}
              show={showPw}
              onToggle={() => setShowPw(!showPw)}
              autoComplete="current-password"
            />

            {alertBox}

            <button type="submit" className="primary btn-full au-submit" disabled={isSubmitting}>
              {isSubmitting && <span className="loading-spinner button-spinner" aria-hidden="true"></span>}
              {isSubmitting ? "Logging in..." : "Log in"}
            </button>

            <p className="au-foot">
              New here?
              <button type="button" className="link-btn" onClick={() => goTo("signup")} disabled={isSubmitting}>
                Create account
              </button>
            </p>
          </form>
        </div>
      </main>
    );
  }

  // ---------- Registration page ----------
  return (
    <main className="au-page screen-enter" key="signup">
      <div className="au-wrap au-wrap-wide">
        <button
          type="button"
          className="link-btn au-back"
          onClick={() => goTo("landing")}
          disabled={isSubmitting}
        >
          ← Back to home
        </button>
        <form className="au-card" onSubmit={handleSubmit} noValidate>
          <div className="au-brand">
            <BrandMark />
            <span className="au-brand-name">Hostel Complaint Tracker</span>
          </div>
          <h1 className="au-title">Create your account</h1>
          <p className="au-sub">Sign up with your name, email address and phone number.</p>

          <div className="au-grid">
            <div>
              <label htmlFor="signup-name">Full Name</label>
              <input
                id="signup-name"
                name="name"
                autoComplete="name"
                value={form.name}
                onChange={handleChange}
                required
              />
            </div>

            <div>
              <label htmlFor="signup-email">Email Address</label>
              <input
                id="signup-email"
                name="email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={handleChange}
                required
              />
            </div>

            <div>
              <label htmlFor="signup-mobile">Phone Number</label>
              <input
                id="signup-mobile"
                name="mobile"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                maxLength={10}
                value={form.mobile}
                onChange={handleChange}
                required
              />
            </div>

            <div>
              <PasswordField
                id="signup-password"
                name="password"
                label="Password"
                value={form.password}
                onChange={handleChange}
                show={showPw}
                onToggle={() => setShowPw(!showPw)}
                autoComplete="new-password"
              />
              {form.password && (
                <div className="strength">
                  <div className="strength-bar">
                    <div className={`strength-fill s${strength.level}`}></div>
                  </div>
                  <span className={`strength-text s${strength.level}`}>{strength.label}</span>
                </div>
              )}
            </div>

            <PasswordField
              className="au-full"
              id="signup-confirm"
              name="confirm"
              label="Confirm Password"
              value={form.confirm}
              onChange={handleChange}
              show={showConfirm}
              onToggle={() => setShowConfirm(!showConfirm)}
              autoComplete="new-password"
            />
          </div>

          {form.confirm && form.confirm !== form.password && (
            <p className="error">Passwords do not match.</p>
          )}
          {form.confirm && form.confirm === form.password && (
            <p className="ok">Passwords match.</p>
          )}

          {alertBox}

          <button type="submit" className="primary btn-full au-submit" disabled={isSubmitting}>
            {isSubmitting && <span className="loading-spinner button-spinner" aria-hidden="true"></span>}
            {isSubmitting ? "Creating account..." : "Create account"}
          </button>

          <p className="au-foot">
            Already have an account?
            <button type="button" className="link-btn" onClick={() => goTo("login")} disabled={isSubmitting}>
              Log in
            </button>
          </p>
        </form>
      </div>
    </main>
  );
}

export default Login;