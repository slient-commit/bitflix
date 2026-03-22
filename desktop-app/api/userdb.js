import Database from "better-sqlite3";
import path from "path";

const DB_PATH = process.env.BITFLIX_USERS_DB_PATH || path.join(process.cwd(), "users.db");

const userDb = new Database(DB_PATH);

userDb.pragma("journal_mode = WAL");
userDb.pragma("foreign_keys = ON");

userDb.exec(`
  CREATE TABLE IF NOT EXISTS Users (
    uid TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    token TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS User_Genres (
    uid TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    genre_id TEXT NOT NULL,
    UNIQUE(user_id, genre_id)
  );

  CREATE TABLE IF NOT EXISTS Watch_History (
    uid TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    content_type TEXT NOT NULL,
    content_id TEXT NOT NULL,
    progress REAL DEFAULT 0,
    duration REAL DEFAULT 0,
    updated_at TEXT DEFAULT (datetime('now')),
    UNIQUE(user_id, content_type, content_id)
  );

  CREATE INDEX IF NOT EXISTS idx_user_genres_user ON User_Genres(user_id);
  CREATE INDEX IF NOT EXISTS idx_watch_history_user ON Watch_History(user_id, updated_at DESC);
  CREATE INDEX IF NOT EXISTS idx_watch_history_content ON Watch_History(content_type, content_id);
  CREATE INDEX IF NOT EXISTS idx_users_token ON Users(token);

  CREATE TABLE IF NOT EXISTS Lists (
    uid TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS List_Items (
    uid TEXT PRIMARY KEY,
    list_id TEXT NOT NULL,
    content_type TEXT NOT NULL,
    content_id TEXT NOT NULL,
    added_at TEXT DEFAULT (datetime('now')),
    UNIQUE(list_id, content_type, content_id)
  );

  CREATE INDEX IF NOT EXISTS idx_lists_user ON Lists(user_id);
  CREATE INDEX IF NOT EXISTS idx_list_items_list ON List_Items(list_id);
`);

console.log("User database initialized:", DB_PATH);

export default userDb;
