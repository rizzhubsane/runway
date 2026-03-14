const chokidar = require("chokidar");
const path = require("path");
const os = require("os");
const fs = require("fs");
const { getDb } = require("../db/database");
const { getAgentProcesses } = require("./processMonitor");

const WATCH_DIRS = [
  path.join(os.homedir(), "Desktop"),
  path.join(os.homedir(), "Documents"),
  path.join(os.homedir(), "Downloads"),
  process.cwd(),
];

let recentEvents = [];
const MAX_RECENT = 50;
let watcher = null;

/**
 * Get the most recently active agent process from the process monitor snapshot.
 * Returns { pid, name } or { pid: null, name: "unknown" }.
 */
function getActiveAgent() {
  const procs = getAgentProcesses();
  if (procs.length === 0) return { pid: null, name: "unknown" };
  const sorted = [...procs].sort((a, b) => b.cpu - a.cpu);
  return { pid: sorted[0].pid, name: sorted[0].parentName || sorted[0].name };
}

/**
 * Get file size safely, returns 0 on error (e.g. deleted file).
 */
function getFileSize(filePath) {
  try {
    return fs.statSync(filePath).size;
  } catch {
    return 0;
  }
}

/**
 * Record a file event: write to SQLite and keep in-memory ring buffer.
 */
function recordEvent(eventType, filePath) {
  const timestamp = new Date().toISOString();
  const agent = getActiveAgent();
  const size = eventType === "unlink" ? 0 : getFileSize(filePath);

  const event = {
    event_type: eventType,
    file_path: filePath,
    timestamp,
    size,
    agent_pid: agent.pid,
    agent_name: agent.name,
  };

  writeEventToDb(event);

  recentEvents.unshift(event);
  if (recentEvents.length > MAX_RECENT) {
    recentEvents = recentEvents.slice(0, MAX_RECENT);
  }

  const time = new Date(timestamp).toLocaleTimeString();
  console.log(
    `[Hawk File] ${time} ${eventType.padEnd(8)} ${path.basename(filePath)}  (agent: ${agent.name})`
  );
}

/**
 * Insert one file event into the SQLite file_events table.
 */
function writeEventToDb(event) {
  try {
    const db = getDb();
    const stmt = db.prepare(`
      INSERT INTO file_events (event_type, file_path, timestamp, size, agent_pid, agent_name)
      VALUES (@event_type, @file_path, @timestamp, @size, @agent_pid, @agent_name)
    `);
    stmt.run(event);
  } catch (err) {
    console.error("[Hawk File] DB write failed:", err.message);
  }
}

/**
 * Returns the last N file events as a JSON-serializable array.
 */
function getRecentFileEvents(limit = 50) {
  return recentEvents.slice(0, limit);
}

/**
 * Start watching directories for file changes. Returns a cleanup function.
 */
function startFileMonitoring() {
  const validDirs = WATCH_DIRS.filter((dir) => {
    try {
      fs.accessSync(dir, fs.constants.R_OK);
      return true;
    } catch {
      console.log(`[Hawk File] Skipping ${dir} (not accessible)`);
      return false;
    }
  });

  console.log("[Hawk File] Watching directories:");
  validDirs.forEach((d) => console.log(`  → ${d}`));

  watcher = chokidar.watch(validDirs, {
    persistent: true,
    ignoreInitial: true,
    depth: 3,
    ignored: [
      /(^|[\/\\])\../, // dotfiles
      /node_modules/,
      /\.git/,
      /\.DS_Store/,
    ],
    awaitWriteFinish: {
      stabilityThreshold: 300,
      pollInterval: 100,
    },
  });

  watcher.on("add", (fp) => recordEvent("add", fp));
  watcher.on("change", (fp) => recordEvent("change", fp));
  watcher.on("unlink", (fp) => recordEvent("unlink", fp));
  watcher.on("addDir", (fp) => recordEvent("addDir", fp));
  watcher.on("unlinkDir", (fp) => recordEvent("unlinkDir", fp));

  watcher.on("error", (err) => {
    console.error("[Hawk File] Watcher error:", err.message);
  });

  return function stopFileMonitoring() {
    if (watcher) {
      watcher.close();
      watcher = null;
    }
    console.log("[Hawk File] File monitor stopped");
  };
}

module.exports = { startFileMonitoring, getRecentFileEvents };
