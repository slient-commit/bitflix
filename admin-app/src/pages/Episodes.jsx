import { useEffect, useState } from "react";
import { getAll, getPaginated, create, update, remove, queryWhere } from "../services/firestore";
import DataTable from "../components/DataTable";

const PAGE_SIZE = 20;

const columns = [
  { key: "title", label: "Title" },
  { key: "season_number", label: "Season" },
  { key: "episode_number", label: "Episode" },
  { key: "duration", label: "Duration" },
  { key: "air_date", label: "Air Date" },
];

const emptyForm = {
  serie_id: "", season_number: "", episode_number: "",
  title: "", air_date: "", duration: "", synopsis: "", cover_url: "",
};

export default function Episodes() {
  const [episodes, setEpisodes] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [series, setSeries] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [filterSerie, setFilterSerie] = useState("");

  useEffect(() => { loadSeries(); }, []);
  useEffect(() => { loadEpisodes(); }, [page, filterSerie]);

  async function loadSeries() {
    setSeries(await getAll("Series"));
  }

  async function loadEpisodes() {
    if (filterSerie) {
      // When filtering by serie, load all episodes for that serie (small set)
      const eps = await queryWhere("Episodes", "serie_id", "==", filterSerie);
      setEpisodes(eps);
      setTotalPages(1);
    } else {
      const res = await getPaginated("Episodes", page, PAGE_SIZE);
      setEpisodes(res.data);
      setTotalPages(Math.ceil(res.total / PAGE_SIZE));
    }
  }

  function onChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleFilterChange(serieId) {
    setFilterSerie(serieId);
    setPage(1);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const data = {
      ...form,
      season_number: parseInt(form.season_number) || 0,
      episode_number: parseInt(form.episode_number) || 0,
    };

    if (editing) {
      await update("Episodes", editing, data);
    } else {
      await create("Episodes", data);
    }

    setForm(emptyForm);
    setEditing(null);
    setShowForm(false);
    await loadEpisodes();
  }

  async function handleEdit(row) {
    setForm({
      serie_id: row.serie_id || "",
      season_number: row.season_number?.toString() || "",
      episode_number: row.episode_number?.toString() || "",
      title: row.title || "",
      air_date: row.air_date || "",
      duration: row.duration || "",
      synopsis: row.synopsis || "",
      cover_url: row.cover_url || "",
    });
    setEditing(row.uid);
    setShowForm(true);
  }

  async function handleDelete(row) {
    if (!confirm(`Delete episode "${row.title}"?`)) return;
    await remove("Episodes", row.uid);
    await loadEpisodes();
  }

  function getSerieTitle(serieId) {
    const s = series.find((sr) => sr.uid === serieId);
    return s ? s.title : serieId;
  }

  const displayColumns = [
    {
      key: "serie_id",
      label: "Serie",
      render: (val) => getSerieTitle(val),
    },
    ...columns,
  ];

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Episodes</h1>
        <button onClick={() => { setShowForm(!showForm); setEditing(null); setForm(emptyForm); }} style={btnStyle}>
          {showForm ? "Cancel" : "+ Add Episode"}
        </button>
      </div>

      <div style={{ marginBottom: 16 }}>
        <select value={filterSerie} onChange={(e) => handleFilterChange(e.target.value)} style={inputStyle}>
          <option value="">All series</option>
          {series.map((s) => (
            <option key={s.uid} value={s.uid}>{s.title}</option>
          ))}
        </select>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} style={{ background: "#0f3460", padding: 20, borderRadius: 8, marginBottom: 20 }}>
          <div style={gridStyle}>
            <select name="serie_id" value={form.serie_id} onChange={onChange} style={inputStyle} required>
              <option value="">Select serie</option>
              {series.map((s) => (
                <option key={s.uid} value={s.uid}>{s.title}</option>
              ))}
            </select>
            <input name="season_number" value={form.season_number} onChange={onChange} placeholder="Season #" type="number" style={inputStyle} required />
            <input name="episode_number" value={form.episode_number} onChange={onChange} placeholder="Episode #" type="number" style={inputStyle} required />
            <input name="title" value={form.title} onChange={onChange} placeholder="Title" style={inputStyle} required />
            <input name="air_date" value={form.air_date} onChange={onChange} placeholder="Air date (YYYY-MM-DD)" style={inputStyle} />
            <input name="duration" value={form.duration} onChange={onChange} placeholder="Duration" style={inputStyle} />
            <input name="cover_url" value={form.cover_url} onChange={onChange} placeholder="Cover URL" style={inputStyle} />
          </div>
          <textarea name="synopsis" value={form.synopsis} onChange={onChange} placeholder="Synopsis" style={{ ...inputStyle, width: "100%", marginTop: 10, minHeight: 60 }} />
          <button type="submit" style={{ ...btnStyle, marginTop: 16 }}>
            {editing ? "Update Episode" : "Create Episode"}
          </button>
        </form>
      )}

      <DataTable
        columns={displayColumns}
        data={episodes}
        onEdit={handleEdit}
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
