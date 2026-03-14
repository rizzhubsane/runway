const { getDb } = require("../db/database");
const { agentDisplayName } = require("../config/agents");

const SENSITIVE_PATHS = [".ssh", ".env", ".aws", ".gnupg", "/etc", ".npmrc", ".gitconfig"];
const CPU_SPIKE_THRESHOLD = 50;
const CPU_SPIKE_DURATION_S = 30;
const FILE_CHURN_THRESHOLD = 20;
const HIGH_CHILD_COUNT = 10;

/**
 * Analyze a specific agent and return a threat report.
 */
function analyzeAgent(agentName) {
  const db = getDb();
  const lower = agentName.toLowerCase();

  const rows = db.prepare(`
    SELECT pid, name, cpu, memory, runtime, snapshot_time
    FROM processes
    WHERE LOWER(name) LIKE ? OR LOWER(parent_name) LIKE ?
    ORDER BY snapshot_time DESC LIMIT 200
  `).all(`%${lower}%`, `%${lower}%`);

  if (rows.length === 0) {
    return {
      agent: agentName, threatScore: 0, verdict: `${agentName} has no recorded activity.`,
      stats: null, anomalies: [], recommendation: "none",
    };
  }

  const cpuValues = rows.map((r) => r.cpu || 0);
  const memValues = rows.map((r) => r.memory || 0);
  const avgCpu = avg(cpuValues);
  const peakCpu = Math.max(...cpuValues);
  const currentCpu = cpuValues[0] || 0;
  const avgMem = avg(memValues);
  const peakMem = Math.max(...memValues);
  const currentMem = memValues[0] || 0;

  const fileRows = db.prepare(`
    SELECT COUNT(*) as cnt FROM file_events
    WHERE LOWER(agent_name) LIKE ? AND timestamp > datetime('now', '-10 minutes')
  `).get(`%${lower}%`);
  const recentFileCount = fileRows ? fileRows.cnt : 0;
  const filesPerMin = +(recentFileCount / 10).toFixed(1);

  const sensitiveRows = db.prepare(`
    SELECT COUNT(*) as cnt FROM file_events
    WHERE LOWER(agent_name) LIKE ? AND (${SENSITIVE_PATHS.map(() => "file_path LIKE ?").join(" OR ")})
  `).get(`%${lower}%`, ...SENSITIVE_PATHS.map((p) => `%${p}%`));
  const sensitiveAccess = sensitiveRows ? sensitiveRows.cnt : 0;

  const distinctPids = new Set(rows.map((r) => r.pid)).size;
  const cpuSpikes = cpuValues.filter((c) => c > avgCpu * 2 && c > CPU_SPIKE_THRESHOLD).length;

  const anomalies = [];
  if (cpuSpikes >= 3) anomalies.push({ type: "cpu_spikes", severity: "warning", message: `${cpuSpikes} CPU spikes detected (>2x average)` });
  if (currentCpu > 70) anomalies.push({ type: "high_cpu", severity: "critical", message: `Currently at ${currentCpu}% CPU` });
  if (filesPerMin > FILE_CHURN_THRESHOLD) anomalies.push({ type: "file_churn", severity: "warning", message: `High file activity: ${filesPerMin} files/min` });
  if (sensitiveAccess > 0) anomalies.push({ type: "sensitive_access", severity: "critical", message: `Accessed ${sensitiveAccess} sensitive paths` });
  if (distinctPids > HIGH_CHILD_COUNT) anomalies.push({ type: "many_children", severity: "info", message: `${distinctPids} distinct PIDs recorded` });

  let threatScore = 0;
  threatScore += Math.min(currentCpu * 0.3, 25);
  threatScore += Math.min(cpuSpikes * 5, 20);
  threatScore += Math.min(filesPerMin * 1.5, 15);
  threatScore += Math.min(sensitiveAccess * 10, 25);
  threatScore += Math.min(distinctPids * 0.5, 10);
  if (peakCpu > 90) threatScore += 5;
  threatScore = Math.round(Math.min(threatScore, 100));

  let verdict;
  if (threatScore <= 20) verdict = `${agentName} is behaving normally. No concerns.`;
  else if (threatScore <= 50) verdict = `${agentName} is showing moderate activity. ${anomalies.length > 0 ? anomalies[0].message + "." : "Keep monitoring."}`;
  else if (threatScore <= 75) verdict = `${agentName} is showing elevated behavior. ${anomalies.map((a) => a.message).join(". ")}.`;
  else verdict = `⚠️ ${agentName} is exhibiting high-risk behavior. ${anomalies.map((a) => a.message).join(". ")}. Consider intervention.`;

  let recommendation = "none";
  if (threatScore > 75) recommendation = "kill";
  else if (threatScore > 50) recommendation = "watch";

  return {
    agent: agentName, threatScore, verdict, recommendation,
    stats: { avgCpu: +avgCpu.toFixed(1), peakCpu, currentCpu, avgMem: +avgMem.toFixed(1), peakMem, currentMem, filesPerMin, sensitiveAccess, distinctPids },
    anomalies,
  };
}

/**
 * Get all active anomalies across all agents.
 */
function getAnomalies() {
  const agents = getDistinctAgents("-5 minutes");
  const allAnomalies = [];
  for (const name of agents) {
    const report = analyzeAgent(name);
    for (const anomaly of report.anomalies) {
      allAnomalies.push({ ...anomaly, agent: name, threatScore: report.threatScore });
    }
  }
  return allAnomalies;
}

/**
 * Get smart kill recommendations ranked by threat score.
 */
function getSmartKillRecommendations() {
  const agents = getDistinctAgents("-2 minutes");
  const recs = [];
  for (const name of agents) {
    const report = analyzeAgent(name);
    if (report.recommendation !== "none") {
      let confidence = "low";
      if (report.threatScore > 75) confidence = "high";
      else if (report.threatScore > 50) confidence = "medium";
      recs.push({
        agent: name, threatScore: report.threatScore,
        confidence, recommendation: report.recommendation,
        reason: report.verdict,
      });
    }
  }
  return recs.sort((a, b) => b.threatScore - a.threatScore);
}

/**
 * Return a full analysis report.
 */
function getFullAnalysis() {
  const agents = getDistinctAgents("-10 minutes");
  const reports = agents.map((name) => analyzeAgent(name));
  const anomalies = getAnomalies();
  const killRecs = getSmartKillRecommendations();
  return { reports, anomalies, killRecs, timestamp: new Date().toISOString() };
}

/**
 * Get distinct agent display names from recent process data.
 */
function getDistinctAgents(timeWindow) {
  const db = getDb();
  const rows = db.prepare(`
    SELECT DISTINCT name, parent_name, path FROM processes
    WHERE snapshot_time > datetime('now', ?)
  `).all(timeWindow);
  const names = new Set();
  for (const r of rows) {
    names.add(agentDisplayName(r.name, r.path));
  }
  return [...names];
}

/**
 * Get historical CPU and RAM data for an agent.
 * Returns points sorted by time for graphing.
 */
function getHistoricalData(agentName, minutes = 30) {
  const db = getDb();
  const lower = (agentName || "").toLowerCase();
  
  // Group by 10-second intervals to keep the graph smooth but responsive
  const rows = db.prepare(`
    SELECT 
      strftime('%Y-%m-%dT%H:%M:%S', snapshot_time) as time_key,
      SUM(cpu) as total_cpu,
      SUM(memory) as total_mem
    FROM processes
    WHERE (LOWER(name) LIKE ? OR LOWER(parent_name) LIKE ?)
      AND snapshot_time > datetime('now', ?)
    GROUP BY strftime('%Y-%m-%dT%H:%M:%S', (snapshot_time))
    ORDER BY snapshot_time ASC
  `).all(`%${lower}%`, `%${lower}%`, `-${minutes} minutes`);

  return rows.map(r => ({
    time: r.time_key,
    cpu: +(r.total_cpu || 0).toFixed(1),
    mem: +(r.total_mem || 0).toFixed(1)
  }));
}

/**
 * Get a tree structure of processes for an agent.
 */
function getProcessTree(agentName) {
  const db = getDb();
  const lower = (agentName || "").toLowerCase();
  
  const rows = db.prepare(`
    SELECT pid, name, cpu, memory, ppid, parent_name, command
    FROM processes
    WHERE (LOWER(name) LIKE ? OR LOWER(parent_name) LIKE ?)
      AND snapshot_time > datetime('now', '-3 minutes')
    ORDER BY snapshot_time DESC
  `).all(`%${lower}%`, `%${lower}%`);

  // Use a map to keep only the latest snapshot for each unique PID
  const uniquePids = new Map();
  for (const r of rows) {
    if (!uniquePids.has(r.pid)) uniquePids.set(r.pid, r);
  }
  
  const pids = [...uniquePids.values()];
  const tree = [];
  const map = new Map();

  pids.forEach(p => map.set(p.pid, { ...p, children: [] }));
  
  pids.forEach(p => {
    const node = map.get(p.pid);
    if (map.has(p.ppid) && p.pid !== p.ppid) {
      map.get(p.ppid).children.push(node);
    } else {
      tree.push(node);
    }
  });

  return tree;
}

const os = require("os");

/**
 * Get aggregated stats for the Analytics dashboard.
 */
function getHistoricalStats() {
  const db = getDb();
  
  // 1. Interventions Today
  const interventionsToday = db.prepare(`
    SELECT COUNT(*) as count 
    FROM interventions 
    WHERE date(timestamp) = date('now')
  `).get()?.count || 0;

  // 2. Most Resource-Hungry Agent
  const topAgent = db.prepare(`
    SELECT name, AVG(cpu) as avg_cpu, AVG(memory) as avg_mem
    FROM processes
    GROUP BY name
    ORDER BY avg_cpu DESC
    LIMIT 1
  `).get();

  const mostHungry = topAgent ? {
    displayName: agentDisplayName(topAgent.name),
    avgCpu: +topAgent.avg_cpu.toFixed(1),
    avgMem: +topAgent.avg_mem.toFixed(1)
  } : null;

  return { interventionsToday, mostHungry };
}

/**
 * Get system memory stats.
 */
function getSystemMemoryInfo() {
  const total = os.totalmem() / (1024 * 1024); // MB
  const free = os.freemem() / (1024 * 1024);   // MB
  return { total: +total.toFixed(0), free: +free.toFixed(0) };
}

function avg(arr) {
  if (arr.length === 0) return 0;
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

module.exports = { 
  analyzeAgent, getAnomalies, getSmartKillRecommendations, 
  getFullAnalysis, getHistoricalData, getProcessTree,
  getHistoricalStats, getSystemMemoryInfo
};
