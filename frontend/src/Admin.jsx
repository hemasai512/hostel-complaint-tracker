import { useCallback, useEffect, useState } from "react";
import Tracking from "./Tracking";
import LoadingIndicator from "./Loading";
import { fetchWithTimeout } from "./fetchWithTimeout";
import "./Tracking.css";
import "./Admin.css";

// Suggested staff for each category (the admin can type a different name)
const STAFF_BY_CATEGORY = {
  Water: "Plumbing Staff",
  Electricity: "Electrical Maintenance Staff",
  "Wi-Fi": "Network Technician",
  Cleaning: "Housekeeping Staff",
  Other: "General Maintenance Staff",
};

const badgeClass = (status) =>
  status === "Resolved"
    ? "badge-resolved"
    : status === "In Progress"
    ? "badge-progress"
    : "badge-pending";

function ManageModal({ complaint, api, adminId, onClose, onChanged, onViewTimeline, onSessionExpired }) {
  const [c, setC] = useState(complaint);
  const [rows, setRows] = useState([]);
  const [rowsLoading, setRowsLoading] = useState(true);
  const [rowsError, setRowsError] = useState("");
  const [staff, setStaff] = useState(
    complaint.assignedStaff || STAFF_BY_CATEGORY[complaint.category] || ""
  );
  const [note, setNote] = useState("");
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadRows = useCallback(async () => {
    try {
      const res = await fetchWithTimeout(`${api}/${c.id}/tracking?userId=${adminId}`, {
        credentials: "include",
      });
      if (res.status === 401) {
        onSessionExpired();
        return;
      }
      if (!res.ok) {
        setRowsError("Could not load complaint tracking information.");
        return;
      }
      setRows(await res.json());
    } catch {
      setRowsError("Cannot connect to the server. Please check your connection and retry.");
    } finally {
      setRowsLoading(false);
    }
  }, [api, c.id, adminId, onSessionExpired]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadRows(), 0);
    return () => window.clearTimeout(timer);
  }, [loadRows]);

  const retryRows = () => {
    setRowsError("");
    setRowsLoading(true);
    void loadRows();
  };

  const act = async (path, body, doneText) => {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetchWithTimeout(`${api}/${c.id}/${path}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminId, ...body }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onSessionExpired();
        return;
      }
      if (!res.ok) {
        setError(data.message || data.error || "Something went wrong.");
        return;
      }
      setC(data);
      setSuccess(doneText);
      setRowsLoading(true);
      setRowsError("");
      await loadRows();
      onChanged();
    } catch {
      setError("Cannot connect to the server. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const resolved = c.status === "Resolved";
  const assigned = !!c.assignedStaff;
  const onTheWayDone = rows.some((r) => r.stage === "ON_THE_WAY");

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Manage Complaint #{c.id}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="detail-grid">
          <div><span className="muted">Student</span><br />{c.studentName}</div>
          <div><span className="muted">Room</span><br />{c.roomNumber}</div>
          <div><span className="muted">Category</span><br />{c.category}</div>
          <div>
            <span className="muted">Status</span><br />
            <span className={`badge ${badgeClass(c.status)}`}>{c.status}</span>
          </div>
          <div><span className="muted">Assigned staff</span><br />{c.assignedStaff || "Not assigned yet"}</div>
        </div>
        <p className="detail-desc">{c.description}</p>
        {c.imageData && (
          <img className="detail-img" src={complaint.imageData} alt="Complaint" />
        )}

        {resolved && c.resolutionRemarks && (
          <p className="tl-remarks">Remarks: {c.resolutionRemarks}</p>
        )}

        {rowsLoading && <LoadingIndicator message="Loading complaint history..." />}
        {rowsError && (
          <div>
            <p className="error" role="alert">{rowsError}</p>
            <button type="button" onClick={retryRows}>Try again</button>
          </div>
        )}

        {!resolved && (
          <div className="action-box">
            <h3>1. {assigned ? "Reassign staff" : "Assign staff"}</h3>
            <input
              value={staff}
              onChange={(e) => setStaff(e.target.value)}
              placeholder="Staff name or team"
            />
            <button
              className="primary"
              disabled={busy}
              onClick={() => act("assign", { staffName: staff }, "Staff assigned.")}
            >
              {busy && <span className="loading-spinner button-spinner" aria-hidden="true"></span>}
              {busy ? "Updating..." : assigned ? "Reassign" : "Assign"}
            </button>
          </div>
        )}

        {!resolved && assigned && !onTheWayDone && (
          <div className="action-box">
            <h3>2. Staff is on the way</h3>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note, e.g. Staff is on the way to your room"
            />
            <button
              className="primary"
              disabled={busy}
              onClick={() => act("on-the-way", { message: note }, "Marked as on the way.")}
            >
              {busy && <span className="loading-spinner button-spinner" aria-hidden="true"></span>}
              {busy ? "Updating..." : "Mark On the Way"}
            </button>
          </div>
        )}

        {!resolved && assigned && (
          <div className="action-box">
            <h3>3. Resolve complaint</h3>
            <textarea
              rows="3"
              maxLength={500}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Resolution remarks (what was done)"
            />
            <button
              className="primary"
              disabled={busy}
              onClick={() => act("resolve", { remarks }, "Complaint resolved.")}
            >
              {busy && <span className="loading-spinner button-spinner" aria-hidden="true"></span>}
              {busy ? "Updating..." : "Mark Resolved"}
            </button>
          </div>
        )}

        {error && <p className="error">{error}</p>}
        {success && <p className="message">{success}</p>}

        <div className="buttons">
          <button onClick={() => onViewTimeline(c)}>View Timeline</button>
          <button onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

function Admin({ user, api, onLogout, loggingOut, logoutError, onSessionExpired }) {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("All");
  const [managing, setManaging] = useState(null);
  const [trackingFor, setTrackingFor] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetchWithTimeout(`${api}/admin?adminId=${user.id}`, { credentials: "include" });
      if (res.status === 401) {
        onSessionExpired();
        return;
      }
      if (!res.ok) {
        setError("Could not load complaints. Is this an admin account?");
        return;
      }
      setComplaints(await res.json());
    } catch {
      setError("Cannot connect to the backend. Is Spring Boot running?");
    } finally {
      setLoading(false);
    }
  }, [api, user.id, onSessionExpired]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const refresh = () => {
    setLoading(true);
    setError("");
    void load();
  };

  const total = complaints.length;
  const pendingCount = complaints.filter((c) => c.status === "Pending").length;
  const progressCount = complaints.filter((c) => c.status === "In Progress").length;
  const resolvedCount = complaints.filter((c) => c.status === "Resolved").length;

  const filtered = complaints.filter((c) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (c.studentName || "").toLowerCase().includes(q) ||
      String(c.roomNumber || "").toLowerCase().includes(q) ||
      String(c.id).includes(q);
    const matchesStatus = filterStatus === "All" || c.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="container dashboard-page admin-page">
      <div className="topbar">
        <h1>Hostel Complaint Tracker — Admin</h1>
        <div className="profile">
          <button className="avatar" onClick={() => setMenuOpen(!menuOpen)} title="Profile">
            {user.name ? user.name.charAt(0).toUpperCase() : "A"}
          </button>
          {menuOpen && (
            <>
              <div className="menu-backdrop" onClick={() => setMenuOpen(false)}></div>
              <div className="menu">
                <div className="menu-name">{user.name} (Admin)</div>
                <button onClick={onLogout} disabled={loggingOut}>
                  {loggingOut ? "Signing out..." : "Logout"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="stats">
        <div className="stat">
          <div className="num">{total}</div>
          <div className="label">Total</div>
        </div>
        <div className="stat pending">
          <div className="num">{pendingCount}</div>
          <div className="label">Pending</div>
        </div>
        <div className="stat progress">
          <div className="num">{progressCount}</div>
          <div className="label">In Progress</div>
        </div>
        <div className="stat resolved">
          <div className="num">{resolvedCount}</div>
          <div className="label">Resolved</div>
        </div>
      </div>

      <div className="card table-card admin-table">
        <h2>All Complaints</h2>

        <div className="toolbar">
          <input
            placeholder="Search by ID, student name or room"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="All">All statuses</option>
            <option>Pending</option>
            <option>In Progress</option>
            <option>Resolved</option>
          </select>
        </div>

        {logoutError && <p className="error" role="alert">{logoutError}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {loading && <LoadingIndicator message="Loading complaints..." />}
        {error && (
          <button type="button" onClick={refresh}>Try again</button>
        )}
        {!loading && !error && complaints.length === 0 && <p>No complaints yet.</p>}
        {!loading && complaints.length > 0 && filtered.length === 0 && (
          <p className="muted">No matching complaints.</p>
        )}

        {!loading && filtered.length > 0 && (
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
                  <th>Staff</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id}>
                    <td>{c.id}</td>
                    <td>{c.studentName}</td>
                    <td>{c.roomNumber}</td>
                    <td>{c.category}</td>
                    <td>{c.description}</td>
                    <td>
                      <span className={`badge ${badgeClass(c.status)}`}>{c.status}</span>
                    </td>
                    <td>{c.assignedStaff || "—"}</td>
                    <td>
                      <button className="primary" onClick={() => setManaging(c)}>
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {managing && (
        <ManageModal
          key={managing.id}
          complaint={managing}
          api={api}
          adminId={user.id}
          onClose={() => setManaging(null)}
          onChanged={refresh}
          onViewTimeline={(c) => setTrackingFor(c)}
          onSessionExpired={onSessionExpired}
        />
      )}

      {trackingFor && (
        <Tracking
          complaint={trackingFor}
          api={api}
          userId={user.id}
          onClose={() => setTrackingFor(null)}
          onSessionExpired={onSessionExpired}
        />
      )}
    </div>
  );
}

export default Admin;