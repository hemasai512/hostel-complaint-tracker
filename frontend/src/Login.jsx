import { useState } from "react";

const BASE = import.meta.env.VITE_API_URL || "http://localhost:8080";

function Login({ onLogin, skipIntro }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    identifier: "",
    password: "",
  });
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [started, setStarted] = useState(!!skipIntro);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const switchMode = (newMode) => {
    setMode(newMode);
    setMessage("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    const url = mode === "login" ? `${BASE}/api/auth/login` : `${BASE}/api/auth/signup`;
    const body =
      mode === "login"
        ? { identifier: form.identifier, password: form.password }
        : { name: form.name, email: form.email, mobile: form.mobile, password: form.password };

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (!res.ok) {
        setIsError(true);
        setMessage(data.message || "Something went wrong.");
        return;
      }

      if (mode === "login") {
        onLogin(data);
      } else {
        setIsError(false);
        setMessage(data.message);
        setMode("login");
        setForm({ name: "", email: "", mobile: "", identifier: "", password: "" });
      }
    } catch (err) {
      setIsError(true);
      setMessage("Cannot connect to the server. Please try again.");
    }
  };

    if (!started) {
    return (
      <div className="container login-wrap">
        <h1>Hostel Complaint Tracker</h1>
        <p className="tagline">Report hostel problems and track them until they are resolved.</p>

        <div className="steps">
          <div className="step"><b>1</b><span>Log in</span></div>
          <div className="step"><b>2</b><span>Submit a complaint</span></div>
          <div className="step"><b>3</b><span>Track the status</span></div>
        </div>

        <div className="center-btn">
          <button type="button" className="primary big" onClick={() => setStarted(true)}>
            Get Started
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container login-wrap">
      <h1>Hostel Complaint Tracker</h1>
      <p className="tagline">Report hostel problems and track them until they are resolved.</p>

      <form className="card" onSubmit={handleSubmit}>
        <h2>{mode === "login" ? "Login" : "Sign Up"}</h2>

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

        <label>Password</label>
        <input
          type="password"
          name="password"
          value={form.password}
          onChange={handleChange}
        />

        <div className="buttons">
          <button type="submit" className="primary">
            {mode === "login" ? "Login" : "Create Account"}
          </button>
          <button
            type="button"
            onClick={() => switchMode(mode === "login" ? "signup" : "login")}
          >
            {mode === "login" ? "New user? Sign Up" : "Back to Login"}
          </button>
        </div>

        {message && <p className={isError ? "error" : "message"}>{message}</p>}
      </form>
    </div>
  );
}

export default Login;