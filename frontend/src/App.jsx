import { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import Admin from "./Admin";
import Login from "./Login";
import LoadingIndicator from "./Loading";
import Tracking from "./Tracking";
import { fetchWithTimeout } from "./fetchWithTimeout";

const API_BASE = import.meta.env.PROD
  ? ""
  : import.meta.env.VITE_API_URL || "http://localhost:8080";
const API = API_BASE + "/api/complaints";
const AUTH_API = API_BASE + "/api/auth";

const emptyForm = {
  studentName: "",
  roomNumber: "",
  category: "Water",
  description: "",
};

const CATEGORIES = [
  { value: "Water", icon: "💧" },
  { value: "Electricity", icon: "⚡" },
  { value: "Wi-Fi", icon: "📶" },
  { value: "Cleaning", icon: "🧹" },
  { value: "Other", icon: "📝" },
];

const MAX_DESC = 200;
const SIDEBAR_ITEMS = [
  "All Complaints",
  "Pending",
  "In Progress",
  "Resolved",
  "Track Complaints",
];

const routeFromHash = () => {
  const routes = {
    home: { view: "home", section: "All Complaints" },
    "my-complaints": { view: "myComplaints", section: "All Complaints" },
    profile: { view: "profile", section: "All Complaints" },
    "all-complaints": { view: "list", section: "All Complaints" },
    pending: { view: "list", section: "Pending" },
    "in-progress": { view: "list", section: "In Progress" },
    resolved: { view: "list", section: "Resolved" },
    "track-complaints": { view: "tracking", section: "Track Complaints" },
  };
  return routes[window.location.hash.slice(1)] || routes.home;
};

const routeHash = (view, section) => {
  if (view === "admin") return "admin";
  if (view === "myComplaints") return "my-complaints";
  if (view === "profile") return "profile";
  if (view === "tracking") return "track-complaints";
  if (view === "list") {
    return section === "In Progress" ? "in-progress" : section.toLowerCase().replaceAll(" ", "-");
  }
  return "home";
};

const isAdmin = (account) => String(account?.role || "").toUpperCase() === "ADMIN";

const badgeClass = (status) =>
  status === "Resolved"
    ? "badge-resolved"
    : status === "In Progress"
    ? "badge-progress"
    : "badge-pending";

function App() {
  const [complaints, setComplaints] = useState([]);
  const [complaintsLoading, setComplaintsLoading] = useState(true);
  const [complaintsError, setComplaintsError] = useState("");
  const [submittingComplaint, setSubmittingComplaint] = useState(false);
  const complaintSubmitLock = useRef(false);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [user, setUser] = useState(null);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState({ name: "", email: "", mobile: "" });
  const [currentPassword, setCurrentPassword] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileNotice, setProfileNotice] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginNotice, setLoginNotice] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [view, setView] = useState("home");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("All");
  const [filterCategory, setFilterCategory] = useState("All");
  const [activeSection, setActiveSection] = useState("All Complaints");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [trackingComplaint, setTrackingComplaint] = useState(null);

  // A blank form with the logged-in student's name already filled in
  const blankForm = () => ({ ...emptyForm, studentName: user ? user.name : "" });
  const currentUserId = user?.id;
  const currentUserIsAdmin = isAdmin(user);

  const expireSession = useCallback(() => {
    setUser(null);
    setComplaints([]);
    setTrackingComplaint(null);
    setLoginNotice("Your session has expired. Please log in again.");
  }, []);

  useEffect(() => {
    let cancelled = false;
    const restoreSession = async () => {
      try {
        const response = await fetchWithTimeout(`${AUTH_API}/session`, { credentials: "include" });
        if (response.status === 401) {
          if (!cancelled && window.location.hash) {
            setLoginNotice("Your session has expired. Please log in again.");
          }
          return;
        }
        if (!response.ok) {
          throw new Error(`Session verification failed (error ${response.status}).`);
        }

        const account = await response.json();
        if (cancelled) return;
        setUser(account);
        setForm({ ...emptyForm, studentName: account.name || "" });
        if (isAdmin(account)) {
          setView("admin");
        } else {
          const route = routeFromHash();
          setView(route.view);
          setActiveSection(route.section);
        }
      } catch {
        if (!cancelled) {
          setLoginNotice("Could not verify your session. Check your connection and log in again.");
        }
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    };

    restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!currentUserId) return;
    const hash = currentUserIsAdmin ? "admin" : routeHash(view, activeSection);
    if (window.location.hash.slice(1) !== hash) {
      window.location.hash = hash;
    }
  }, [currentUserId, currentUserIsAdmin, view, activeSection]);

  useEffect(() => {
    const restoreRouteFromHash = () => {
      if (!currentUserId) return;
      if (currentUserIsAdmin) {
        setView("admin");
        return;
      }
      const route = routeFromHash();
      setView(route.view);
      setActiveSection(route.section);
    };
    window.addEventListener("hashchange", restoreRouteFromHash);
    return () => window.removeEventListener("hashchange", restoreRouteFromHash);
  }, [currentUserId, currentUserIsAdmin]);

  useEffect(() => {
    if (!currentUserId) return;

    let cancelled = false;
    const checkSession = async () => {
      try {
        const response = await fetchWithTimeout(`${AUTH_API}/session`, { credentials: "include" });
        if (response.status === 401 && !cancelled) expireSession();
        if (response.ok && !cancelled) setUser(await response.json());
      } catch {
        if (!cancelled) {
          setMessage("Unable to verify your session right now. Check your connection and try again.");
        }
      }
    };
    const timer = window.setInterval(checkSession, 60_000);
    window.addEventListener("focus", checkSession);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", checkSession);
    };
  }, [currentUserId, expireSession]);

  const loadComplaints = useCallback(async () => {
    try {
      const res = await fetchWithTimeout(API, { credentials: "include" });
      if (res.status === 401) {
        expireSession();
        return;
      }
      if (!res.ok) {
        setComplaintsError("Could not load complaints. Please try again.");
        return;
      }
      const data = await res.json();
      setComplaints(data);
    } catch {
      setComplaintsError("Cannot connect to the backend. Please check your connection and retry.");
    } finally {
      setComplaintsLoading(false);
    }
  }, [expireSession]);

  const refreshComplaints = () => {
    setComplaintsLoading(true);
    setComplaintsError("");
    void loadComplaints();
  };

  useEffect(() => {
    if (!currentUserId || currentUserIsAdmin) return;
    const timer = window.setTimeout(() => void loadComplaints(), 0);
    return () => window.clearTimeout(timer);
  }, [currentUserId, currentUserIsAdmin, loadComplaints]);

  // Messages disappear after 4 seconds
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  const handleLogin = (u) => {
    setLoginNotice("");
    setUser(u);
    setView(isAdmin(u) ? "admin" : "home");
    setActiveSection("All Complaints");
    setSidebarOpen(false);
    setSearch("");
    setFilterStatus("All");
    setFilterCategory("All");
    setComplaintsError("");
    setComplaintsLoading(!isAdmin(u));
    setForm({ ...emptyForm, studentName: u.name || "" });
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // Create a complaint
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (complaintSubmitLock.current) return;
    complaintSubmitLock.current = true;
    setSubmittingComplaint(true);
    setErrors({});
    setMessage("");

    try {
      const res = await fetchWithTimeout(API, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, userId: user.id }),
      });

      if (res.status === 401) {
        expireSession();
        return;
      }
      if (res.status === 400) {
        setErrors(await res.json());
        return;
      }
      if (!res.ok) {
        setMessage("Something went wrong. Please try again.");
        return;
      }

      setMessage("Complaint added.");
      setForm(blankForm());
      refreshComplaints();
    } catch {
      setMessage("Cannot connect to the backend. Is Spring Boot running?");
    } finally {
      complaintSubmitLock.current = false;
      setSubmittingComplaint(false);
    }
  };

  // Clear the form (keeps the student's name)
  const handleClear = () => {
    setForm(blankForm());
    setErrors({});
    setMessage("");
  };

  const openProfile = async () => {
    setMenuOpen(false);
    setProfileNotice("");
    setProfileLoadError("");
    setView("profile");
    setProfileLoading(true);
    try {
      const response = await fetchWithTimeout(`${AUTH_API}/session`, { credentials: "include" });
      if (response.status === 401) {
        expireSession();
        return;
      }
      if (!response.ok) {
        setProfileLoadError("Could not load your profile. Please try again.");
        return;
      }
      setUser(await response.json());
    } catch {
      setProfileLoadError("Cannot connect to the server. Please check your connection and retry.");
    } finally {
      setProfileLoading(false);
    }
  };

  const openProfileEditor = () => {
    setProfileDraft({
      name: user.name || "",
      email: user.email || "",
      mobile: user.mobile || "",
    });
    setCurrentPassword("");
    setProfileError("");
    setProfileNotice("");
    setEditProfileOpen(true);
  };

  const closeProfileEditor = () => {
    setEditProfileOpen(false);
    setCurrentPassword("");
    setProfileError("");
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileError("");
    setProfileSaving(true);

    try {
      const response = await fetchWithTimeout(`${AUTH_API}/${user.id}/profile`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...profileDraft, currentPassword }),
      });

      const text = await response.text();
      let data = {};
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = {};
        }
      }

      if (response.status === 401) {
        expireSession();
        return;
      }
      if (!response.ok) {
        setProfileError(
          data.message ||
            `The server could not save your profile (error ${response.status}).`
        );
        return;
      }
      if (!data.id) {
        setProfileError("The server did not confirm the update. Please try again.");
        return;
      }

      setUser({ ...user, ...data });
      closeProfileEditor();
      setProfileNotice("Profile updated successfully.");
    } catch {
      setProfileError(
        "Could not reach the server. It may be waking up (wait a minute and try again), or the browser blocked the request (CORS)."
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const navigateTo = (section) => {
    setMenuOpen(false);
    setActiveSection(section);
    setFilterStatus("All");
    setFilterCategory("All");
    setSearch("");
    setSidebarOpen(false);
    setView(section === "Track Complaints" ? "tracking" : "list");
  };

  const goHome = () => {
    setMenuOpen(false);
    setSidebarOpen(false);
    setView("home");
  };

  const goToMyComplaints = () => {
    setMenuOpen(false);
    setSidebarOpen(false);
    setFilterStatus("All");
    setFilterCategory("All");
    setSearch("");
    setView("myComplaints");
  };

  const handleLogout = () => {
    if (loggingOut) return;
    setLogoutError("");
    setLoggingOut(true);
    fetchWithTimeout(`${AUTH_API}/logout`, { method: "POST", credentials: "include" })
      .then((response) => {
        if (!response.ok) throw new Error(`Logout failed (error ${response.status}).`);
        setUser(null);
        setComplaints([]);
        setMessage("");
        setForm(emptyForm);
        setMenuOpen(false);
        setSidebarOpen(false);
        setTrackingComplaint(null);
        setEditProfileOpen(false);
        setCurrentPassword("");
        setView("home");
        setLoginNotice("");
        setLogoutError("");
        window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
      })
      .catch(() => {
        setLogoutError("Could not sign out. Please check your connection and try again.");
      })
      .finally(() => setLoggingOut(false));
  };

  if (authLoading) {
    const loadingMessage = routeFromHash().view === "profile"
      ? "Loading profile..."
      : "Restoring your session...";
    return (
      <div className="container loading-screen">
        <LoadingIndicator message={loadingMessage} />
      </div>
    );
  }

  if (!user) {
    return (
      <Login
        onLogin={handleLogin}
        initialMessage={loginNotice}
      />
    );
  }

  if (isAdmin(user)) {
    return (
      <Admin
        user={user}
        api={API}
        onLogout={handleLogout}
        loggingOut={loggingOut}
        logoutError={logoutError}
        onSessionExpired={expireSession}
      />
    );
  }

  const sectionStatus = {
    Pending: "Pending",
    "In Progress": "In Progress",
    Resolved: "Resolved",
  }[activeSection];
  const showComplaintFilters =
    view === "myComplaints" || (view === "list" && activeSection === "All Complaints");
  const filtered = complaints.filter((c) => {
    const q = showComplaintFilters ? search.trim().toLowerCase() : "";
    const residentOnlyView = view === "myComplaints" || view === "tracking";
    const belongsToSection = residentOnlyView
      ? String(c.userId) === String(user.id)
      : !sectionStatus || c.status === sectionStatus;
    const matchesSearch =
      !showComplaintFilters ||
      !q ||
      (c.studentName || "").toLowerCase().includes(q) ||
      String(c.roomNumber || "").toLowerCase().includes(q);
    const matchesStatus =
      !showComplaintFilters || filterStatus === "All" || c.status === filterStatus;
    const matchesCategory =
      !showComplaintFilters || filterCategory === "All" || c.category === filterCategory;
    return belongsToSection && matchesSearch && matchesStatus && matchesCategory;
  });

  const initials = user.name
    ? user.name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("") || "U"
    : "U";
  const role = user.role && !["PLAYER", "STUDENT"].includes(user.role.toUpperCase())
    ? user.role
    : "Resident";
  const accountStatus = user.accountStatus
    ? user.accountStatus.charAt(0).toUpperCase() + user.accountStatus.slice(1).toLowerCase()
    : "Active";
  const emptyStatusSection =
    view === "list" &&
    ["Pending", "In Progress"].includes(activeSection) &&
    filtered.length === 0;
  const complaintList = (
    <div className={emptyStatusSection ? "empty-complaints" : "card table-card"}>
      <h2>
        {view === "myComplaints"
          ? "My Complaints"
          : view === "tracking"
          ? "Track Complaints"
          : activeSection}
      </h2>

      {showComplaintFilters && (
        <div className="toolbar">
          <input
            placeholder="Search by student name or room"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="All">All statuses</option>
            <option>Pending</option>
            <option>In Progress</option>
            <option>Resolved</option>
          </select>
          <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
            <option value="All">All categories</option>
            {CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.icon} {category.value}
              </option>
            ))}
          </select>
        </div>
      )}

      {view === "tracking" && (
        <p className="tracking-hint">Select one of your complaints to view its status timeline.</p>
      )}

      {complaintsLoading ? (
        <LoadingIndicator message="Loading complaints..." />
      ) : complaintsError ? (
        <div>
          <p className="error" role="alert">{complaintsError}</p>
          <button type="button" onClick={refreshComplaints}>Try again</button>
        </div>
      ) : filtered.length === 0 ? (
        <p className="muted">
          {emptyStatusSection
            ? "No complaints."
            : view === "tracking" || view === "myComplaints"
            ? "You have not submitted any complaints yet."
            : complaints.length === 0
            ? "No complaints yet."
            : "No matching complaints."}
        </p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Student</th>
                <th>Room</th>
                <th>Category</th>
                <th>Description</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((complaint) => (
                <tr
                  key={complaint.id}
                  className={view === "tracking" ? "track-row" : undefined}
                  onClick={
                    view === "tracking"
                      ? () => setTrackingComplaint(complaint)
                      : undefined
                  }
                  onKeyDown={
                    view === "tracking"
                      ? (event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setTrackingComplaint(complaint);
                          }
                        }
                      : undefined
                  }
                  tabIndex={view === "tracking" ? 0 : undefined}
                  aria-label={
                    view === "tracking"
                      ? `View tracking for complaint ${complaint.id}`
                      : undefined
                  }
                  role={view === "tracking" ? "button" : undefined}
                >
                  <td>{complaint.id}</td>
                  <td>{complaint.studentName}</td>
                  <td>{complaint.roomNumber}</td>
                  <td>{complaint.category}</td>
                  <td>{complaint.description}</td>
                  <td>
                    <span className={`badge ${badgeClass(complaint.status)}`}>
                      {complaint.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <div className={`container dashboard-page ${view === "home" ? "home-dashboard" : ""}`}>
      {/* Top bar: always visible on every page */}
      <div className="topbar">
        <h1 className="brand" onClick={goHome} title="Go to dashboard">
          Hostel Complaint Tracker
        </h1>
        <nav className="header-nav" aria-label="Main navigation">
          <button
            type="button"
            className={view === "home" ? "header-nav-link active" : "header-nav-link"}
            aria-current={view === "home" ? "page" : undefined}
            onClick={goHome}
          >
            Home
          </button>
          <button
            type="button"
            className={view === "myComplaints" ? "header-nav-link active" : "header-nav-link"}
            aria-current={view === "myComplaints" ? "page" : undefined}
            onClick={goToMyComplaints}
          >
            My Complaints
          </button>
        </nav>
        <div className="profile">
          <button
            className="avatar account-trigger"
            onClick={() => setMenuOpen(!menuOpen)}
            title="Open profile menu"
            aria-expanded={menuOpen}
            aria-haspopup="true"
          >
            <span className="avatar-initial">{initials}</span>
            <span className="account-copy">
              <span className="account-name">{user.name || "Resident"}</span>
              <span className="account-role">{role}</span>
            </span>
            <svg className="account-chevron" viewBox="0 0 20 20" aria-hidden="true">
              <path d="m5 7.5 5 5 5-5" />
            </svg>
          </button>
          {menuOpen && (
            <>
              <div className="menu-backdrop" onClick={() => setMenuOpen(false)}></div>
              <div className="menu">
                <button type="button" className="menu-item" onClick={openProfile}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
                  </svg>
                  My Profile
                </button>
                <button type="button" className="menu-item" onClick={handleLogout} disabled={loggingOut}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M10 17l5-5-5-5M15 12H3" />
                    <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
                  </svg>
                  {loggingOut ? "Signing out..." : "Sign out"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {logoutError && <p className="error" role="alert">{logoutError}</p>}

      <div className="dashboard-toolbar">
        <button
          type="button"
          className="sidebar-toggle"
          onClick={() => setSidebarOpen((open) => !open)}
          aria-expanded={sidebarOpen}
          aria-controls="complaint-sidebar"
          aria-label={sidebarOpen ? "Close complaint navigation" : "Open complaint navigation"}
          title={sidebarOpen ? "Close complaint navigation" : "Open complaint navigation"}
        >
          <span className="hamburger-icon" aria-hidden="true">
            <span></span>
            <span></span>
            <span></span>
          </span>
        </button>
      </div>

      <div
        className={sidebarOpen ? "sidebar-backdrop visible" : "sidebar-backdrop"}
        onClick={() => setSidebarOpen(false)}
      ></div>
      <aside
        id="complaint-sidebar"
        className={sidebarOpen ? "dashboard-sidebar open" : "dashboard-sidebar"}
        aria-label="Complaint navigation"
        aria-hidden={!sidebarOpen}
      >
        <div className="sidebar-heading">
          <span>Complaint Sections</span>
          <button
            type="button"
            className="sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            ×
          </button>
        </div>
        <nav className="sidebar-nav">
          {SIDEBAR_ITEMS.map((item) => (
            <button
              type="button"
              key={item}
              className={activeSection === item ? "sidebar-link active" : "sidebar-link"}
              onClick={() => navigateTo(item)}
              tabIndex={sidebarOpen ? 0 : -1}
            >
              {item}
            </button>
          ))}
        </nav>
      </aside>

      {view === "profile" ? (
        <div className="page-body profile-page">
          <h2 className="profile-page-title">My Profile</h2>
          {profileLoading ? (
            <LoadingIndicator message="Loading profile..." />
          ) : profileLoadError ? (
            <div>
              <p className="error" role="alert">{profileLoadError}</p>
              <button type="button" onClick={openProfile}>Try again</button>
            </div>
          ) : (
            <>
              <div className="card profile-card">
            <div className="profile-head">
              <div className="profile-avatar" role="img" aria-label={`${user.name || "Resident"} profile avatar`}>
                {initials}
              </div>
              <div className="profile-title">
                <h2>{user.name || "Resident"}</h2>
                <span className="profile-role">{role}</span>
              </div>
              <button
                type="button"
                className="profile-edit-button"
                onClick={openProfileEditor}
              >
                Edit Profile
              </button>
            </div>

            {profileNotice && <p className="profile-notice" role="status">{profileNotice}</p>}

            <div className="profile-grid">
              <div className="profile-column">
                <div className="profile-field">
                  <span className="profile-label">Full Name</span>
                  <span className="profile-value">{user.name || "—"}</span>
                </div>
                <div className="profile-field">
                  <span className="profile-label">Phone number</span>
                  <span className="profile-value">{user.mobile || "—"}</span>
                </div>
                <div className="profile-field">
                  <span className="profile-label">Account role</span>
                  <span className="profile-value">{role}</span>
                </div>
              </div>
              <div className="profile-column">
                <div className="profile-field">
                  <span className="profile-label">Email address</span>
                  <span className="profile-value">{user.email || "—"}</span>
                </div>
                <div className="profile-field">
                  <span className="profile-label">Account status</span>
                  <span className="profile-value">{accountStatus}</span>
                </div>
              </div>
            </div>
          </div>
          {editProfileOpen && (
            <div className="profile-edit-backdrop">
              <form
                className="profile-edit-form"
                role="dialog"
                aria-modal="true"
                aria-labelledby="edit-profile-title"
                onSubmit={saveProfile}
              >
                <h2 id="edit-profile-title">Edit Profile</h2>
                <label htmlFor="profile-name">Resident name</label>
                <input
                  id="profile-name"
                  name="name"
                  value={profileDraft.name}
                  onChange={(event) => setProfileDraft({ ...profileDraft, name: event.target.value })}
                  required
                />
                <label htmlFor="profile-email">Email address</label>
                <input
                  id="profile-email"
                  name="email"
                  type="email"
                  value={profileDraft.email}
                  onChange={(event) => setProfileDraft({ ...profileDraft, email: event.target.value })}
                />
                <label htmlFor="profile-mobile">Phone number</label>
                <input
                  id="profile-mobile"
                  name="mobile"
                  inputMode="numeric"
                  maxLength={10}
                  value={profileDraft.mobile}
                  onChange={(event) => setProfileDraft({ ...profileDraft, mobile: event.target.value })}
                />
                <label htmlFor="profile-current-password">Current password</label>
                <input
                  id="profile-current-password"
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  required
                />
                {profileError && <p className="profile-edit-error" role="alert">{profileError}</p>}
                <div className="profile-edit-actions">
                  <button type="button" onClick={closeProfileEditor} disabled={profileSaving}>
                    Cancel
                  </button>
                  <button type="submit" className="primary" disabled={profileSaving}>
                    {profileSaving && <span className="loading-spinner button-spinner" aria-hidden="true"></span>}
                    {profileSaving ? "Saving changes..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          )}
            </>
          )}
        </div>
      ) : view === "myComplaints" || view === "list" || view === "tracking" ? (
        <div className="page-body complaints-page">
          {complaintList}
        </div>
      ) : (
        <div className="page-body home-page">
          {complaintsLoading && <LoadingIndicator message="Loading dashboard..." />}
          {complaintsError && (
            <div>
              <p className="error" role="alert">{complaintsError}</p>
              <button type="button" onClick={refreshComplaints}>Try again</button>
            </div>
          )}
          <h2 className="home-page-title">New Complaint</h2>
          <form className="card form-card" onSubmit={handleSubmit}>
            <div className="form-fields">
              <div className="form-field">
                <label htmlFor="complaint-student-name">Resident Name</label>
                <input
                  id="complaint-student-name"
                  name="studentName"
                  placeholder="Your full name"
                  value={form.studentName}
                  onChange={handleChange}
                />
                {errors.studentName && <p className="error">{errors.studentName}</p>}
              </div>

              <div className="form-field">
                <label htmlFor="complaint-room-number">Room Number</label>
                <input
                  id="complaint-room-number"
                  name="roomNumber"
                  placeholder="e.g. A-204"
                  value={form.roomNumber}
                  onChange={handleChange}
                />
                {errors.roomNumber && <p className="error">{errors.roomNumber}</p>}
              </div>

              <div className="form-field">
                <label htmlFor="complaint-category">Category</label>
                <select id="complaint-category" name="category" value={form.category} onChange={handleChange}>
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.icon} {c.value}
                    </option>
                  ))}
                </select>
                {errors.category && <p className="error">{errors.category}</p>}
              </div>

              <div className="form-field description-field">
                <label htmlFor="complaint-description">Description</label>
                <textarea
                  id="complaint-description"
                  name="description"
                  rows="3"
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
            </div>

            <div className="buttons">
              <button type="submit" className="primary" disabled={submittingComplaint}>
                {submittingComplaint && <span className="loading-spinner button-spinner" aria-hidden="true"></span>}
                {submittingComplaint ? "Submitting complaint..." : "Add Complaint"}
              </button>
              <button type="button" onClick={handleClear} disabled={submittingComplaint}>
                Clear
              </button>
            </div>

            {message && <p className="message">{message}</p>}
          </form>
        </div>
      )}
      {trackingComplaint && (
        <Tracking
          complaint={trackingComplaint}
          api={API}
          userId={user.id}
          onClose={() => setTrackingComplaint(null)}
          onSessionExpired={expireSession}
        />
      )}
    </div>
  );
}

export default App;