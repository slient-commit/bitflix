import { useEffect, useState } from "react";
import { getPaginated, create, remove } from "../services/firestore";
import DataTable from "../components/DataTable";
import bcrypt from "bcryptjs";

const PAGE_SIZE = 20;

const columns = [
  { key: "uid", label: "ID" },
  { key: "username", label: "Username" },
  { key: "email", label: "Email" },
];

export default function Users() {
  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [showForm, setShowForm] = useState(false);

  useEffect(() => { loadUsers(); }, [page]);

  async function loadUsers() {
    const res = await getPaginated("Users", page, PAGE_SIZE);
    setUsers(res.data);
    setTotalPages(Math.ceil(res.total / PAGE_SIZE));
  }

  function onChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.username.trim() || !form.email.trim() || !form.password) return;
    const hashedPassword = await bcrypt.hash(form.password, 10);
    await create("Users", {
      username: form.username.trim(),
      email: form.email.trim(),
      password: hashedPassword,
    });
    setForm({ username: "", email: "", password: "" });
    setShowForm(false);
    await loadUsers();
  }

  async function handleDelete(row) {
    if (!confirm(`Delete user "${row.username}"?`)) return;
    await remove("Users", row.uid);
    await loadUsers();
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Users</h1>
        <button onClick={() => setShowForm(!showForm)} style={btnStyle}>
          {showForm ? "Cancel" : "+ Add User"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} style={{ background: "#0f3460", padding: 20, borderRadius: 8, marginBottom: 20 }}>
          <div style={gridStyle}>
            <input name="username" value={form.username} onChange={onChange} placeholder="Username" style={inputStyle} required />
            <input name="email" value={form.email} onChange={onChange} placeholder="Email" type="email" style={inputStyle} required />
            <input name="password" value={form.password} onChange={onChange} placeholder="Password" type="password" style={inputStyle} required />
          </div>
          <button type="submit" style={{ ...btnStyle, marginTop: 16 }}>Create User</button>
        </form>
      )}

      <DataTable
        columns={columns}
        data={users}
        onDelete={handleDelete}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  );
}

const inputStyle = {
  padding: "8px 12px",
  background: "#1a1a2e",
  color: "#eee",
  border: "1px solid #16213e",
  borderRadius: 4,
  fontSize: 14,
};

const btnStyle = {
  padding: "8px 20px",
  background: "#e94560",
  color: "#fff",
  border: "none",
  borderRadius: 4,
  cursor: "pointer",
  fontSize: 14,
};

const gridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(3, 1fr)",
  gap: 10,
};
