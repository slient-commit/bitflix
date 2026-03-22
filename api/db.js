import Database from "better-sqlite3";
import path from "path";

const DB_PATH = process.env.BITFLIX_DB_PATH || path.join(process.cwd(), "bitflix.db");

const db = new Database(DB_PATH);

// Performance settings
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Create all tables
db.exec(`
  CREATE TABLE IF NOT EXISTS Movies (
    uid TEXT PRIMARY KEY,
    id INTEGER,
    title TEXT NOT NULL DEFAULT '',
    description TEXT DEFAULT '',
    release_year INTEGER DEFAULT 0,
    duration TEXT DEFAULT '',
    language TEXT DEFAULT '',
    rating REAL DEFAULT 0,
    poster_url TEXT DEFAULT '',
    cover_url TEXT DEFAULT '',
    trailer_yt_id TEXT DEFAULT '',
    imdb_id TEXT DEFAULT '',
    country_id TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS Series (
    uid TEXT PRIMARY KEY,
    id INTEGER,
    title TEXT NOT NULL DEFAULT '',
    description TEXT DEFAULT '',
    release_year INTEGER DEFAULT 0,
    seasons INTEGER DEFAULT 0,
    duration TEXT DEFAULT '',
    language TEXT DEFAULT '',
    rating REAL DEFAULT 0,
    poster_url TEXT DEFAULT '',
    cover_url TEXT DEFAULT '',
    trailer_yt_id TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS Episodes (
    uid TEXT PRIMARY KEY,
    serie_id TEXT,
    season_number INTEGER DEFAULT 0,
    episode_number INTEGER DEFAULT 0,
    title TEXT DEFAULT '',
    air_date TEXT DEFAULT '',
    duration TEXT DEFAULT '',
    synopsis TEXT DEFAULT '',
    cover_url TEXT DEFAULT '',
    FOREIGN KEY (serie_id) REFERENCES Series(uid)
  );

  CREATE TABLE IF NOT EXISTS Genres (
    uid TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS Person (
    uid TEXT PRIMARY KEY,
    firstname TEXT DEFAULT '',
    lastname TEXT DEFAULT '',
    age INTEGER,
    avatar_url TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS Cast_Crew (
    uid TEXT PRIMARY KEY,
    person_id TEXT,
    role TEXT DEFAULT '',
    FOREIGN KEY (person_id) REFERENCES Person(uid)
  );

  CREATE TABLE IF NOT EXISTS Countries (
    uid TEXT PRIMARY KEY,
    name TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS Movie_Genres (
    uid TEXT PRIMARY KEY,
    movie_id TEXT,
    genre_id TEXT,
    FOREIGN KEY (movie_id) REFERENCES Movies(uid),
    FOREIGN KEY (genre_id) REFERENCES Genres(uid)
  );

  CREATE TABLE IF NOT EXISTS Serie_Genres (
    uid TEXT PRIMARY KEY,
    serie_id TEXT,
    genre_id TEXT,
    FOREIGN KEY (serie_id) REFERENCES Series(uid),
    FOREIGN KEY (genre_id) REFERENCES Genres(uid)
  );

  CREATE TABLE IF NOT EXISTS Movie_Cast (
    uid TEXT PRIMARY KEY,
    movie_id TEXT,
    cast_id TEXT,
    character_name TEXT DEFAULT '',
    FOREIGN KEY (movie_id) REFERENCES Movies(uid),
    FOREIGN KEY (cast_id) REFERENCES Cast_Crew(uid)
  );

  CREATE TABLE IF NOT EXISTS Serie_Cast (
    uid TEXT PRIMARY KEY,
    serie_id TEXT,
    cast_id TEXT,
    character_name TEXT DEFAULT '',
    FOREIGN KEY (serie_id) REFERENCES Series(uid),
    FOREIGN KEY (cast_id) REFERENCES Cast_Crew(uid)
  );

  CREATE TABLE IF NOT EXISTS Magnets (
    uid TEXT PRIMARY KEY,
    extrnal_uid TEXT,
    quality TEXT DEFAULT '',
    magnet TEXT DEFAULT '',
    file_name TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS Users (
    uid TEXT PRIMARY KEY,
    username TEXT DEFAULT '',
    password TEXT DEFAULT '',
    role TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS User_Ratings (
    uid TEXT PRIMARY KEY,
    user_id TEXT,
    movie_id TEXT,
    rating REAL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS Watchlist (
    uid TEXT PRIMARY KEY,
    user_id TEXT,
    movie_id TEXT
  );

  CREATE TABLE IF NOT EXISTS Metadata (
    uid TEXT PRIMARY KEY,
    key TEXT DEFAULT '',
    value TEXT DEFAULT ''
  );
`);

// Create indexes for fast queries
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_movies_id ON Movies(id);
  CREATE INDEX IF NOT EXISTS idx_series_id ON Series(id);
  CREATE INDEX IF NOT EXISTS idx_movies_release_year ON Movies(release_year);
  CREATE INDEX IF NOT EXISTS idx_series_release_year ON Series(release_year);
  CREATE INDEX IF NOT EXISTS idx_movies_title ON Movies(title COLLATE NOCASE);

  CREATE INDEX IF NOT EXISTS idx_movie_genres_movie ON Movie_Genres(movie_id);
  CREATE INDEX IF NOT EXISTS idx_movie_genres_genre ON Movie_Genres(genre_id);
  CREATE INDEX IF NOT EXISTS idx_serie_genres_serie ON Serie_Genres(serie_id);
  CREATE INDEX IF NOT EXISTS idx_serie_genres_genre ON Serie_Genres(genre_id);

  CREATE INDEX IF NOT EXISTS idx_movie_cast_movie ON Movie_Cast(movie_id);
  CREATE INDEX IF NOT EXISTS idx_movie_cast_cast ON Movie_Cast(cast_id);
  CREATE INDEX IF NOT EXISTS idx_serie_cast_serie ON Serie_Cast(serie_id);
  CREATE INDEX IF NOT EXISTS idx_serie_cast_cast ON Serie_Cast(cast_id);

  CREATE INDEX IF NOT EXISTS idx_cast_crew_person ON Cast_Crew(person_id);
  CREATE INDEX IF NOT EXISTS idx_episodes_serie ON Episodes(serie_id);
  CREATE INDEX IF NOT EXISTS idx_magnets_external ON Magnets(extrnal_uid, quality);
  CREATE INDEX IF NOT EXISTS idx_person_name ON Person(firstname, lastname);
`);

console.log("SQLite database initialized:", DB_PATH);

export default db;
