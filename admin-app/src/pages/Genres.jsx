import { useEffect, useState } from "react";
import { getAll, create, remove } from "../services/firestore";
import DataTable from "../components/DataTable";

const columns = [
  { key: "uid", label: "ID" },
  { key: "name", label: "Name" },
];

export default function Genres() {
  const [genres, setGenres] = useState([]);
  const [name, setName] = useState("");

  useEffect(() => { load(); }, []);

  async function load() {
    setGenres(await getAll("Genres"));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    await create("Genres", { name: name.trim() });
    setName("");
    await load();
  }

  async function handleDelete(row) {
    if (!confirm(`Delete genre "${row.name}"?`)) return;
    await remove("Genres", row.uid);
    await load();
  }

  return (
    <div>
      <h1>Genres</h1>
      <form onSubmit={handleSubmit} style={{ marginBottom: 20, display: "flex", gap: 10 }}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Genre name"
          style={inputStyle}
        />
        <button type="submit" style={btnStyle}>Add Genre</button>
      </form>
      <DataTable columns={columns} data={genres} onDelete={handleDelete} />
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
