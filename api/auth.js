import bcrypt from "bcryptjs";
import { v4 } from "uuid";
import userDb from "./userdb.js";

const SALT_ROUNDS = 10;

// --- Prepared statements ---
const stmts = {
  findByToken: userDb.prepare(`SELECT uid, username FROM Users WHERE token = ?`),
  findByUsername: userDb.prepare(`SELECT * FROM Users WHERE username = ?`),
  createUser: userDb.prepare(`INSERT INTO Users (uid, username, password, token) VALUES (?, ?, ?, ?)`),
  setToken: userDb.prepare(`UPDATE Users SET token = ? WHERE uid = ?`),
  clearToken: userDb.prepare(`UPDATE Users SET token = NULL WHERE uid = ?`),
  getUserGenres: userDb.prepare(`SELECT genre_id FROM User_Genres WHERE user_id = ?`),
  insertUserGenre: userDb.prepare(`INSERT OR IGNORE INTO User_Genres (uid, user_id, genre_id) VALUES (?, ?, ?)`),
  deleteUserGenres: userDb.prepare(`DELETE FROM User_Genres WHERE user_id = ?`),

  // Lists
  createList: userDb.prepare(`INSERT INTO Lists (uid, user_id, name) VALUES (?, ?, ?)`),
  deleteList: userDb.prepare(`DELETE FROM Lists WHERE uid = ? AND user_id = ?`),
  renameList: userDb.prepare(`UPDATE Lists SET name = ? WHERE uid = ? AND user_id = ?`),
  getUserLists: userDb.prepare(`SELECT * FROM Lists WHERE user_id = ? ORDER BY created_at DESC`),
  getListById: userDb.prepare(`SELECT * FROM Lists WHERE uid = ? AND user_id = ?`),
  getListItems: userDb.prepare(`SELECT * FROM List_Items WHERE list_id = ? ORDER BY added_at DESC`),
  addListItem: userDb.prepare(`INSERT OR IGNORE INTO List_Items (uid, list_id, content_type, content_id) VALUES (?, ?, ?, ?)`),
  removeListItem: userDb.prepare(`DELETE FROM List_Items WHERE uid = ? AND list_id = ?`),
  deleteListItems: userDb.prepare(`DELETE FROM List_Items WHERE list_id = ?`),
  countListItems: userDb.prepare(`SELECT COUNT(*) as count FROM List_Items WHERE list_id = ?`),

  // Watch history
  upsertProgress: userDb.prepare(`
    INSERT INTO Watch_History (uid, user_id, content_type, content_id, progress, duration, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id, content_type, content_id)
    DO UPDATE SET progress = excluded.progress, duration = excluded.duration, updated_at = datetime('now')
  `),
  continueWatching: userDb.prepare(`
    SELECT content_type, content_id, progress, duration, updated_at
    FROM Watch_History
    WHERE user_id = ? AND progress > 0 AND (duration <= 0 OR (progress / duration) < 0.95)
    ORDER BY updated_at DESC
    LIMIT 10
  `),
};

// --- Optional auth middleware ---
// Attaches req.user if valid token present, otherwise req.user = null
export function optionalAuth(req, res, next) {
  req.user = null;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7);
    if (token) {
      const user = stmts.findByToken.get(token);
      if (user) {
        req.user = user;
      }
    }
  }
  next();
}

// --- Require auth middleware ---
export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required." });
  }
  next();
}

// --- Auth route handlers ---
export async function register(req, res) {
  try {
    const { username, password, genres } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: "Username and password are required." });
    }
    if (username.length < 3) {
      return res.status(400).json({ error: "Username must be at least 3 characters." });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }
    if (genres && genres.length > 5) {
      return res.status(400).json({ error: "Maximum 5 genres allowed." });
    }

    const existing = stmts.findByUsername.get(username);
    if (existing) {
      return res.status(409).json({ error: "Username already taken." });
    }

    const uid = v4();
    const token = v4();
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    stmts.createUser.run(uid, username, hashedPassword, token);

    // Save genre preferences
    if (genres && genres.length > 0) {
      for (const genreId of genres.slice(0, 5)) {
        stmts.insertUserGenre.run(v4(), uid, genreId);
      }
    }

    const userGenres = stmts.getUserGenres.all(uid).map((r) => r.genre_id);

    res.json({
      token,
      user: { uid, username, genres: userGenres },
    });
  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({ error: "Registration failed." });
  }
}

export async function login(req, res) {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: "Username and password are required." });
    }

    const user = stmts.findByUsername.get(username);
    if (!user) {
      return res.status(401).json({ error: "Invalid credentials." });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: "Invalid credentials." });
    }

    const token = v4();
    stmts.setToken.run(token, user.uid);

    const genres = stmts.getUserGenres.all(user.uid).map((r) => r.genre_id);

    res.json({
      token,
      user: { uid: user.uid, username: user.username, genres },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Login failed." });
  }
}

export function logout(req, res) {
  stmts.clearToken.run(req.user.uid);
  res.json({ success: true });
}

export function me(req, res) {
  const genres = stmts.getUserGenres.all(req.user.uid).map((r) => r.genre_id);
  res.json({ uid: req.user.uid, username: req.user.username, genres });
}

// --- Watch progress handlers ---
export function saveProgress(req, res) {
  try {
    const { content_type, content_id, progress, duration } = req.body;
    if (!content_type || !content_id) {
      return res.status(400).json({ error: "content_type and content_id are required." });
    }
    if (!["movie", "episode"].includes(content_type)) {
      return res.status(400).json({ error: "content_type must be 'movie' or 'episode'." });
    }

    stmts.upsertProgress.run(
      v4(), req.user.uid, content_type, content_id,
      progress || 0, duration || 0
    );

    res.json({ success: true });
  } catch (error) {
    console.error("Save progress error:", error);
    res.status(500).json({ error: "Failed to save progress." });
  }
}

export function getContinueWatching(req, res) {
  try {
    const items = stmts.continueWatching.all(req.user.uid);
    res.json({ items });
  } catch (error) {
    console.error("Continue watching error:", error);
    res.status(500).json({ error: "Failed to fetch continue watching." });
  }
}

export function getUserGenreIds(userId) {
  return stmts.getUserGenres.all(userId).map((r) => r.genre_id);
}

// --- List handlers ---
export function createListHandler(req, res) {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: "List name is required." });
    }
    const uid = v4();
    stmts.createList.run(uid, req.user.uid, name.trim());
    res.json({ uid, name: name.trim(), item_count: 0, created_at: new Date().toISOString() });
  } catch (error) {
    console.error("Create list error:", error);
    res.status(500).json({ error: "Failed to create list." });
  }
}

export function deleteListHandler(req, res) {
  try {
    const listId = req.params.id;
    const list = stmts.getListById.get(listId, req.user.uid);
    if (!list) return res.status(404).json({ error: "List not found." });

    stmts.deleteListItems.run(listId);
    stmts.deleteList.run(listId, req.user.uid);
    res.json({ success: true });
  } catch (error) {
    console.error("Delete list error:", error);
    res.status(500).json({ error: "Failed to delete list." });
  }
}

export function renameListHandler(req, res) {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: "List name is required." });
    }
    const result = stmts.renameList.run(name.trim(), req.params.id, req.user.uid);
    if (result.changes === 0) return res.status(404).json({ error: "List not found." });
    res.json({ success: true });
  } catch (error) {
    console.error("Rename list error:", error);
    res.status(500).json({ error: "Failed to rename list." });
  }
}

export function getUserListsHandler(req, res) {
  try {
    const lists = stmts.getUserLists.all(req.user.uid);
    const result = lists.map((list) => ({
      ...list,
      item_count: stmts.countListItems.get(list.uid).count,
    }));
    res.json({ lists: result });
  } catch (error) {
    console.error("Get lists error:", error);
    res.status(500).json({ error: "Failed to fetch lists." });
  }
}

export function getListItemsHandler(req, res) {
  try {
    const list = stmts.getListById.get(req.params.id, req.user.uid);
    if (!list) return res.status(404).json({ error: "List not found." });

    const items = stmts.getListItems.all(req.params.id);
    res.json({ list, items });
  } catch (error) {
    console.error("Get list items error:", error);
    res.status(500).json({ error: "Failed to fetch list items." });
  }
}

export function addListItemHandler(req, res) {
  try {
    const { content_type, content_id } = req.body;
    if (!content_type || !content_id) {
      return res.status(400).json({ error: "content_type and content_id are required." });
    }
    if (!["movie", "serie"].includes(content_type)) {
      return res.status(400).json({ error: "content_type must be 'movie' or 'serie'." });
    }

    const list = stmts.getListById.get(req.params.id, req.user.uid);
    if (!list) return res.status(404).json({ error: "List not found." });

    const uid = v4();
    stmts.addListItem.run(uid, req.params.id, content_type, content_id);
    res.json({ success: true, uid });
  } catch (error) {
    console.error("Add list item error:", error);
    res.status(500).json({ error: "Failed to add item to list." });
  }
}

export function removeListItemHandler(req, res) {
  try {
    const list = stmts.getListById.get(req.params.id, req.user.uid);
    if (!list) return res.status(404).json({ error: "List not found." });

    stmts.removeListItem.run(req.params.itemId, req.params.id);
    res.json({ success: true });
  } catch (error) {
    console.error("Remove list item error:", error);
    res.status(500).json({ error: "Failed to remove item from list." });
  }
}
