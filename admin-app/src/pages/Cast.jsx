import { useEffect, useState } from "react";
import { getAll, getPaginated, create, remove } from "../services/firestore";
import DataTable from "../components/DataTable";

const PAGE_SIZE = 20;

const personColumns = [
  { key: "uid", label: "ID" },
  { key: "firstname", label: "First Name" },
  { key: "lastname", label: "Last Name" },
  { key: "age", label: "Age" },
];

export default function Cast() {
  const [persons, setPersons] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [form, setForm] = useState({ firstname: "", lastname: "", age: "", avatar_url: "", role: "" });

  useEffect(() => { loadPersons(); }, [page]);

  async function loadPersons() {
    const res = await getPaginated("Person", page, PAGE_SIZE);
    setPersons(res.data);
    setTotalPages(Math.ceil(res.total / PAGE_SIZE));
  }

  function onChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const { firstname, lastname, age, avatar_url, role } = form;
    if (!firstname.trim() || !lastname.trim()) return;

    const personId = await create("Person", {
      firstname: firstname.trim(),
      lastname: lastname.trim(),
      age: parseInt(age) || 0,
      avatar_url: avatar_url.trim(),
    });

    if (role.trim()) {
      await create("Cast_Crew", {
        person_id: personId,
        role: role.trim(),
        avatar_url: avatar_url.trim(),
      });
    }

    setForm({ firstname: "", lastname: "", age: "", avatar_url: "", role: "" });
    await loadPersons();
  }

  async function handleDelete(row) {
    if (!confirm(`Delete "${row.firstname} ${row.lastname}"?`)) return;
    await remove("Person", row.uid);
    await loadPersons();
  }

  return (
    <div>
      <h1>Cast & Crew</h1>
      <form onSubmit={handleSubmit} style={{ marginBottom: 20, display: "flex", flexWrap: "wrap", gap: 10 }}>
        <input name="firstname" value={form.firstname} onChange={onChange} placeholder="First name" style={inputStyle} />
        <input name="lastname" value={form.lastname} onChange={onChange} placeholder="Last name" style={inputStyle} />
        <input name="age" value={form.age} onChange={onChange} placeholder="Age" type="number" style={{ ...inputStyle, width: 80 }} />
        <input name="avatar_url" value={form.avatar_url} onChange={onChange} placeholder="Avatar URL" style={inputStyle} />
        <input name="role" value={form.role} onChange={onChange} placeholder="Role (e.g. Actor)" style={inputStyle} />
        <button type="submit" style={btnStyle}>Add Person</button>
      </form>
      <DataTable
        columns={personColumns}
        data={persons}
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
  background: "#0f3460",
  color: "#eee",
  border: "1px solid #1a1a2e",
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
