import { useEffect, useState } from "react";
import { getCount, getAll, create } from "../services/firestore";
import { GENRES, COUNTRIES } from "@shared/constants.js";

const entities = ["Movies", "Series", "Episodes", "Person", "Genres", "Countries", "Users", "Magnets"];

export default function Dashboard() {
  const [counts, setCounts] = useState({});
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    loadCounts();
  }, []);

  async function loadCounts() {
    const result = {};
    await Promise.all(
      entities.map(async (e) => {
        result[e] = await getCount(e);
      })
    );
    setCounts(result);
  }

  async function seedDatabase() {
    setSeeding(true);
    try {
      // Seed genres
      const existingGenres = await getAll("Genres");
      if (existingGenres.length === 0) {
        for (const name of GENRES) {
          await create("Genres", { name });
        }
        alert(`Seeded ${GENRES.length} genres.`);
      } else {
        alert("Genres already exist, skipping.");
      }

      // Seed countries
      const existingCountries = await getAll("Countries");
      if (existingCountries.length === 0) {
        for (const name of COUNTRIES) {
          await create("Countries", { name });
        }
        alert(`Seeded ${COUNTRIES.length} countries.`);
      } else {
        alert("Countries already exist, skipping.");
      }

      await loadCounts();
    } catch (err) {
      alert("Seed error: " + err.message);
    }
    setSeeding(false);
  }

  return (
    <div>
      <h1>Dashboard</h1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginTop: 20 }}>
        {entities.map((e) => (
          <div
            key={e}
            style={{
              background: "#0f3460",
              padding: 20,
              borderRadius: 8,
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 28, fontWeight: "bold", color: "#e94560" }}>
              {counts[e] ?? "..."}
            </div>
            <div style={{ marginTop: 8, color: "#ccc" }}>{e}</div>
          </div>
        ))}
      </div>
      <button
        onClick={seedDatabase}
        disabled={seeding}
        style={{
          marginTop: 30,
          padding: "12px 24px",
          background: "#e94560",
          color: "#fff",
          border: "none",
          borderRadius: 6,
          cursor: "pointer",
          fontSize: 16,
        }}
      >
        {seeding ? "Seeding..." : "Seed Genres & Countries"}
      </button>
    </div>
  );
}
