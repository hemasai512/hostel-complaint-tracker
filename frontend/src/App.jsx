import { useEffect, useState } from "react";
import "./App.css";
import Login from "./Login";

const API = (import.meta.env.VITE_API_URL || "http://localhost:8080") + "/api/complaints";

const emptyForm = {
  studentName: "",
  roomNumber: "",
  category: "Water",
  description: "",
  status: "Pending",
};

function App() {
  const [complaints, setComplaints] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [user, setUser] = useState(null);

  // READ: get all complaints from the backend
  const loadComplaints = async () => {
    try {
      const res = await fetch(API);
      const data = await res.json();
      setComplaints(data);
    } catch (err) {
      setMessage("Cannot connect to the backend. Is Spring Boot running?");
    }
  };

    useEffect(() => {
    if (user) loadComplaints();
  }, [user]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // CREATE or UPDATE
  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    setMessage("");

    const url = editingId ? `${API}/${editingId}` : API;
    const method = editingId ? "PUT" : "POST";

    try {
      const res = await fetch(url, {
        method: method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (res.status === 400) {
        setErrors(await res.json());
        return;
      }
      if (!res.ok) {
        setMessage("Something went wrong. Please try again.");
        return;
      }

      setMessage(editingId ? "Complaint updated." : "Complaint added.");
      setForm(emptyForm);
      setEditingId(null);
      loadComplaints();
    } catch (err) {
      setMessage("Cannot connect to the backend. Is Spring Boot running?");
    }
  };

  // Fill the form with the complaint to edit
  const handleEdit = (c) => {
    setForm({
      studentName: c.studentName,
      roomNumber: c.roomNumber,
      category: c.category,
      description: c.description,
      status: c.status,
    });
    setEditingId(c.id);
    setErrors({});
    setMessage("");
    window.scrollTo(0, 0);
  };

  const handleCancel = () => {
    setForm(emptyForm);
    setEditingId(null);
    setErrors({});
  };

  // UPDATE: change only the status from the table
  const handleStatusChange = async (c, newStatus) => {
    await fetch(`${API}/${c.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...c, status: newStatus }),
    });
    loadComplaints();
  };

  // DELETE
  const handleDelete = async (id) => {
    if (!window.confirm("Delete this complaint?")) return;
    await fetch(`${API}/${id}`, { method: "DELETE" });
    setMessage("Complaint deleted.");
    loadComplaints();
  };

    if (!user) {
    return <Login onLogin={setUser} />;
  }

  return (
    <div className="container">
      <h1>Hostel Complaint Tracker</h1>

      <form className="card" onSubmit={handleSubmit}>
        <h2>{editingId ? "Edit Complaint" : "New Complaint"}</h2>

        <label>Student Name</label>
        <input name="studentName" value={form.studentName} onChange={handleChange} />
        {errors.studentName && <p className="error">{errors.studentName}</p>}

        <label>Room Number</label>
        <input name="roomNumber" value={form.roomNumber} onChange={handleChange} />
        {errors.roomNumber && <p className="error">{errors.roomNumber}</p>}

        <label>Category</label>
        <select name="category" value={form.category} onChange={handleChange}>
          <option>Water</option>
          <option>Electricity</option>
          <option>Wi-Fi</option>
          <option>Cleaning</option>
          <option>Other</option>
        </select>
        {errors.category && <p className="error">{errors.category}</p>}

        <label>Description</label>
        <textarea name="description" rows="3" value={form.description} onChange={handleChange} />
        {errors.description && <p className="error">{errors.description}</p>}

        {editingId && (
          <>
            <label>Status</label>
            <select name="status" value={form.status} onChange={handleChange}>
              <option>Pending</option>
              <option>In Progress</option>
              <option>Resolved</option>
            </select>
          </>
        )}

        <div className="buttons">
          <button type="submit" className="primary">
            {editingId ? "Update" : "Add Complaint"}
          </button>
          {editingId && (
            <button type="button" onClick={handleCancel}>
              Cancel
            </button>
          )}
        </div>

        {message && <p className="message">{message}</p>}
      </form>

      <div className="card">
        <h2>All Complaints</h2>
        {complaints.length === 0 ? (
          <p>No complaints yet.</p>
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
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {complaints.map((c) => (
                  <tr key={c.id}>
                    <td>{c.id}</td>
                    <td>{c.studentName}</td>
                    <td>{c.roomNumber}</td>
                    <td>{c.category}</td>
                    <td>{c.description}</td>
                    <td>
                      <select
                        value={c.status}
                        onChange={(e) => handleStatusChange(c, e.target.value)}
                      >
                        <option>Pending</option>
                        <option>In Progress</option>
                        <option>Resolved</option>
                      </select>
                    </td>
                    <td>
                      <button onClick={() => handleEdit(c)}>Edit</button>
                      <button className="danger" onClick={() => handleDelete(c.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;