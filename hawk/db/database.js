const Database = require("better-sqlite3");
const path = require("path");
const os = require("os");

const DB_PATH = path.join(os.homedir(), "hawk.db");

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    initTables();
  }
  return db;
}

function initTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS processes (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      pid           INTEGER NOT NULL,
      name          TEXT NOT NULL,
      path          TEXT,
      ppid          INTEGER,
      parent_name   TEXT,
      cpu           REAL,
      memory        REAL,
      runtime       TEXT,
      snapshot_time TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS file_events (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type  TEXT NOT NULL,
      file_path   TEXT NOT NULL,
      timestamp   TEXT DEFAULT (datetime('now')),
      size        INTEGER,
      agent_pid   INTEGER,
      agent_name  TEXT,
      details     TEXT
    );

    CREATE TABLE IF NOT EXISTS interventions (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      pid           INTEGER NOT NULL,
      agent_name    TEXT NOT NULL,
      level         INTEGER NOT NULL,
      type          TEXT NOT NULL,
      message       TEXT NOT NULL,
      timestamp     TEXT DEFAULT (datetime('now'))
    );
  `);
}

function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}

module.exports = { getDb, closeDb, DB_PATH };
