import sqlite3 from "sqlite3";
// Connect to SQLite database (or create it if it doesn't exist)
let db = new sqlite3.Database("./mydatabase.db", (err) => {
  if (err) {
    console.error(err.message);
  }
  console.log("Connected to the mydatabase SQLite database.");
});

// Create a table
db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE
)`);

// Insert some data into the table
const insertUser = `INSERT INTO users (name, email) VALUES (?, ?)`;
db.run(insertUser, ["John Doe", "john@example.com"], function (err) {
  if (err) {
    return console.error(err.message);
  }
  console.log(`A row has been inserted with rowid ${this.lastID}`);
});

db.run(insertUser, ["Jane Smith", "jane@example.com"], function (err) {
  if (err) {
    return console.error(err.message);
  }
  console.log(`A row has been inserted with rowid ${this.lastID}`);
});

// Query all rows from the table
db.all(`SELECT * FROM users`, [], (err, rows) => {
  if (err) {
    return console.error(err.message);
  }
  rows.forEach((row) => {
    console.log(row);
  });
});

// Close the database connection
db.close((err) => {
  if (err) {
    return console.error(err.message);
  }
  console.log("Close the database connection.");
});
