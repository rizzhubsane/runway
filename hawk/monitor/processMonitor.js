const { exec } = require("child_process");
const path = require("path");
const { getDb } = require("../db/database");
const { AGENT_NAMES, CHILD_NAMES, agentDisplayName } = require("../config/agents");
const POLL_INTERVAL_MS = 3000;
const CPU_THRESHOLD = 80;
const CPU_EXCEED_LIMIT_MS = 15000;

let latestSnapshot = [];
let intervalId = null;
let guardianEnabled = true;

// Level Thresholds
const L1_WARN_CPU = 60;
const L1_TIME_S = 10;
const L2_THROTTLE_CPU = 75;
const L2_TIME_S = 20;
const L3_SUSPEND_CPU = 90;
const L3_TIME_S = 30;

// Tracks CPU samples per PID (last 60s). Map<pid, Array<{cpu, time}>>
const cpuHistory = new Map();
// Tracks if a PID has been throttled or suspended in this session.
const statusFlags = new Map(); // pid -> { throttled: bool, suspended: bool }

/**
 * Parse one line of `ps aux` output into a structured object.
 */
function parsePsLine(line) {
  const parts = line.trim().split(/\s+/);
  if (parts.length < 11) return null;

  const pid = parseInt(parts[1], 10);
  const cpu = parseFloat(parts[2]);
  const memKB = parseInt(parts[5], 10);
  const runtime = parts[9];
  const command = parts.slice(10).join(" ");
  const name = path.basename(parts[10]);

  return { pid, cpu, memMB: +(memKB / 1024).toFixed(1), runtime, command, name };
}

/**
 * Get the parent PID and name for a given PID.
 */
function getParentInfo(pid) {
  return new Promise((resolve) => {
    exec(`ps -p ${pid} -o ppid=,comm=`, { timeout: 2000 }, (err, stdout) => {
      if (err || !stdout.trim()) {
        resolve({ ppid: 0, parentName: "" });
        return;
      }
      const parts = stdout.trim().split(/\s+/);
      const ppid = parseInt(parts[0], 10) || 0;
      const parentName = parts.slice(1).join(" ") || "";
      resolve({ ppid, parentName: path.basename(parentName) });
    });
  });
}

function isAgentProcess(name, command) {
  const haystack = (name + " " + (command || "")).toLowerCase();
  return AGENT_NAMES.some((agent) => haystack.includes(agent));
}

function isAgentChild(name, parentName) {
  const lowerName = name.toLowerCase();
  const lowerParent = parentName.toLowerCase();
  if (!CHILD_NAMES.some((c) => lowerName.includes(c))) return false;
  return AGENT_NAMES.some((agent) => lowerParent.includes(agent));
}

/**
 * Log an intervention to SQLite and console.
 */
function logIntervention(pid, name, level, type, message) {
  console.log(`[Hawk Goal] ${message}`);
  const db = getDb();
  try {
    db.prepare(`
      INSERT INTO interventions (pid, agent_name, level, type, message)
      VALUES (?, ?, ?, ?, ?)
    `).run(pid, name, level, type, message);
  } catch (err) {
    console.error("[Hawk] Intervention log failed:", err.message);
  }
}

/**
 * Get recent intervention history.
 */
function getInterventions(limit = 10) {
  const db = getDb();
  try {
    return db.prepare(`
      SELECT * FROM interventions ORDER BY timestamp DESC LIMIT ?
    `).all(limit);
  } catch (err) {
    console.error("[Hawk] Failed to fetch interventions:", err.message);
    return [];
  }
}

/**
 * Resume a suspended process.
 */
function resumeProcess(pid) {
  const name = latestSnapshot.find(p => p.pid === pid)?.name || "Agent";
  try {
    exec(`kill -18 ${pid}`, (err) => {
      if (err) throw err;
      logIntervention(pid, name, 0, "resume", `${name} (PID: ${pid}) resumed by user`);
      const flags = statusFlags.get(pid) || {};
      statusFlags.set(pid, { ...flags, suspended: false });
    });
    return { success: true };
  } catch (err) {
    console.error(`[Hawk] Failed to resume PID ${pid}:`, err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Kill a process by PID.
 */
function killProcess(pid) {
  const proc = latestSnapshot.find((p) => p.pid === pid);
  const name = proc ? proc.displayName || proc.name : "unknown";

  try {
    process.kill(pid, "SIGKILL");
    logIntervention(pid, name, 4, "kill", `${name} (PID: ${pid}) killed by user`);
    return { success: true, pid, name };
  } catch (err) {
    console.error(`[Hawk] Failed to kill PID ${pid}:`, err.message);
    return { success: false, pid, name, error: err.message };
  }
}

/**
 * Check CPU behavior and escalate through the ladder.
 */
function checkInterventions(snapshot) {
  if (!guardianEnabled) return;
  const now = Date.now();
  const activePids = new Set(snapshot.map(p => p.pid));

  // Purge dead processes
  for (const pid of cpuHistory.keys()) {
    if (!activePids.has(pid)) {
      cpuHistory.delete(pid);
      statusFlags.delete(pid);
    }
  }

  for (const proc of snapshot) {
    // 1. Update history
    if (!cpuHistory.has(proc.pid)) cpuHistory.set(proc.pid, []);
    const history = cpuHistory.get(proc.pid);
    history.push({ cpu: proc.cpu, time: now });

    // Keep only last 60 seconds
    while (history.length > 0 && now - history[0].time > 60000) {
      history.shift();
    }

    // 2. Calculate sustained durations
    const getSustainedTime = (threshold) => {
      let duration = 0;
      for (let i = history.length - 1; i >= 0; i--) {
        if (history[i].cpu > threshold) {
          duration = now - history[i].time;
        } else break;
      }
      return duration / 1000;
    };

    const s60 = getSustainedTime(L1_WARN_CPU);
    const s75 = getSustainedTime(L2_THROTTLE_CPU);
    const s90 = getSustainedTime(L3_SUSPEND_CPU);

    const flags = statusFlags.get(proc.pid) || { throttled: false, suspended: false };
    const agentName = proc.displayName || proc.name;

    // LEVEL 3: SUSPEND (SIGSTOP)
    if (s90 >= L3_TIME_S && !flags.suspended) {
      statusFlags.set(proc.pid, { ...flags, suspended: true });
      exec(`kill -19 ${proc.pid}`, (err) => {
        if (err) {
          logIntervention(proc.pid, agentName, 3, "error", `High CPU critical — Pause failed: ${err.message}`);
        } else {
          logIntervention(proc.pid, agentName, 3, "suspend", `${agentName} suspended — CPU critical. Resume or Kill?`);
        }
      });
      continue;
    }

    // LEVEL 2: THROTTLE (renice) - One-time action
    if (s75 >= L2_TIME_S && !flags.throttled) {
      statusFlags.set(proc.pid, { ...flags, throttled: true });
      exec(`renice +10 ${proc.pid}`, (err) => {
        if (err) {
          logIntervention(proc.pid, agentName, 2, "error", `High CPU — Throttle failed: ${err.message}`);
        } else {
          logIntervention(proc.pid, agentName, 2, "throttle", `${agentName} throttled — CPU priority reduced (+10 nice)`);
        }
      });
    }

    // LEVEL 1: WARNING
    if (s60 >= L1_TIME_S && !flags.throttled && !flags.suspended) {
      // Only warn if we haven't already reported a higher level
      // We use a simple console debounce/unique check via the history or flags if needed, 
      // but per prompt requirements we just need to detect "sustained" thresholds.
      const lastWarnKey = `warn_${proc.pid}`;
      if (!statusFlags.get(lastWarnKey)) {
        logIntervention(proc.pid, agentName, 1, "warning", `${agentName} is consuming high CPU — watching it`);
        statusFlags.set(lastWarnKey, true); // Mark that we warned
      }
    }
  }
}

function setGuardianEnabled(enabled) {
  guardianEnabled = !!enabled;
  console.log(`[Hawk] Guardian ${guardianEnabled ? "ENABLED" : "DISABLED"}`);
  return guardianEnabled;
}

function getGuardianEnabled() {
  return guardianEnabled;
}

function getStatusFlags() {
  const result = {};
  for (const [pid, flags] of statusFlags.entries()) {
    if (typeof pid === 'number') {
      result[pid] = flags;
    }
  }
  return result;
}

/**
 * Run `ps aux`, parse, filter, enrich, write to DB, check interventions.
 */
async function pollProcesses() {
  return new Promise((resolve) => {
    exec("ps aux", { maxBuffer: 10 * 1024 * 1024 }, async (err, stdout) => {
      if (err) {
        console.error("[Hawk] ps aux failed:", err.message);
        resolve([]);
        return;
      }

      const lines = stdout.split("\n").slice(1);
      const parsed = lines.map(parsePsLine).filter(Boolean);

      const candidates = [];
      for (const proc of parsed) {
        if (isAgentProcess(proc.name, proc.command)) {
          const { ppid, parentName } = await getParentInfo(proc.pid);
          candidates.push({ ...proc, ppid, parentName, matchReason: "direct" });
        }
      }

      for (const proc of parsed) {
        const lowerName = proc.name.toLowerCase();
        if (!CHILD_NAMES.some((c) => lowerName.includes(c))) continue;
        if (candidates.some((c) => c.pid === proc.pid)) continue;
        const { ppid, parentName } = await getParentInfo(proc.pid);
        if (isAgentChild(proc.name, parentName)) {
          candidates.push({ ...proc, ppid, parentName, matchReason: "child" });
        }
      }

      const snapshot = candidates.map((p) => ({
        pid: p.pid, name: p.name, cpu: p.cpu, memMB: p.memMB,
        ppid: p.ppid, parentName: p.parentName, runtime: p.runtime, command: p.command,
        displayName: agentDisplayName(p.name, p.command),
      }));

      writeSnapshotToDb(snapshot);
      latestSnapshot = snapshot;
      checkInterventions(snapshot);
      logSnapshot(snapshot);

      resolve(snapshot);
    });
  });
}

function writeSnapshotToDb(snapshot) {
  if (snapshot.length === 0) return;
  const db = getDb();
  const insert = db.prepare(`
    INSERT INTO processes (pid, name, path, ppid, parent_name, cpu, memory, runtime)
    VALUES (@pid, @name, @command, @ppid, @parentName, @cpu, @memMB, @runtime)
  `);
  const insertMany = db.transaction((rows) => {
    for (const row of rows) insert.run(row);
  });
  try { insertMany(snapshot); }
  catch (err) { console.error("[Hawk] DB write failed:", err.message); }
}

function logSnapshot(snapshot) {
  const now = new Date().toLocaleTimeString();
  console.log(`\n[Hawk ${now}] Agent processes: ${snapshot.length} found`);
  if (snapshot.length === 0) {
    console.log("  (no AI agent processes detected)");
    return;
  }
  console.log("  PID      NAME             CPU%   MEM(MB)  PPID   PARENT           RUNTIME");
  console.log("  " + "-".repeat(78));
  for (const p of snapshot) {
    console.log(
      `  ${String(p.pid).padEnd(8)} ${p.name.slice(0, 16).padEnd(17)}` +
      `${String(p.cpu).padEnd(7)}${String(p.memMB).padEnd(9)}` +
      `${String(p.ppid).padEnd(7)}${(p.parentName || "-").slice(0, 16).padEnd(17)}` +
      `${p.runtime}`
    );
  }
}

function getAgentProcesses() {
  return [...latestSnapshot];
}

function getCpuHistory() {
  const result = {};
  for (const [pid, history] of cpuHistory.entries()) {
    result[pid] = history;
  }
  return result;
}

function startMonitoring() {
  console.log("[Hawk] Process monitor started (polling every 3s)");
  pollProcesses();
  intervalId = setInterval(pollProcesses, POLL_INTERVAL_MS);

  return function stopMonitoring() {
    if (intervalId) { clearInterval(intervalId); intervalId = null; }
    console.log("[Hawk] Process monitor stopped");
  };
}

module.exports = {
  startMonitoring, getAgentProcesses, killProcess, resumeProcess,
  setGuardianEnabled, getGuardianEnabled, getInterventions, getStatusFlags,
  getCpuHistory
};
