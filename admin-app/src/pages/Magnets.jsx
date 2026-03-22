import { useEffect, useState } from "react";
import { getAll, getPaginated, addJunction, remove } from "../services/firestore";
import DataTable from "../components/DataTable";

const PAGE_SIZE = 20;

const columns = [
  { key: "quality", label: "Quality" },
  { key: "file_name", label: "File Name", render: (val) => val || "—" },
  { key: "magnet", label: "Magnet Link", render: (val) => val ? val.substring(0, 60) + "..." : "" },
];

export default function Magnets() {
  const [magnets, setMagnets] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [movies, setMovies] = useState([]);
  const [series, setSeries] = useState([]);
  const [episodes, setEpisodes] = useState([]);
  const [form, setForm] = useState({ type: "movie", target_id: "", quality: "hd", magnet: "", file_name: "" });
  const [showForm, setShowForm] = useState(false);

  useEffect(() => { loadLookups(); }, []);
  useEffect(() => { loadMagnets(); }, [page]);

  async function loadLookups() {
    const [mov, ser, ep] = await Promise.all([
      getAll("Movies"),
      getAll("Series"),
      getAll("Episodes"),
    ]);
    setMovies(mov);
    setSeries(ser);
    setEpisodes(ep);
  }

  async function loadMagnets() {
    const res = await getPaginated("Magnets", page, PAGE_SIZE);
    setMagnets(res.data);
    setTotalPages(Math.ceil(res.total / PAGE_SIZE));
  }

  function onChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function getTargetName(extrnal_uid) {
    const movie = movies.find((m) => m.uid === extrnal_uid);
    if (movie) return `Movie: ${movie.title}`;
    const ep = episodes.find((e) => e.uid === extrnal_uid);
    if (ep) return `Episode: ${ep.title}`;
    return extrnal_uid;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.target_id || !form.magnet.trim()) return;
    await addJunction("Magnets", {
      extrnal_uid: form.target_id,
      quality: form.quality,
      magnet: form.magnet.trim(),
      file_name: form.file_name.trim(),
    });
    setForm({ type: "movie", target_id: "", quality: "hd", magnet: "", file_name: "" });
    setShowForm(false);
    await loadMagnets();
  }

  async function handleDelete(row) {
    if (!confirm("Delete this magnet?")) return;
    await remove("Magnets", row.uid);
    await loadMagnets();
  }

  const targets = form.type === "movie" ? movies : episodes;

  const displayColumns = [
    { key: "extrnal_uid", label: "Target", render: (val) => getTargetName(val) },
    ...columns,
  ];

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Magnets</h1>
        <button onClick={() => setShowForm(!showForm)} style={btnStyle}>
          {showForm ? "Cancel" : "+ Add Magnet"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} style={{ background: "#0f3460", padding: 20, borderRadius: 8, marginBottom: 20 }}>
          <div style={gridStyle}>
            <select name="type" value={form.type} onChange={onChange} style={inputStyle}>
              <option value="movie">Movie</option>
              <option value="episode">Episode</option>
            </select>
            <select name="target_id" value={form.target_id} onChange={onChange} style={inputStyle} required>
              <option value="">Select {form.type}</option>
              {targets.map((t) => (
                <option key={t.uid} value={t.uid}>{t.title}</option>
              ))}
            </select>
            <select name="quality" value={form.quality} onChange={onChange} style={inputStyle}>
              <option value="hd">HD</option>
              <option value="sd">SD</option>
            </select>
          </div>
          <input
            name="magnet"
            value={form.magnet}
            onChange={onChange}
            placeholder="Magnet link"
            style={{ ...inputStyle, width: "100%", marginTop: 10 }}
            required
          />
          <input
            name="file_name"
            value={form.file_name}
            onChange={onChange}
            placeholder="File name in torrent (optional, for season packs)"
            style={{ ...inputStyle, width: "100%", marginTop: 10 }}
          />
          <button type="submit" style={{ ...btnStyle, marginTop: 16 }}>Add Magnet</button>
        </form>
      )}

      <DataTable
        columns={displayColumns}
        data={magnets}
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
