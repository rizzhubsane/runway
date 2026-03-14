const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("hawk", {
  getAgentProcesses: () => ipcRenderer.invoke("get-agent-processes"),
  killProcess: (pid) => ipcRenderer.invoke("kill-process", pid),
  resumeProcess: (pid) => ipcRenderer.invoke("resume-process", pid),
  setAutoKill: (val) => ipcRenderer.invoke("set-auto-kill", val),
  getAutoKill: () => ipcRenderer.invoke("get-auto-kill"),
  getInterventions: (limit) => ipcRenderer.invoke("get-interventions", limit),
  getStatusFlags: () => ipcRenderer.invoke("get-status-flags"),
  askHawk: (question) => ipcRenderer.invoke("ask-hawk", question),
  getAnalysis: () => ipcRenderer.invoke("get-analysis"),
  getAnomalies: () => ipcRenderer.invoke("get-anomalies"),
  getHistoricalData: (agent, mins) => ipcRenderer.invoke("get-historical-data", agent, mins),
  getProcessTree: (agent) => ipcRenderer.invoke("get-process-tree", agent),
  getRecentFileEvents: () => ipcRenderer.invoke("get-recent-file-events"),
  getCpuHistory: () => ipcRenderer.invoke("get-cpu-history"),
  getAnalyticsStats: () => ipcRenderer.invoke("get-analytics-stats"),
  getSystemMemory: () => ipcRenderer.invoke("get-system-memory"),
});
