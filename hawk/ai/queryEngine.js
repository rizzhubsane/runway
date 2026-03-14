const { getDb } = require("../db/database");
const { groqChat } = require("./groqClient");
const { getFullAnalysis } = require("./analyzer");
const { getAgentProcesses } = require("../monitor/processMonitor");

const SYSTEM_PROMPT = `You are Hawk AI, the intelligence brain of a macOS system monitor called Hawk.
Hawk monitors AI coding agents (Cursor, Claude Code, Devin) running on the user's machine.
You track their processes (CPU, RAM, PIDs), file changes they make, and detect anomalies.

Your job is to answer questions about agent activity clearly and concisely.
Use the CONTEXT DATA provided below to answer. Be specific — cite PIDs, file names, CPU%, times.
If data is empty it means no activity was detected.
Keep answers short (under 200 words) and use markdown formatting.
If asked to kill something, recommend it but note you can't do it directly — the user can click Kill in the UI.`;

/**
 * Build a context string from current system state for the LLM.
 */
function buildContext() {
  const db = getDb();
  const procs = getAgentProcesses();
  const analysis = getFullAnalysis();

  const recentFiles = db.prepare(`
    SELECT event_type, file_path, timestamp, agent_name
    FROM file_events ORDER BY timestamp DESC LIMIT 20
  `).all();

  const procStats = db.prepare(`
    SELECT name, ROUND(AVG(cpu),1) as avg_cpu, ROUND(MAX(cpu),1) as peak_cpu,
           ROUND(AVG(memory),1) as avg_mem, COUNT(*) as snapshots
    FROM processes WHERE snapshot_time > datetime('now', '-10 minutes')
    GROUP BY name ORDER BY avg_cpu DESC LIMIT 10
  `).all();

  let ctx = "=== LIVE PROCESSES ===\n";
  if (procs.length === 0) {
    ctx += "No agent processes currently running.\n";
  } else {
    ctx += procs.map((p) =>
      `PID:${p.pid} ${p.name} CPU:${p.cpu}% RAM:${p.memMB}MB Parent:${p.parentName} Runtime:${p.runtime}`
    ).join("\n") + "\n";
  }

  ctx += "\n=== 10-MIN STATS ===\n";
  if (procStats.length > 0) {
    ctx += procStats.map((s) =>
      `${s.name}: avg_cpu=${s.avg_cpu}% peak_cpu=${s.peak_cpu}% avg_mem=${s.avg_mem}MB (${s.snapshots} snapshots)`
    ).join("\n") + "\n";
  } else {
    ctx += "No stats available.\n";
  }

  ctx += "\n=== RECENT FILE EVENTS (last 20) ===\n";
  if (recentFiles.length > 0) {
    ctx += recentFiles.map((f) => {
      const fname = f.file_path.split("/").pop();
      return `${f.timestamp} ${f.event_type} "${fname}" by ${f.agent_name || "unknown"}`;
    }).join("\n") + "\n";
  } else {
    ctx += "No file events recorded.\n";
  }

  ctx += "\n=== THREAT ANALYSIS ===\n";
  if (analysis.reports.length > 0) {
    ctx += analysis.reports.map((r) =>
      `${r.agent}: Score=${r.threatScore}/100 — ${r.verdict}`
    ).join("\n") + "\n";
  } else {
    ctx += "No threat data.\n";
  }

  if (analysis.anomalies.length > 0) {
    ctx += "\n=== ANOMALIES ===\n";
    ctx += analysis.anomalies.map((a) =>
      `[${a.severity}] ${a.agent}: ${a.message}`
    ).join("\n") + "\n";
  }

  return ctx;
}

/**
 * Ask Hawk a question using Groq LLM with full system context.
 * Returns { answer: string, data: null, type: "text" }.
 */
async function askHawk(question) {
  try {
    const context = buildContext();
    const fullSystem = SYSTEM_PROMPT + "\n\n--- CURRENT CONTEXT DATA ---\n" + context;
    console.log(`[Hawk AI] Asking Groq: "${question}"`);

    const answer = await groqChat(fullSystem, question);
    console.log(`[Hawk AI] Groq responded (${answer.length} chars)`);
    return { answer, data: null, type: "text" };
  } catch (err) {
    console.error("[Hawk AI] Groq error:", err.message);
    return {
      answer: `⚠️ AI error: ${err.message}\n\nFalling back to local analysis:\n\n${fallbackAnswer(question)}`,
      data: null, type: "text",
    };
  }
}

/**
 * Simple fallback if Groq is unavailable.
 */
function fallbackAnswer(question) {
  const procs = getAgentProcesses();
  if (procs.length === 0) return "No agent processes are currently running.";
  const lines = procs.slice(0, 5).map((p) =>
    `• ${p.name} (PID ${p.pid}) — ${p.cpu}% CPU, ${p.memMB} MB RAM`
  );
  return `**Active agents:**\n${lines.join("\n")}`;
}

module.exports = { askHawk };
