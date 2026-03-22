import { useEffect, useState } from "react";
import {
  getAll, getPaginated, create, update, remove, queryWhere, addJunction, removeWhere,
} from "../services/firestore";
import DataTable from "../components/DataTable";

const PAGE_SIZE = 20;

const columns = [
  { key: "title", label: "Title" },
  { key: "release_year", label: "Year" },
  { key: "seasons", label: "Seasons" },
  { key: "episodes", label: "Episodes" },
  { key: "rating", label: "Rating" },
];

const emptyForm = {
  title: "", description: "", release_year: "", seasons: "", episodes: "",
  language: "", rating: "", poster_url: "", cover_url: "",
  trailer_yt_id: "", country_id: "",
};

export default function Series() {
  const [series, setSeries] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [genres, setGenres] = useState([]);
  const [countries, setCountries] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [selectedGenres, setSelectedGenres] = useState([]);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => { loadLookups(); }, []);
  useEffect(() => { loadSeries(); }, [page]);

  async function loadLookups() {
    const [g, c] = await Promise.all([
      getAll("Genres"),
      getAll("Countries"),
    ]);
    setGenres(g);
    setCountries(c);
  }

  async function loadSeries() {
    const res = await getPaginated("Series", page, PAGE_SIZE);
    setSeries(res.data);
    setTotalPages(Math.ceil(res.total / PAGE_SIZE));
  }

  function onChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function toggleGenre(uid) {
    setSelectedGenres((prev) =>
      prev.includes(uid) ? prev.filter((g) => g !== uid) : [...prev, uid]
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const data = {
      ...form,
      release_year: parseInt(form.release_year) || 0,
      seasons: parseInt(form.seasons) || 0,
      episodes: parseInt(form.episodes) || 0,
      rating: parseFloat(form.rating) || 0,
    };

    if (editing) {
      await update("Series", editing, data);
      await removeWhere("Serie_Genres", "serie_id", "==", editing);
      for (const gid of selectedGenres) {
        await addJunction("Serie_Genres", { serie_id: editing, genre_id: gid });
      }
    } else {
      const uid = await create("Series", data);
      for (const gid of selectedGenres) {
        await addJunction("Serie_Genres", { serie_id: uid, genre_id: gid });
      }
    }

    setForm(emptyForm);
    setSelectedGenres([]);
    setEditing(null);
    setShowForm(false);
    await loadSeries();
  }

  async function handleEdit(row) {
    setForm({
      title: row.title || "",
      description: row.description || "",
      release_year: row.release_year?.toString() || "",
      seasons: row.seasons?.toString() || "",
      episodes: row.episodes?.toString() || "",
      language: row.language || "",
      rating: row.rating?.toString() || "",
      poster_url: row.poster_url || "",
      cover_url: row.cover_url || "",
      trailer_yt_id: row.trailer_yt_id || "",
      country_id: row.country_id || "",
    });
    const sg = await queryWhere("Serie_Genres", "serie_id", "==", row.uid);
    setSelectedGenres(sg.map((g) => g.genre_id));
    setEditing(row.uid);
    setShowForm(true);
  }

  async function handleDelete(row) {
    if (!confirm(`Delete "${row.title}"?`)) return;
    await remove("Series", row.uid);
    await removeWhere("Serie_Genres", "serie_id", "==", row.uid);
    await removeWhere("Serie_Cast", "serie_id", "==", row.uid);
    await loadSeries();
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Series</h1>
        <button onClick={() => { setShowForm(!showForm); setEditing(null); setForm(emptyForm); setSelectedGenres([]); }} style={btnStyle}>
          {showForm ? "Cancel" : "+ Add Serie"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} style={{ background: "#0f3460", padding: 20, borderRadius: 8, marginBottom: 20 }}>
          <div style={gridStyle}>
            <input name="title" value={form.title} onChange={onChange} placeholder="Title" style={inputStyle} required />
            <input name="release_year" value={form.release_year} onChange={onChange} placeholder="Year" type="number" style={inputStyle} />
            <input name="seasons" value={form.seasons} onChange={onChange} placeholder="Seasons" type="number" style={inputStyle} />
            <input name="episodes" value={form.episodes} onChange={onChange} placeholder="Episodes" type="number" style={inputStyle} />
            <input name="language" value={form.language} onChange={onChange} placeholder="Language" style={inputStyle} />
            <input name="rating" value={form.rating} onChange={onChange} placeholder="Rating" type="number" step="0.1" style={inputStyle} />
            <input name="poster_url" value={form.poster_url} onChange={onChange} placeholder="Poster URL" style={inputStyle} />
            <input name="cover_url" value={form.cover_url} onChange={onChange} placeholder="Cover URL" style={inputStyle} />
            <input name="trailer_yt_id" value={form.trailer_yt_id} onChange={onChange} placeholder="YouTube Trailer ID" style={inputStyle} />
            <select name="country_id" value={form.country_id} onChange={onChange} style={inputStyle}>
              <option value="">Select country</option>
              {countries.map((c) => (
                <option key={c.uid} value={c.uid}>{c.name}</option>
              ))}
            </select>
          </div>
          <textarea name="description" value={form.description} onChange={onChange} placeholder="Description" style={{ ...inputStyle, width: "100%", marginTop: 10, minHeight: 60 }} />
          <div style={{ marginTop: 10 }}>
            <label style={{ color: "#ccc", fontSize: 12 }}>Genres:</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
              {genres.map((g) => (
                <span
                  key={g.uid}
                  onClick={() => toggleGenre(g.uid)}
                  style={{
                    padding: "4px 10px",
                    borderRadius: 12,
                    fontSize: 12,
                    cursor: "pointer",
                    background: selectedGenres.includes(g.uid) ? "#e94560" : "#1a1a2e",
                    color: selectedGenres.includes(g.uid) ? "#fff" : "#888",
                  }}
                >
                  {g.name}
                </span>
              ))}
            </div>
          </div>
          <button type="submit" style={{ ...btnStyle, marginTop: 16 }}>
            {editing ? "Update Serie" : "Create Serie"}
          </button>
        </form>
      )}

      <DataTable
        columns={columns}
        data={series}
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
