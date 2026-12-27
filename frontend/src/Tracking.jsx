import { useEffect, useState } from "react";
import LoadingIndicator from "./Loading";
import { fetchWithTimeout } from "./fetchWithTimeout";
import "./Tracking.css";

const STAGES = [
  { key: "SUBMITTED", title: "Complaint Submitted", waiting: "Waiting for submission." },
  { key: "ASSIGNED", title: "Assigned to Relevant Staff", waiting: "Waiting for assignment." },
  { key: "ON_THE_WAY", title: "Staff Is on the Way", waiting: "Waiting for staff to start." },
  { key: "RESOLVED", title: "Complaint Resolved", waiting: "Waiting for resolution." },
];

const formatDateTime = (iso) => {
  const d = new Date(iso);
  const date = d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
  return `${date} | ${time}`;
};

function Tracking({ complaint, api, userId, onClose, onSessionExpired = () => {} }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetchWithTimeout(`${api}/${complaint.id}/tracking?userId=${userId}`, {
          credentials: "include",
        });
        if (res.status === 401) {
          onSessionExpired();
          return;
        }
        if (!res.ok) {
          setError("Could not load tracking details.");
          return;
        }
        setRows(await res.json());
      } catch {
        setError("Cannot connect to the server. Please try again.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [api, complaint.id, userId, attempt, onSessionExpired]);

  const byStage = {};
  rows.forEach((r) => {
    if (!byStage[r.stage]) byStage[r.stage] = r;
  });
  const currentIndex = STAGES.findIndex((s) => !byStage[s.key]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Complaint #{complaint.id}</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="detail-grid">
          <div><span className="muted">Title</span><br />{complaint.title || complaint.category}</div>
          <div><span className="muted">Category</span><br />{complaint.category}</div>
          <div><span className="muted">Room</span><br />{complaint.roomNumber}</div>
          <div><span className="muted">Assigned staff</span><br />{complaint.assignedStaff || "Not assigned yet"}</div>
        </div>
        <p className="detail-desc">{complaint.description}</p>
        {complaint.imageData && (
          <img className="detail-img" src={complaint.imageData} alt="Complaint" />
        )}

        <h3 className="track-title">Complaint Tracking</h3>

        {loading && <LoadingIndicator message="Loading tracking information..." />}
        {error && (
          <div>
            <p className="error" role="alert">{error}</p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setError("");
                setAttempt((value) => value + 1);
              }}
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && (
          <ol className="timeline">
            {STAGES.map((stage, i) => {
              const row = byStage[stage.key];
              const state = row ? "done" : i === currentIndex ? "current" : "future";
              return (
                <li key={stage.key} className={`tl-item ${state}`}>
                  <span className="tl-dot">{row ? "✓" : ""}</span>
                  <div className="tl-body">
                    <div className="tl-title">{stage.title}</div>
                    {row ? (
                      <>
                        <div className="tl-time">{formatDateTime(row.createdAt)}</div>
                        <div className="tl-msg">{row.message}</div>
                        {stage.key === "RESOLVED" && complaint.resolutionRemarks && (
                          <div className="tl-remarks">Remarks: {complaint.resolutionRemarks}</div>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="tl-time">{state === "current" ? "Pending" : ""}</div>
                        <div className="tl-msg">{stage.waiting}</div>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}

export default Tracking;