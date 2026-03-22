import express from "express";
import fs from "fs";
import path from "path";
import WebTorrent from "webtorrent";
import { v4 } from "uuid";
import db from "./db.js";
import cors from "cors";
import { rimraf } from "rimraf";
import srtToVtt from "srt-to-vtt";
import {
  optionalAuth, requireAuth,
  register, login, logout, me,
  saveProgress, getContinueWatching, getUserGenreIds,
  createListHandler, deleteListHandler, renameListHandler,
  getUserListsHandler, getListItemsHandler, addListItemHandler, removeListItemHandler,
} from "./auth.js";

// Initialize Express app
const app = express();
const PORT = 3000;
const MAX_PAGE_SIZE = 50;

// Directory to store downloaded files temporarily
const TEMP_DIR = process.env.BITFLIX_TEMP_DIR || path.join(process.cwd(), "temp");

// Clean up orphaned temp files from previous runs
if (fs.existsSync(TEMP_DIR)) {
  await rimraf(TEMP_DIR);
  console.log("Cleaned up old temp directory.");
}
fs.mkdirSync(TEMP_DIR, { recursive: true });

app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Range", "Authorization"],
  })
);

app.use(express.json());
app.use(optionalAuth);

// Serve static files
app.use(express.static(path.join(process.cwd(), "public")));

// Serve Angular build (Electron mode)
if (process.env.BITFLIX_STATIC_DIR) {
  app.use(express.static(process.env.BITFLIX_STATIC_DIR));
}

// --- Prepared statements ---
const stmts = {
  // Home
  latestMovies: db.prepare(`SELECT * FROM Movies ORDER BY id DESC LIMIT ?`),
  latestSeries: db.prepare(`SELECT * FROM Series ORDER BY id DESC LIMIT ?`),

  // Genre lookup
  genresByIds: (ids) => {
    if (!ids.length) return [];
    const placeholders = ids.map(() => "?").join(",");
    return db.prepare(`SELECT uid, name FROM Genres WHERE uid IN (${placeholders})`).all(...ids);
  },
  genreIdsForMovie: db.prepare(`SELECT genre_id FROM Movie_Genres WHERE movie_id = ?`),
  genreIdsForSerie: db.prepare(`SELECT genre_id FROM Serie_Genres WHERE serie_id = ?`),

  // All genres
  allGenres: db.prepare(`SELECT uid AS id, name FROM Genres`),

  // Single lookups
  movieById: db.prepare(`SELECT * FROM Movies WHERE uid = ?`),
  serieById: db.prepare(`SELECT * FROM Series WHERE uid = ?`),
  episodeById: db.prepare(`SELECT * FROM Episodes WHERE uid = ?`),

  // Cast for movie/serie (JOIN through Cast_Crew → Person)
  castForMovie: db.prepare(`
    SELECT p.firstname, p.lastname, cc.role, mc.character_name, p.age, p.avatar_url
    FROM Movie_Cast mc
    JOIN Cast_Crew cc ON mc.cast_id = cc.uid
    JOIN Person p ON cc.person_id = p.uid
    WHERE mc.movie_id = ?
  `),
  castForSerie: db.prepare(`
    SELECT p.firstname, p.lastname, cc.role, sc.character_name, p.age, p.avatar_url
    FROM Serie_Cast sc
    JOIN Cast_Crew cc ON sc.cast_id = cc.uid
    JOIN Person p ON cc.person_id = p.uid
    WHERE sc.serie_id = ?
  `),

  // Episodes for serie
  episodesForSerie: db.prepare(`SELECT * FROM Episodes WHERE serie_id = ? AND season_number >= 1 AND episode_number >= 1 ORDER BY season_number ASC, episode_number ASC`),

  // Magnets
  magnetHd: db.prepare(`SELECT magnet, file_name FROM Magnets WHERE extrnal_uid = ? AND quality = 'hd' LIMIT 1`),
  magnetSd: db.prepare(`SELECT magnet, file_name FROM Magnets WHERE extrnal_uid = ? AND quality = 'sd' LIMIT 1`),

  // Movie filtering
  movieIdsByGenre: db.prepare(`SELECT movie_id FROM Movie_Genres WHERE genre_id = ?`),
  serieIdsByGenre: db.prepare(`SELECT serie_id FROM Serie_Genres WHERE genre_id = ?`),

  // Cast search: find movie_ids by cast name
  movieIdsByCast: db.prepare(`
    SELECT DISTINCT mc.movie_id
    FROM Movie_Cast mc
    JOIN Cast_Crew cc ON mc.cast_id = cc.uid
    JOIN Person p ON cc.person_id = p.uid
    WHERE LOWER(p.firstname || ' ' || p.lastname) LIKE ?
  `),
  serieIdsByCast: db.prepare(`
    SELECT DISTINCT sc.serie_id
    FROM Serie_Cast sc
    JOIN Cast_Crew cc ON sc.cast_id = cc.uid
    JOIN Person p ON cc.person_id = p.uid
    WHERE LOWER(p.firstname || ' ' || p.lastname) LIKE ?
  `),
};

// --- Helper: fetch genre names for a movie/serie ---
function getGenresForMovie(movieUid) {
  const genreIds = stmts.genreIdsForMovie.all(movieUid).map((r) => r.genre_id);
  return stmts.genresByIds(genreIds).map((g) => ({ name: g.name }));
}

function getGenresForSerie(serieUid) {
  const genreIds = stmts.genreIdsForSerie.all(serieUid).map((r) => r.genre_id);
  return stmts.genresByIds(genreIds).map((g) => ({ name: g.name }));
}

// --- Helper: clamp pageSize ---
function clampPageSize(raw) {
  const n = parseInt(raw, 10) || 6;
  return Math.min(Math.max(n, 1), MAX_PAGE_SIZE);
}

// --- Helper: get magnets ---
function getMagnets(externalUid) {
  const hd = stmts.magnetHd.get(externalUid);
  const sd = stmts.magnetSd.get(externalUid);
  return {
    hd: hd ? hd.magnet : null,
    sd: sd ? sd.magnet : null,
    hd_file: hd && hd.file_name ? hd.file_name : null,
    sd_file: sd && sd.file_name ? sd.file_name : null,
  };
}

// --- /home ---
app.get("/home", (req, res) => {
  try {
    const movies = stmts.latestMovies.all(10).map((m) => ({
      ...m,
      genre: getGenresForMovie(m.uid),
    }));

    const series = stmts.latestSeries.all(10).map((s) => ({
      ...s,
      genre: getGenresForSerie(s.uid),
    }));

    res.json({ movies, series });
  } catch (error) {
    console.error("Error fetching home:", error);
    res.status(500).json({ error: "An error occurred." });
  }
});

// --- /movies ---
app.get("/movies", (req, res) => {
  try {
    const pageSize = clampPageSize(req.query.pageSize);
    const pageNumber = Math.max(parseInt(req.query.pageNumber, 10) || 1, 1);
    const title = req.query.title;
    const genre_id = req.query.genre;
    const cast = req.query.cast;
    const year = req.query.year ? parseInt(req.query.year, 10) : null;

    // Build dynamic query
    const conditions = [];
    const params = [];

    if (genre_id) {
      conditions.push(`uid IN (SELECT movie_id FROM Movie_Genres WHERE genre_id = ?)`);
      params.push(genre_id);
    }

    if (cast) {
      const castWords = cast.split("+").map((w) => `%${w.toLowerCase()}%`);
      // Each word must appear in at least one cast member's name for the movie
      for (const word of castWords) {
        conditions.push(`uid IN (
          SELECT DISTINCT mc.movie_id
          FROM Movie_Cast mc
          JOIN Cast_Crew cc ON mc.cast_id = cc.uid
          JOIN Person p ON cc.person_id = p.uid
          WHERE LOWER(p.firstname || ' ' || p.lastname) LIKE ?
        )`);
        params.push(word);
      }
    }

    if (title) {
      const searchWords = title.split("+");
      for (const word of searchWords) {
        conditions.push(`title LIKE ? COLLATE NOCASE`);
        params.push(`%${word}%`);
      }
    }

    if (year) {
      conditions.push(`release_year = ?`);
      params.push(year);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    // Count total
    const total = db.prepare(`SELECT COUNT(*) AS cnt FROM Movies ${whereClause}`).get(...params).cnt;

    // Fetch paginated
    const offset = (pageNumber - 1) * pageSize;
    const movies = db
      .prepare(`SELECT * FROM Movies ${whereClause} ORDER BY id DESC LIMIT ? OFFSET ?`)
      .all(...params, pageSize, offset)
      .map((m) => ({ ...m, genre: getGenresForMovie(m.uid) }));

    res.json({ pageSize, pageNumber, total, movies });
  } catch (error) {
    console.error("Error fetching movies:", error);
    res.status(500).json({ error: "An error occurred while fetching movies." });
  }
});

// --- /series ---
app.get("/series", (req, res) => {
  try {
    const pageSize = clampPageSize(req.query.pageSize);
    const pageNumber = Math.max(parseInt(req.query.pageNumber, 10) || 1, 1);
    const title = req.query.title;
    const genre_id = req.query.genre;
    const cast = req.query.cast;
    const year = req.query.year ? parseInt(req.query.year, 10) : null;

    const conditions = [];
    const params = [];

    if (genre_id) {
      conditions.push(`uid IN (SELECT serie_id FROM Serie_Genres WHERE genre_id = ?)`);
      params.push(genre_id);
    }

    if (cast) {
      const castWords = cast.split("+").map((w) => `%${w.toLowerCase()}%`);
      for (const word of castWords) {
        conditions.push(`uid IN (
          SELECT DISTINCT sc.serie_id
          FROM Serie_Cast sc
          JOIN Cast_Crew cc ON sc.cast_id = cc.uid
          JOIN Person p ON cc.person_id = p.uid
          WHERE LOWER(p.firstname || ' ' || p.lastname) LIKE ?
        )`);
        params.push(word);
      }
    }

    if (title) {
      const searchWords = title.split("+");
      for (const word of searchWords) {
        conditions.push(`title LIKE ? COLLATE NOCASE`);
        params.push(`%${word}%`);
      }
    }

    if (year) {
      conditions.push(`release_year = ?`);
      params.push(year);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const total = db.prepare(`SELECT COUNT(*) AS cnt FROM Series ${whereClause}`).get(...params).cnt;

    const offset = (pageNumber - 1) * pageSize;
    const series = db
      .prepare(`SELECT * FROM Series ${whereClause} ORDER BY id DESC LIMIT ? OFFSET ?`)
      .all(...params, pageSize, offset)
      .map((s) => ({ ...s, genre: getGenresForSerie(s.uid) }));

    res.json({ pageSize, pageNumber, total, series });
  } catch (error) {
    console.error("Error fetching series:", error);
    res.status(500).json({ error: "An error occurred while fetching series." });
  }
});

// --- /genres ---
app.get("/genres", (req, res) => {
  try {
    res.json(stmts.allGenres.all());
  } catch (error) {
    console.error("Error fetching genres:", error);
    res.status(500).json({ error: "An error occurred." });
  }
});

// --- /serie/details ---
app.get("/serie/details", (req, res) => {
  try {
    const id = req.query.id;
    if (!id) return res.status(400).json({ error: "id is required." });

    const serie = stmts.serieById.get(id);
    if (!serie) return res.status(404).json({ error: "Serie not found." });

    const genre = getGenresForSerie(id);
    const cast = stmts.castForSerie.all(id);
    const episodes = stmts.episodesForSerie.all(id);
    const seasonNumbers = new Set(episodes.map((e) => e.season_number));

    res.json({
      ...serie,
      genre,
      cast,
      seasons_number: seasonNumbers.size,
      episodes,
    });
  } catch (error) {
    console.error("Error fetching serie details:", error);
    res.status(500).json({ error: "An error occurred." });
  }
});

// --- /movie/details ---
app.get("/movie/details", (req, res) => {
  try {
    const id = req.query.id;
    if (!id) return res.status(400).json({ error: "id is required." });

    const movie = stmts.movieById.get(id);
    if (!movie) return res.status(404).json({ error: "Movie not found." });

    const genre = getGenresForMovie(id);
    const cast = stmts.castForMovie.all(id);
    const magnets = getMagnets(id);

    res.json({ ...movie, genre, cast, magnets });
  } catch (error) {
    console.error("Error fetching movie details:", error);
    res.status(500).json({ error: "An error occurred." });
  }
});

// --- /serie/episode ---
app.get("/serie/episode", (req, res) => {
  try {
    const id = req.query.id;
    if (!id) return res.status(400).json({ error: "id is required." });

    const episode = stmts.episodeById.get(id);
    if (!episode) return res.status(404).json({ error: "Episode not found." });

    const magnets = getMagnets(id);

    res.json({ ...episode, magnets });
  } catch (error) {
    console.error("Error fetching episode:", error);
    res.status(500).json({ error: "An error occurred." });
  }
});

// =============================================
// Auth endpoints
// =============================================

app.post("/auth/register", register);
app.post("/auth/login", login);
app.post("/auth/logout", requireAuth, logout);
app.get("/auth/me", requireAuth, me);

// =============================================
// Watch history endpoints
// =============================================

app.post("/watch/progress", requireAuth, saveProgress);

app.get("/watch/continue", requireAuth, (req, res) => {
  try {
    getContinueWatching(req, {
      json: (data) => {
        // Enrich items with content metadata from bitflix.db
        const enriched = (data.items || []).map((item) => {
          if (item.content_type === "movie") {
            const movie = stmts.movieById.get(item.content_id);
            if (!movie) return null;
            return {
              ...item,
              uid: movie.uid,
              title: movie.title,
              poster_url: movie.poster_url,
              cover_url: movie.cover_url,
            };
          } else {
            const episode = stmts.episodeById.get(item.content_id);
            if (!episode) return null;
            const serie = stmts.serieById.get(episode.serie_id);
            return {
              ...item,
              uid: episode.serie_id,
              title: serie ? serie.title : episode.title,
              poster_url: serie ? serie.poster_url : "",
              cover_url: serie ? serie.cover_url : "",
              serie_title: serie ? serie.title : "",
              serie_id: episode.serie_id,
            };
          }
        }).filter(Boolean);
        res.json({ items: enriched });
      },
      status: (code) => ({ json: (err) => res.status(code).json(err) }),
    });
  } catch (error) {
    console.error("Error in continue watching:", error);
    res.status(500).json({ error: "An error occurred." });
  }
});

// =============================================
// For You endpoints
// =============================================

app.get("/for-you/movies", requireAuth, (req, res) => {
  try {
    const genreIds = getUserGenreIds(req.user.uid);
    if (genreIds.length === 0) return res.json({ movies: [] });

    const placeholders = genreIds.map(() => "?").join(",");
    const movies = db.prepare(`
      SELECT DISTINCT m.* FROM Movies m
      JOIN Movie_Genres mg ON m.uid = mg.movie_id
      WHERE mg.genre_id IN (${placeholders})
      ORDER BY RANDOM()
      LIMIT ?
    `).all(...genreIds, parseInt(req.query.limit) || 10)
      .map((m) => ({ ...m, genre: getGenresForMovie(m.uid) }));

    res.json({ movies });
  } catch (error) {
    console.error("Error fetching for-you movies:", error);
    res.status(500).json({ error: "An error occurred." });
  }
});

app.get("/for-you/series", requireAuth, (req, res) => {
  try {
    const genreIds = getUserGenreIds(req.user.uid);
    if (genreIds.length === 0) return res.json({ series: [] });

    const placeholders = genreIds.map(() => "?").join(",");
    const series = db.prepare(`
      SELECT DISTINCT s.* FROM Series s
      JOIN Serie_Genres sg ON s.uid = sg.serie_id
      WHERE sg.genre_id IN (${placeholders})
      ORDER BY RANDOM()
      LIMIT ?
    `).all(...genreIds, parseInt(req.query.limit) || 10)
      .map((s) => ({ ...s, genre: getGenresForSerie(s.uid) }));

    res.json({ series });
  } catch (error) {
    console.error("Error fetching for-you series:", error);
    res.status(500).json({ error: "An error occurred." });
  }
});

// =============================================
// List endpoints
// =============================================

app.get("/lists", requireAuth, getUserListsHandler);
app.post("/lists", requireAuth, createListHandler);
app.put("/lists/:id", requireAuth, renameListHandler);
app.delete("/lists/:id", requireAuth, deleteListHandler);

app.get("/lists/:id/items", requireAuth, (req, res) => {
  try {
    getListItemsHandler(req, {
      json: (data) => {
        // Enrich items with content metadata from bitflix.db
        const enriched = (data.items || []).map((item) => {
          if (item.content_type === "movie") {
            const movie = stmts.movieById.get(item.content_id);
            if (!movie) return null;
            return {
              ...item,
              title: movie.title,
              poster_url: movie.poster_url,
              cover_url: movie.cover_url,
              rating: movie.rating,
              release_year: movie.release_year,
              genre: getGenresForMovie(movie.uid),
            };
          } else {
            const serie = stmts.serieById.get(item.content_id);
            if (!serie) return null;
            return {
              ...item,
              title: serie.title,
              poster_url: serie.poster_url,
              cover_url: serie.cover_url,
              rating: serie.rating,
              release_year: serie.release_year,
              genre: getGenresForSerie(serie.uid),
            };
          }
        }).filter(Boolean);
        res.json({ list: data.list, items: enriched });
      },
      status: (code) => ({ json: (err) => res.status(code).json(err) }),
    });
  } catch (error) {
    console.error("Error fetching list items:", error);
    res.status(500).json({ error: "An error occurred." });
  }
});

app.post("/lists/:id/items", requireAuth, addListItemHandler);
app.delete("/lists/:id/items/:itemId", requireAuth, removeListItemHandler);

// =============================================
// Admin CRUD API
// =============================================

const ALLOWED_TABLES = new Set([
  "Movies", "Series", "Episodes", "Genres", "Person", "Cast_Crew",
  "Countries", "Movie_Genres", "Serie_Genres", "Movie_Cast", "Serie_Cast",
  "Magnets", "Users", "User_Ratings", "Watchlist", "Metadata",
]);

function validateTable(name) {
  return ALLOWED_TABLES.has(name);
}

// GET /api/:collection/count — count rows (must be before /:id)
app.get("/api/:collection/count", (req, res) => {
  const table = req.params.collection;
  if (!validateTable(table)) return res.status(400).json({ error: "Invalid collection." });
  try {
    const result = db.prepare(`SELECT COUNT(*) AS cnt FROM "${table}"`).get();
    res.json({ count: result.cnt });
  } catch (error) {
    console.error(`Error counting ${table}:`, error);
    res.status(500).json({ error: "An error occurred." });
  }
});

// GET /api/:collection/query — query by field (must be before /:id)
app.get("/api/:collection/query", (req, res) => {
  const table = req.params.collection;
  if (!validateTable(table)) return res.status(400).json({ error: "Invalid collection." });
  const { field, value } = req.query;
  if (!field || !value) return res.status(400).json({ error: "field and value are required." });
  try {
    const rows = db.prepare(`SELECT * FROM "${table}" WHERE "${field}" = ?`).all(value);
    res.json(rows);
  } catch (error) {
    console.error(`Error querying ${table}:`, error);
    res.status(500).json({ error: "An error occurred." });
  }
});

// GET /api/:collection — list rows (supports pagination via ?page=1&pageSize=20)
app.get("/api/:collection", (req, res) => {
  const table = req.params.collection;
  if (!validateTable(table)) return res.status(400).json({ error: "Invalid collection." });
  try {
    const page = parseInt(req.query.page, 10);
    const pageSize = Math.min(parseInt(req.query.pageSize, 10) || 50, 200);

    if (page > 0) {
      const total = db.prepare(`SELECT COUNT(*) AS cnt FROM "${table}"`).get().cnt;
      const offset = (page - 1) * pageSize;
      const rows = db.prepare(`SELECT * FROM "${table}" ORDER BY rowid DESC LIMIT ? OFFSET ?`).all(pageSize, offset);
      return res.json({ data: rows, total, page, pageSize });
    }

    const rows = db.prepare(`SELECT * FROM "${table}"`).all();
    res.json(rows);
  } catch (error) {
    console.error(`Error listing ${table}:`, error);
    res.status(500).json({ error: "An error occurred." });
  }
});

// GET /api/:collection/:id — get one row
app.get("/api/:collection/:id", (req, res) => {
  const table = req.params.collection;
  if (!validateTable(table)) return res.status(400).json({ error: "Invalid collection." });
  try {
    const row = db.prepare(`SELECT * FROM "${table}" WHERE uid = ?`).get(req.params.id);
    if (!row) return res.status(404).json({ error: "Not found." });
    res.json(row);
  } catch (error) {
    console.error(`Error getting ${table}:`, error);
    res.status(500).json({ error: "An error occurred." });
  }
});

// POST /api/:collection — create row
app.post("/api/:collection", (req, res) => {
  const table = req.params.collection;
  if (!validateTable(table)) return res.status(400).json({ error: "Invalid collection." });
  try {
    const data = req.body;
    const uid = data.uid || v4();
    data.uid = uid;
    const columns = Object.keys(data);
    const placeholders = columns.map(() => "?").join(", ");
    const values = columns.map((c) => data[c]);
    db.prepare(`INSERT INTO "${table}" (${columns.join(", ")}) VALUES (${placeholders})`).run(...values);
    res.json({ uid });
  } catch (error) {
    console.error(`Error creating in ${table}:`, error);
    res.status(500).json({ error: "An error occurred." });
  }
});

// PUT /api/:collection/:id — update row
app.put("/api/:collection/:id", (req, res) => {
  const table = req.params.collection;
  if (!validateTable(table)) return res.status(400).json({ error: "Invalid collection." });
  try {
    const data = req.body;
    delete data.uid; // don't update primary key
    const columns = Object.keys(data);
    if (columns.length === 0) return res.status(400).json({ error: "No data to update." });
    const setClause = columns.map((c) => `${c} = ?`).join(", ");
    const values = columns.map((c) => data[c]);
    db.prepare(`UPDATE "${table}" SET ${setClause} WHERE uid = ?`).run(...values, req.params.id);
    res.json({ success: true });
  } catch (error) {
    console.error(`Error updating ${table}:`, error);
    res.status(500).json({ error: "An error occurred." });
  }
});

// DELETE /api/:collection/:id — delete row
app.delete("/api/:collection/:id", (req, res) => {
  const table = req.params.collection;
  if (!validateTable(table)) return res.status(400).json({ error: "Invalid collection." });
  try {
    db.prepare(`DELETE FROM "${table}" WHERE uid = ?`).run(req.params.id);
    res.json({ success: true });
  } catch (error) {
    console.error(`Error deleting from ${table}:`, error);
    res.status(500).json({ error: "An error occurred." });
  }
});

// DELETE /api/:collection?field=xxx&value=yyy — delete by field value
app.delete("/api/:collection", (req, res) => {
  const table = req.params.collection;
  if (!validateTable(table)) return res.status(400).json({ error: "Invalid collection." });
  const { field, value } = req.query;
  if (!field || !value) return res.status(400).json({ error: "field and value are required." });
  try {
    const info = db.prepare(`DELETE FROM "${table}" WHERE "${field}" = ?`).run(value);
    res.json({ deleted: info.changes });
  } catch (error) {
    console.error(`Error deleting from ${table}:`, error);
    res.status(500).json({ error: "An error occurred." });
  }
});

// =============================================
// Streaming Infrastructure
// =============================================

// Single shared WebTorrent client (all users share one client)
const torrentClient = new WebTorrent();

torrentClient.on("error", (err) => {
  console.error("WebTorrent client error:", err.message);
});

// Session map: sid -> { magnetURI, torrent, tempPath, viewers, cleanupTimer }
const sessions = new Map();

// Cleanup delay after last viewer disconnects (5 minutes grace period)
const CLEANUP_DELAY = 5 * 60 * 1000;

// Extract info hash from a magnet URI for dedup comparison
function extractInfoHash(magnetURI) {
  const match = magnetURI.match(/btih:([a-fA-F0-9]{40}|[a-zA-Z2-7]{32})/i);
  return match ? match[1].toLowerCase() : null;
}

function extractLanguageCode(title) {
  const languageMap = {
    english: "en", french: "fr", spanish: "es", "latin american": "es",
    german: "de", italian: "it", portuguese: "pt", russian: "ru",
    chinese: "zh", japanese: "ja", korean: "ko", arabic: "ar",
    hindi: "hi", bengali: "bn", turkish: "tr", dutch: "nl",
    swedish: "sv", danish: "da", norwegian: "no", finnish: "fi",
  };
  const normalized = title.toLowerCase();
  for (const [name, code] of Object.entries(languageMap)) {
    if (normalized.includes(name)) return code;
  }
  return "unknown";
}

// Find an existing session for the same magnet URI (deduplication)
function findSessionByMagnet(magnetURI) {
  const infoHash = extractInfoHash(magnetURI);
  for (const [sid, session] of sessions) {
    // Compare by info hash for reliable dedup (magnet strings can vary)
    if (infoHash && session.torrent && session.torrent.infoHash === infoHash) {
      return { sid, session };
    }
    if (session.magnetURI === magnetURI) return { sid, session };
  }
  return null;
}

// Remove a stale/orphaned torrent from the WebTorrent client
function removeStaleTorrent(magnetURI) {
  const infoHash = extractInfoHash(magnetURI);
  for (const t of [...torrentClient.torrents]) {
    if (t.magnetURI === magnetURI || (infoHash && t.infoHash === infoHash)) {
      console.log("Removing stale torrent:", t.infoHash);
      try { torrentClient.remove(t.infoHash); } catch (e) { /* ignore */ }
      return;
    }
  }
}

// Schedule cleanup when a viewer disconnects
function releaseSession(sid) {
  const session = sessions.get(sid);
  if (!session) return;

  session.viewers = Math.max(0, session.viewers - 1);
  if (session.viewers <= 0) {
    session.cleanupTimer = setTimeout(() => {
      console.log(`Cleaning up session ${sid}`);
      try {
        torrentClient.remove(session.torrent.infoHash);
      } catch (e) { /* torrent may already be removed */ }
      rimraf(session.tempPath).catch(() => {});
      sessions.delete(sid);
    }, CLEANUP_DELAY);
  }
}

// Parse season/episode numbers from a filename for sorting and display
function parseEpisodeFromFileName(name) {
  const match = name.match(/S(\d{1,2})E(\d{1,2})/i);
  if (match) {
    return { season: parseInt(match[1]), episode: parseInt(match[2]) };
  }
  // Try plain episode number patterns like E01, Ep01, Episode.01
  const epMatch = name.match(/(?:E|Ep|Episode)[.\s-]?(\d{1,3})/i);
  if (epMatch) {
    return { season: 0, episode: parseInt(epMatch[1]) };
  }
  return null;
}

function formatFileName(name) {
  const parsed = parseEpisodeFromFileName(name);
  if (parsed) {
    if (parsed.season > 0) {
      return `Season ${parsed.season} - Episode ${String(parsed.episode).padStart(2, "0")}`;
    }
    return `Episode ${String(parsed.episode).padStart(2, "0")}`;
  }
  // Fallback: clean up the raw filename
  const base = name.replace(/^.*[/\\]/, "").replace(/\.\w{2,4}$/, "");
  return base.replace(/\./g, " ");
}

// Build the JSON response for a session
function buildStreamResponse(sid, torrent, targetFile) {
  const isVideo = (f) => f.name.endsWith(".mp4") || f.name.endsWith(".mkv");
  const videoFiles = torrent.files.filter(isVideo);
  if (videoFiles.length === 0) return null;

  // Sort video files by episode number
  videoFiles.sort((a, b) => {
    const pa = parseEpisodeFromFileName(a.name);
    const pb = parseEpisodeFromFileName(b.name);
    if (pa && pb) {
      if (pa.season !== pb.season) return pa.season - pb.season;
      return pa.episode - pb.episode;
    }
    if (pa) return -1;
    if (pb) return 1;
    return a.name.localeCompare(b.name);
  });

  // Pick the target file if specified, otherwise fall back to first video
  let videoFile = targetFile
    ? videoFiles.find((f) => f.name === targetFile)
    : null;
  if (!videoFile) videoFile = videoFiles[0];

  const subtitleFiles = torrent.files.filter((f) =>
    [".srt", ".vtt", ".ass"].some((ext) => f.name.endsWith(ext))
  );

  return {
    videoUrl: `/stream-video?sid=${sid}&file=${encodeURIComponent(videoFile.name)}`,
    subtitles: subtitleFiles.map((f) => ({
      name: f.name,
      url: `/stream-subtitle?sid=${sid}&file=${encodeURIComponent(f.name)}`,
      symbol: extractLanguageCode(f.name),
    })),
    files: videoFiles.map((f) => ({
      name: formatFileName(f.name),
      rawName: f.name,
      url: `/stream-video?sid=${sid}&file=${encodeURIComponent(f.name)}`,
    })),
  };
}

// SRT to VTT helpers
function convertSrtToVttStream(srtBuffer) {
  return new Promise((resolve, reject) => {
    const vttStream = srtToVtt();
    const chunks = [];
    vttStream.on("data", (chunk) => chunks.push(chunk));
    vttStream.on("end", () => resolve(Buffer.concat(chunks)));
    vttStream.on("error", reject);
    vttStream.end(srtBuffer);
  });
}

function readFileToBuffer(file) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const stream = file.createReadStream();
    stream.on("data", (chunk) => chunks.push(chunk));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
  });
}

// --- /stream ---
// Returns video + subtitle URLs for a given torrent magnet.
// Reuses existing session if same magnet is already active.
app.get("/stream", (req, res) => {
  const magnetURI = req.query.torrent;
  const targetFile = req.query.file || null;
  if (!magnetURI) {
    return res.status(400).json({ error: "Torrent ID is required." });
  }

  // Validate magnet URI
  if (!magnetURI.startsWith("magnet:?") || !extractInfoHash(magnetURI)) {
    return res.status(400).json({ error: "Invalid magnet URI." });
  }

  // Check if we already have this torrent active (dedup for concurrent users)
  const existing = findSessionByMagnet(magnetURI);
  if (existing) {
    const { sid, session } = existing;
    clearTimeout(session.cleanupTimer);
    session.viewers++;

    const response = buildStreamResponse(sid, session.torrent, targetFile);
    if (!response) return res.status(404).json({ error: "No video file found." });
    return res.json(response);
  }

  // Remove any stale torrent left from a previous timed-out/errored request
  removeStaleTorrent(magnetURI);

  // New session
  const sid = v4();
  const tempPath = path.join(TEMP_DIR, sid);
  fs.mkdirSync(tempPath, { recursive: true });

  console.log("Adding torrent:", magnetURI.substring(0, 80) + "...");

  let responded = false;

  // Timeout if metadata takes too long
  const timeout = setTimeout(() => {
    if (responded) return;
    responded = true;
    console.error("Torrent metadata timeout for session:", sid);
    // Clean up the pending torrent so future attempts aren't stuck on a duplicate
    removeStaleTorrent(magnetURI);
    rimraf(tempPath).catch(() => {});
    if (!res.headersSent) {
      res.status(504).json({ error: "Torrent metadata fetch timed out. No peers found." });
    }
  }, 30000);

  // Use event-based API instead of callback for proper error handling
  const torrent = torrentClient.add(magnetURI, { path: tempPath });

  torrent.on("ready", () => {
    if (responded) return;
    responded = true;
    clearTimeout(timeout);

    console.log("Torrent ready:", torrent.infoHash, `(${torrent.files.length} files)`);
    sessions.set(sid, {
      magnetURI,
      torrent,
      tempPath,
      viewers: 1,
      cleanupTimer: null,
    });

    // Only download video + subtitle files, skip everything else
    torrent.files.forEach((f) => {
      const isVideo = f.name.endsWith(".mp4") || f.name.endsWith(".mkv");
      const isSub = [".srt", ".vtt", ".ass"].some((ext) => f.name.endsWith(ext));
      if (!isVideo && !isSub) f.deselect();
    });

    const response = buildStreamResponse(sid, torrent, targetFile);
    if (!response) {
      sessions.delete(sid);
      try { torrentClient.remove(torrent.infoHash); } catch (e) {}
      rimraf(tempPath).catch(() => {});
      return res.status(404).json({ error: "No video file found in torrent." });
    }

    res.json(response);
  });

  torrent.on("error", (err) => {
    if (responded) return;
    responded = true;
    clearTimeout(timeout);

    console.error("Torrent error:", err.message);
    try { torrentClient.remove(torrent.infoHash); } catch (e) {}
    rimraf(tempPath).catch(() => {});
    if (!res.headersSent) {
      res.status(500).json({ error: "Failed to load torrent: " + err.message });
    }
  });
});

// --- /stream-video ---
// Streams video with HTTP Range support for seeking.
app.get("/stream-video", (req, res) => {
  const { sid, file } = req.query;
  if (!sid || !file) {
    return res.status(400).json({ error: "sid and file are required." });
  }

  const session = sessions.get(sid);
  if (!session) {
    return res.status(404).json({ error: "Session not found or expired." });
  }

  const videoFile = session.torrent.files.find((f) => f.name === file);
  if (!videoFile) {
    return res.status(404).json({ error: "Video file not found." });
  }

  const fileSize = videoFile.length;
  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    if (isNaN(start) || start < 0 || start >= fileSize) {
      return res.status(416).set("Content-Range", `bytes */${fileSize}`).end();
    }
    const end = parts[1]
      ? Math.min(parseInt(parts[1], 10), fileSize - 1)
      : Math.min(start + 1024 * 1024 - 1, fileSize - 1);
    const chunkSize = end - start + 1;

    res.writeHead(206, {
      "Content-Range": `bytes ${start}-${end}/${fileSize}`,
      "Accept-Ranges": "bytes",
      "Content-Length": chunkSize,
      "Content-Type": "video/mp4",
    });

    const stream = videoFile.createReadStream({ start, end });
    stream.pipe(res);
    stream.on("error", (err) => {
      if (err.message.includes("prematurely")) return; // client disconnected, ignore
      console.error("Stream error:", err);
      if (!res.headersSent) res.status(500).end();
    });
    res.on("close", () => {
      stream.destroy();
      releaseSession(sid);
    });
  } else {
    res.writeHead(200, {
      "Content-Length": fileSize,
      "Content-Type": "video/mp4",
      "Accept-Ranges": "bytes",
    });
    const stream = videoFile.createReadStream();
    stream.pipe(res);
    stream.on("error", (err) => {
      if (err.message.includes("prematurely")) return;
      console.error("Stream error:", err);
      if (!res.headersSent) res.status(500).end();
    });
    res.on("close", () => {
      stream.destroy();
      releaseSession(sid);
    });
  }
});

// --- /stream-subtitle ---
app.get("/stream-subtitle", async (req, res) => {
  const { sid, file } = req.query;
  if (!sid || !file) {
    return res.status(400).json({ error: "sid and file are required." });
  }

  const session = sessions.get(sid);
  if (!session) {
    return res.status(404).json({ error: "Session not found or expired." });
  }

  const subtitleFile = session.torrent.files.find((f) => f.name === file);
  if (!subtitleFile) {
    return res.status(404).json({ error: "Subtitle file not found." });
  }

  res.setHeader("Content-Type", "text/vtt");

  try {
    if (file.endsWith(".srt")) {
      const srtBuffer = await readFileToBuffer(subtitleFile);
      const vttBuffer = await convertSrtToVttStream(srtBuffer);
      res.send(vttBuffer);
    } else {
      subtitleFile.createReadStream().pipe(res);
    }
  } catch (err) {
    console.error("Subtitle conversion error:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: "Failed to convert subtitle." });
    }
  }
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught Exception:", err.message);
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("Unhandled Rejection at:", promise, "reason:", reason);
});

// SPA fallback for Angular HTML5 routing (Electron mode)
if (process.env.BITFLIX_STATIC_DIR) {
  app.get("*path", (req, res) => {
    res.sendFile(path.join(process.env.BITFLIX_STATIC_DIR, "index.html"));
  });
}

// Start the server
const listenPort = process.env.BITFLIX_PORT || PORT;
const server = app.listen(listenPort, () => {
  const actualPort = server.address().port;
  console.log(`Server running at http://localhost:${actualPort}`);
  // Signal Electron parent process that the server is ready
  if (process.send) {
    process.send({ type: "server-ready", port: actualPort });
  }
});
