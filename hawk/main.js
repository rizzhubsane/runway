const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain } = require("electron");
const path = require("path");
const {
  startMonitoring, getAgentProcesses, killProcess, resumeProcess,
  setGuardianEnabled, getGuardianEnabled, getInterventions, getStatusFlags,
  getCpuHistory
} = require("./monitor/processMonitor");
const { startFileMonitoring, getRecentFileEvents } = require("./monitor/fileMonitor");
const { closeDb } = require("./db/database");
const { askHawk } = require("./ai/queryEngine");
const { 
  getFullAnalysis, getAnomalies, getHistoricalStats, 
  getSystemMemoryInfo, getHistoricalData, getProcessTree 
} = require("./ai/analyzer");

let mainWindow;
let tray;
let stopMonitoring;
let stopFileMonitoring;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 700,
    title: "Hawk",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, "dist", "index.html"));

  mainWindow.on("close", (event) => {
    // Minimize to tray instead of closing
    event.preventDefault();
    mainWindow.hide();
  });
}

function createTray() {
  // Create a 16x16 tray icon (simple hawk-like icon)
  const iconSize = 16;
  const canvas = nativeImage.createEmpty();

  // Use a template image for macOS (small PNG inline)
  // We'll generate a simple icon programmatically
  const trayIcon = nativeImage.createFromBuffer(
    createTrayIconBuffer(),
    { width: iconSize, height: iconSize }
  );
  trayIcon.setTemplateImage(true);

  tray = new Tray(trayIcon);
  tray.setToolTip("Hawk");

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "Show Hawk",
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    { type: "separator" },
    {
      label: "Quit Hawk",
      click: () => {
        mainWindow.removeAllListeners("close");
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  tray.on("click", () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.focus();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  });
}

/**
 * Create a simple 16x16 RGBA buffer for the tray icon.
 * Draws a basic "H" letter as placeholder.
 */
function createTrayIconBuffer() {
  const size = 16;
  const buf = Buffer.alloc(size * size * 4, 0);

  function setPixel(x, y, r, g, b, a) {
    if (x < 0 || x >= size || y < 0 || y >= size) return;
    const offset = (y * size + x) * 4;
    buf[offset] = r;
    buf[offset + 1] = g;
    buf[offset + 2] = b;
    buf[offset + 3] = a;
  }

  // Draw "H" shape for Hawk
  for (let y = 2; y < 14; y++) {
    // Left vertical bar
    setPixel(4, y, 0, 0, 0, 255);
    setPixel(5, y, 0, 0, 0, 255);
    // Right vertical bar
    setPixel(10, y, 0, 0, 0, 255);
    setPixel(11, y, 0, 0, 0, 255);
  }
  // Horizontal bar
  for (let x = 4; x <= 11; x++) {
    setPixel(x, 7, 0, 0, 0, 255);
    setPixel(x, 8, 0, 0, 0, 255);
  }

  return buf;
}

app.whenReady().then(() => {
  createTray();
  createWindow();

  ipcMain.handle("get-agent-processes", () => getAgentProcesses());
  ipcMain.handle("kill-process", (_e, pid) => killProcess(pid));
  ipcMain.handle("resume-process", (_e, pid) => resumeProcess(pid));
  ipcMain.handle("set-auto-kill", (_e, val) => setGuardianEnabled(val));
  ipcMain.handle("get-auto-kill", () => getGuardianEnabled());
  ipcMain.handle("get-interventions", (_e, limit) => getInterventions(limit));
  ipcMain.handle("get-status-flags", () => getStatusFlags());
  ipcMain.handle("get-recent-file-events", () => getRecentFileEvents());
  ipcMain.handle("get-cpu-history", () => getCpuHistory());
  ipcMain.handle("get-analytics-stats", () => getHistoricalStats());
  ipcMain.handle("get-system-memory", () => getSystemMemoryInfo());
  ipcMain.handle("ask-hawk", async (_e, question) => askHawk(question));
  ipcMain.handle("get-analysis", () => getFullAnalysis());
  ipcMain.handle("get-anomalies", () => getAnomalies());
  ipcMain.handle("get-historical-data", (_e, agent, mins) => getHistoricalData(agent, mins));
  ipcMain.handle("get-process-tree", (_e, agent) => getProcessTree(agent));

  stopMonitoring = startMonitoring();
  stopFileMonitoring = startFileMonitoring();
});

app.on("before-quit", () => {
  if (stopMonitoring) stopMonitoring();
  if (stopFileMonitoring) stopFileMonitoring();
  closeDb();
});

app.on("window-all-closed", () => {
  // On macOS, keep running in the tray
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (mainWindow) {
    mainWindow.show();
  }
});

