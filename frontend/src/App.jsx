import { useEffect, useState } from "react";
import "./App.css";
import "./Student.css";
import Login from "./Login";
import PasswordRecovery from "./PasswordRecovery";
import Tracking from "./Tracking";
import Admin from "./Admin";

const API = (import.meta.env.VITE_API_URL || "http://localhost:8080") + "/api/complaints";

const emptyForm = {
  studentName: "",
  roomNumber: "",
  category: "",
  description: "",
};

const CATEGORIES = [
  { value: "Water" },
  { value: "Electricity"},
  { value: "Wi-Fi"},
  { value: "Cleaning"},
  { value: "Other"},
];

const STATUSES = ["Pending", "In Progress", "Resolved"];

const NAV = [
  { key: "form",  label: "New Complaint" },
  { key: "All", label: "All Complaints" },
  { key: "Pending",label: "Pending" },
  { key: "In Progress",  label: "In Progress" },
  { key: "Resolved", label: "Resolved" },
  { key: "track",  label: "Track Complaints" },
];

const MAX_DESC = 200;
const MAX_NAME = 50;

const badgeClass = (status) =>
  status === "Resolved"
    ? "badge-resolved"
    : status === "In Progress"
    ? "badge-progress"
    : "badge-pending";

const formatDateTime = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
  return `${date} | ${time}`;
};

function App() {
  const [complaints, setComplaints] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [toast, setToast] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [user, setUser] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggedOut, setLoggedOut] = useState(false);
  const [view, setView] = useState("form");
  const [search, setSearch] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [trackingFor, setTrackingFor] = useState(null);
  const [authView, setAuthView] = useState("login");

  const showToast = (text, type = "success") => setToast({ text, type });

  // READ: get this student's complaints from the backend
  const loadComplaints = async () => {
    try {
      const res = await fetch(`${API}?userId=${user.id}`);
      if (!res.ok) {
        showToast("Could not load complaints.", "error");
        return;
      }
      setComplaints(await res.json());
    } catch (err) {
      showToast("Cannot connect to the backend. Is Spring Boot running?", "error");
    }
  };

  useEffect(() => {
    if (user && user.role !== "ADMIN") loadComplaints();
  }, [user]);

  // Notifications disappear after 4 seconds
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleLogin = (u) => {
    setUser(u);
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setErrors({});
  };

  const goTo = (key) => {
    if (key === "form") resetForm();
    setView(key);
    setSearch("");
    setSidebarOpen(false);
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // CREATE or UPDATE
  const handleSubmit = async (e) => {
    e.preventDefault();

    const found = {};
    if (!form.studentName.trim()) found.studentName = "Resident name is required.";
    if (!form.roomNumber.trim()) found.roomNumber = "Hostel block / room number is required.";
    if (form.description.trim().length < 5)
      found.description = "Description must be at least 5 characters.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const url = editingId ? `${API}/${editingId}` : API;
    const method = editingId ? "PUT" : "POST";
    const payload = {
      studentName: form.studentName.trim(),
      roomNumber: form.roomNumber.trim(),
      category: form.category,
      description: form.description.trim(),
      userId: user.id,
    };

    setSubmitting(true);
    try {
      const res = await fetch(url, {
        method: method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.status === 400) {
        const data = await res.json().catch(() => ({}));
        if (data.error) {
          showToast(data.error, "error");
        } else {
          setErrors(data);
        }
        return;
      }
      if (!res.ok) {
        showToast("Something went wrong. Please try again.", "error");
        return;
      }

      showToast(
        editingId ? "Complaint updated successfully." : "Complaint submitted successfully!"
      );
      resetForm();
      loadComplaints();
    } catch (err) {
      showToast("Cannot connect to the backend. Is Spring Boot running?", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Fill the form with the complaint to edit
  const handleEdit = (c) => {
    setForm({
      studentName: c.studentName || user.name || "",
      roomNumber: c.roomNumber,
      category: c.category,
      description: c.description,
    });
    setEditingId(c.id);
    setErrors({});
    setView("form");
    window.scrollTo(0, 0);
  };

  // DELETE
  const handleDelete = async (id) => {
    if (!window.confirm("Delete this complaint?")) return;
    try {
      const res = await fetch(`${API}/${id}`, { method: "DELETE" });
      if (!res.ok) {
        showToast("Could not delete the complaint.", "error");
        return;
      }
      showToast("Complaint deleted.");
      loadComplaints();
    } catch (err) {
      showToast("Cannot connect to the backend. Is Spring Boot running?", "error");
    }
  };

  const handleLogout = () => {
    setUser(null);
    setComplaints([]);
    setToast(null);
    resetForm();
    setView("form");
    setSearch("");
    setMenuOpen(false);
    setTrackingFor(null);
    setLoggedOut(true);
  };

  if (!user) {
    const resetToken = new URLSearchParams(window.location.hash.slice(1)).get("resetToken");
    if (resetToken || authView === "forgot") {
      return (
        <PasswordRecovery
          token={resetToken}
          onBack={() => {
            window.history.replaceState({}, "", window.location.pathname);
            setAuthView("login");
          }}
        />
      );
    }
    return (
      <Login
        onLogin={handleLogin}
        onForgotPassword={() => setAuthView("forgot")}
        skipIntro={loggedOut}
      />
    );
  }

  if (user.role === "ADMIN") {
    return <Admin user={user} api={API} onLogout={handleLogout} />;
  }

  const countFor = (key) => {
    if (key === "All") return complaints.length;
    if (STATUSES.includes(key)) return complaints.filter((c) => c.status === key).length;
    return null;
  };

  let list = complaints;
  if (STATUSES.includes(view)) list = list.filter((c) => c.status === view);
  const q = search.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (c) =>
        String(c.id).includes(q) ||
        (c.title || "").toLowerCase().includes(q) ||
        String(c.roomNumber || "").toLowerCase().includes(q)
    );
  }

  const listTitle =
    view === "track"
      ? "Track Complaints"
      : view === "All"
      ? "All Complaints"
      : `${view} Complaints`;

  const emptyListMessage = search
    ? "No complaints match your search."
    : view === "Pending"
    ? "No pending problems."
    : view === "In Progress"
    ? "No complaints are in progress."
    : view === "Resolved"
    ? "No resolved complaints."
    : 'No complaints yet. Use "New Complaint" to submit one.';

  const renderCard = (c) => (
    <div className="c-card" key={c.id}>
      <div className="c-head">
        <div>
          <div className="c-title">{c.title || c.category}</div>
          <div className="c-id">Complaint ID: #{c.id}</div>
        </div>
        <span className={`badge ${badgeClass(c.status)}`}>{c.status}</span>
      </div>

      <div className="c-meta">
        <div><span className="k">Category</span>{c.category}</div>
        <div><span className="k">Room</span>{c.roomNumber}</div>
        <div><span className="k">Submitted</span>{formatDateTime(c.createdAt)}</div>
        <div><span className="k">Assigned staff</span>{c.assignedStaff || "Not assigned yet"}</div>
      </div>

      <div className="c-desc">{c.description}</div>

      <div className="c-actions">
        {view === "track" && (
          <button className="primary" onClick={() => setTrackingFor(c)}>
            Track
          </button>
        )}
        {c.status === "Pending" && (
          <>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleEdit(c);
              }}
            >
              Edit
            </button>
            <button
              className="danger"
              onClick={(e) => {
                e.stopPropagation();
                handleDelete(c.id);
              }}
            >
              Delete
            </button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="welcome-page">
      <div className="app-shell welcome-content">
      <header className="topbar app-topbar">
        <div className="topbar-left">
          <button
            className="hamburger"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label="Toggle menu"
            title="Menu"
          >
            ☰
          </button>
          <h1>Hostel Complaint Tracker</h1>
        </div>
        <div className="profile">
          <button
            className="avatar"
            onClick={() => setMenuOpen(!menuOpen)}
            title="Profile"
          >
            {user.name ? user.name.charAt(0).toUpperCase() : "U"}
          </button>
          {menuOpen && (
            <>
              <div className="menu-backdrop" onClick={() => setMenuOpen(false)}></div>
              <div className="menu">
                <div className="menu-name">{user.name}</div>
                <button onClick={handleLogout}>Logout</button>
              </div>
            </>
          )}
        </div>
      </header>

            <div className={`app-body ${sidebarOpen ? "sb-open" : "sb-closed"}`}>
        <aside className="sidebar">
          <div className="sidebar-head">
            <button
              type="button"
              className="sidebar-close"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close menu"
            >
              ✕
            </button>
          </div>
          <nav>
            {NAV.map((item) => {
              const count = countFor(item.key);
              return (
                <button
                  key={item.key}
                  className={`nav-item ${view === item.key ? "active" : ""}`}
                  onClick={() => goTo(item.key)}
                >
                  <span className="nav-label">{item.label}</span>
                  {count !== null && <span className="nav-count">{count}</span>}
                </button>
              );
            })}
          </nav>
        </aside>
        {sidebarOpen && <div className="sb-overlay" onClick={() => setSidebarOpen(false)}></div>}

        <main className="content">
          {view === "form" ? (
            <div className="form-wrap">
                <form className="card complaint-form" onSubmit={handleSubmit} noValidate>
                <h2>{editingId ? `Edit Complaint #${editingId}` : "Submit a Complaint"}</h2>

                <div className="field-row">
                  <div>
                    <label>Resident Name</label>
                    <input
                      name="studentName"
                      maxLength={MAX_NAME}
                      placeholder="Enter resident name"
                      value={form.studentName}
                      onChange={handleChange}
                    />
                    {errors.studentName && <p className="error">{errors.studentName}</p>}
                  </div>

                  <div>
                    <label>Complaint Category</label>
                    <select name="category" value={form.category} onChange={handleChange}>
                      <option value="">Select a category</option>
                      {CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.icon} {c.value}
                        </option>
                      ))}
                    </select>
                    {errors.category && <p className="error">{errors.category}</p>}
                  </div>

                  <div>
                    <label>Hostel Block / Room Number</label>
                    <input
                      name="roomNumber"
                      maxLength={10}
                      placeholder="e.g. A-204"
                      value={form.roomNumber}
                      onChange={handleChange}
                    />
                    {errors.roomNumber && <p className="error">{errors.roomNumber}</p>}
                  </div>
                </div>

                <div className="field-desc">
                  <label>Complaint Description</label>
                  <textarea
                    name="description"
                    maxLength={MAX_DESC}
                    placeholder="Describe the problem in a few words"
                    value={form.description}
                    onChange={handleChange}
                  />
                  <p className="field-hint">
                    {form.description.length} / {MAX_DESC}
                  </p>
                  {errors.description && <p className="error">{errors.description}</p>}
                </div>

                <div className="buttons">
                  <button type="submit" className="primary" disabled={submitting}>
                    {submitting
                      ? "Please wait..."
                      : editingId
                      ? "Update Complaint"
                      : "Submit Complaint"}
                  </button>
                  <button type="button" onClick={resetForm}>
                    {editingId ? "Cancel" : "Clear"}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div>
              <div className="list-head">
                <h2>{listTitle}</h2>
                <input
                  placeholder={
                    view === "track" ? "Search by complaint ID" : "Search by ID, title or room"
                  }
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              {list.length === 0 ? (
                <div className="card">
                  <p style={{ margin: 0 }}>{emptyListMessage}</p>
                </div>
              ) : (
                <div className="c-grid">{list.map(renderCard)}</div>
              )}
            </div>
          )}
        </main>
      </div>

      {toast && <div className={`toast ${toast.type}`}>{toast.text}</div>}

      {trackingFor && (
        <Tracking
          complaint={trackingFor}
          api={API}
          userId={user.id}
          onClose={() => setTrackingFor(null)}
        />
      )}
    </div>
  </div>
  );
}

export default App;