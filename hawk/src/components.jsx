import React from "react";

export function cpuColor(cpu) {
  if (cpu >= 70) return "text-red-400";
  if (cpu >= 30) return "text-yellow-400";
  return "text-emerald-400";
}

export function cpuBg(cpu) {
  if (cpu >= 70) return "bg-red-500/10";
  if (cpu >= 30) return "bg-yellow-500/10";
  return "bg-emerald-500/10";
}

export function eventColor(type) {
  if (type === "unlink" || type === "unlinkDir") return "text-red-400";
  if (type === "change") return "text-yellow-400";
  return "text-emerald-400";
}

export function eventBg(type) {
  if (type === "unlink" || type === "unlinkDir") return "bg-red-500/10";
  if (type === "change") return "bg-yellow-500/10";
  return "bg-emerald-500/10";
}

export function eventLabel(type) {
  const labels = {
    add: "Added",
    change: "Modified",
    unlink: "Deleted",
    addDir: "Dir Added",
    unlinkDir: "Dir Deleted",
  };
  return labels[type] || type;
}

export function agentLabel(name) {
  if (!name || name === "—") return "—";
  const lower = name.toLowerCase();
  const map = [
    ["cursor", "Cursor"], ["windsurf", "Windsurf"], ["code helper", "VS Code"],
    ["visual studio code", "VS Code"], ["intellij", "IntelliJ"], ["idea", "IntelliJ"],
    ["pycharm", "PyCharm"], ["webstorm", "WebStorm"], ["eclipse", "Eclipse"],
    ["android studio", "Android Studio"], ["studio64", "Android Studio"],
    ["nvim", "Neovim"], ["neovim", "Neovim"], ["vim", "Vim"],
    ["sublime", "Sublime Text"], ["zed", "Zed"],
    ["copilot", "Copilot"], ["claude", "Claude"],
    ["amazon-q", "Amazon Q"], ["amazon q", "Amazon Q"],
    ["tabnine", "Tabnine"], ["gemini", "Gemini"], ["antigravity", "Antigravity"],
    ["aider", "Aider"], ["cline", "Cline"], ["codex", "Codex"],
    ["chatgpt", "ChatGPT"], ["qodo", "Qodo"],
    ["opendevin", "OpenDevin"], ["devin", "Devin"],
    ["continue", "Continue.dev"], ["replit", "Replit"],
    ["lovable", "Lovable"], ["roo", "Roo Code"],
    ["opencode", "OpenCode"], ["openclaw", "OpenClaw"],
    ["goose", "Goose"], ["kilo", "Kilo Code"],
    ["docker", "Docker"], ["github", "GitHub"], ["gitlab", "GitLab"],
    ["bitbucket", "Bitbucket"], ["builder", "Builder.io"],
    ["jetbrains", "JetBrains AI"], ["playcode", "PlayCode"],
  ];
  for (const [key, label] of map) {
    if (lower.includes(key)) return label;
  }
  return name;
}

export function HawkGuardianToggle({ enabled, onToggle }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Hawk Guardian</span>
      <button 
        onClick={() => onToggle(!enabled)}
        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors focus:outline-none ${enabled ? "bg-emerald-600" : "bg-slate-700"}`}
      >
        <span className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${enabled ? "translate-x-6" : "translate-x-1"}`} />
      </button>
      <span className={`text-[10px] font-bold ${enabled ? "text-emerald-400" : "text-slate-500"}`}>{enabled ? "ON" : "OFF"}</span>
    </div>
  );
}

export function AlertFeed({ alerts }) {
  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-lg overflow-hidden mt-6">
      <div className="px-4 py-2 border-b border-slate-800 bg-slate-900/80 flex justify-between items-center">
        <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Intervention Alerts</h3>
        <span className="text-[9px] text-slate-600 font-mono">Last 10 events</span>
      </div>
      <div className="divide-y divide-slate-800/30 max-h-[300px] overflow-auto">
        {alerts.length === 0 ? (
          <div className="p-4 text-center text-[11px] text-slate-600 italic">No interventions recorded. System stable.</div>
        ) : (
          alerts.map(a => (
            <div key={a.id} className="p-3 flex items-start gap-3 hover:bg-slate-800/20 transition-colors">
              <span className="text-[10px] text-slate-600 font-mono whitespace-nowrap mt-0.5">
                {new Date(a.timestamp).toLocaleTimeString([], { hour12: false })}
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className={`px-1.5 py-0.5 rounded-[4px] text-[8px] font-bold uppercase tracking-tighter ${
                    a.level === 1 ? "bg-yellow-500/10 text-yellow-500 border border-yellow-500/20" :
                    a.level === 2 ? "bg-orange-500/10 text-orange-500 border border-orange-500/20" :
                    a.level === 3 ? "bg-red-500/10 text-red-500 border border-red-500/20" :
                    "bg-slate-500/10 text-slate-500 border border-slate-500/20"
                  }`}>
                    {a.type}
                  </span>
                  <span className="text-[11px] font-bold text-slate-300 truncate">{a.agent_name}</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-tight">{a.message}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function StatusDot() {
  return (
    <span className="relative flex h-2.5 w-2.5">
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
    </span>
  );
}

export function StatPill({ label, value, unit, color }) {
  return (
    <div className="flex items-center gap-2 bg-slate-800/60 rounded-lg px-3 py-1.5">
      <span className="text-xs text-slate-500 uppercase tracking-wider">{label}</span>
      <span className={`font-mono text-sm font-semibold ${color}`}>
        {value}{unit}
      </span>
    </div>
  );
}

export function TabBar({ activeTab, onTabChange }) {
  const tabs = [
    { id: "processes", label: "Processes" },
    { id: "files", label: "File Activity" },
    { id: "insights", label: "🧠 AI Insights" },
    { id: "analytics", label: "📊 Analytics" },
  ];

  return (
    <div className="flex gap-1 px-6 pt-3">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
            activeTab === tab.id
              ? "bg-slate-800/80 text-white border-b-2 border-emerald-400"
              : "text-slate-500 hover:text-slate-300 hover:bg-slate-800/30"
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function ProcessRow({ proc, flags, onKill, onResume }) {
  const isThrottled = flags?.throttled;
  const isSuspended = flags?.suspended;

  return (
    <tr className={`border-b border-slate-800 hover:bg-white/[0.02] transition-colors ${isSuspended ? "opacity-60 grayscale-[0.5]" : ""}`}>
      <td className="px-4 py-2 font-mono text-[11px] text-slate-500">{proc.pid}</td>
      <td className="px-4 py-2">
        <div className="flex flex-col">
          <span className="text-[12px] font-bold text-slate-200">{proc.displayName}</span>
          <span className="text-[9px] text-slate-500 font-mono truncate max-w-[150px]">{proc.name}</span>
        </div>
      </td>
      <td className="px-4 py-2">
        <div className="flex flex-wrap gap-1">
          <StatPill label={`${proc.cpu}%`} color={cpuColor(proc.cpu)} />
          {isThrottled && <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-orange-500/10 text-orange-500 border border-orange-500/20">THROTTLED</span>}
          {isSuspended && <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-red-500/10 text-red-500 border border-red-500/20 animate-pulse">SUSPENDED</span>}
        </div>
      </td>
      <td className="px-4 py-2 font-mono text-[11px] text-slate-400">{proc.memMB} MB</td>
      <td className="px-4 py-2 font-mono text-[11px] text-slate-500">{proc.runtime}</td>
      <td className="px-4 py-2 text-right">
        <div className="flex justify-end gap-2">
          {isSuspended && (
            <button 
              onClick={() => onResume(proc.pid)}
              className="px-3 py-1 bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-400 text-[10px] font-bold rounded ring-1 ring-emerald-500/30 transition-all uppercase tracking-tighter"
            >
              Resume
            </button>
          )}
          <button 
            onClick={() => onKill(proc.pid)}
            className="px-3 py-1 bg-red-600/20 hover:bg-red-600/40 text-red-400 text-[10px] font-bold rounded ring-1 ring-red-500/30 transition-all uppercase tracking-tighter"
          >
            Kill
          </button>
        </div>
      </td>
    </tr>
  );
}

export function ProcessTable({ processes, statusFlags, onKill, onResume }) {
  return (
    <div className="bg-slate-900/40 border border-slate-800 rounded-lg overflow-hidden backdrop-blur-sm">
      <table className="w-full text-left">
        <thead>
          <tr className="bg-slate-950/50 text-slate-500 text-[9px] uppercase tracking-widest border-b border-slate-800">
            <th className="px-4 py-3 font-semibold">PID</th>
            <th className="px-4 py-3 font-semibold">Agent</th>
            <th className="px-4 py-3 font-semibold">CPU Load</th>
            <th className="px-4 py-3 font-semibold">Memory</th>
            <th className="px-4 py-3 font-semibold">Uptime</th>
            <th className="px-4 py-3 font-semibold text-right">Intervention</th>
          </tr>
        </thead>
        <tbody>
          {processes.map((proc) => (
            <ProcessRow 
              key={proc.pid} 
              proc={proc} 
              flags={statusFlags[proc.pid]}
              onKill={onKill} 
              onResume={onResume}
            />
          ))}
          {processes.length === 0 && (
            <tr>
              <td colSpan="6" className="px-4 py-12 text-center text-slate-600 italic text-[12px]">
                Waiting for agent processes to wake up...
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function FileEventRow({ event }) {
  return (
    <tr className="border-b border-slate-800/50 hover:bg-white/[0.01] transition-colors">
      <td className="px-4 py-2 font-mono text-[10px] text-slate-500">
        {new Date(event.timestamp).toLocaleTimeString([], { hour12: false })}
      </td>
      <td className="px-4 py-2">
        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${eventBg(event.event_type)} ${eventColor(event.event_type)}`}>
          {eventLabel(event.event_type)}
        </span>
      </td>
      <td className="px-4 py-2 font-mono text-[11px] text-slate-300 truncate max-w-[400px]" title={event.file_path}>
        {event.file_path}
      </td>
      <td className="px-4 py-2">
        <span className="text-[11px] font-bold text-slate-400">{event.agent_name || "—"}</span>
      </td>
    </tr>
  );
}

export function FileTable({ events }) {
  return (
    <div className="bg-slate-900/40 border border-slate-800 rounded-lg overflow-hidden backdrop-blur-sm">
      <table className="w-full text-left">
        <thead>
          <tr className="bg-slate-950/50 text-slate-500 text-[9px] uppercase tracking-widest border-b border-slate-800">
            <th className="px-4 py-3 font-semibold w-24">Time</th>
            <th className="px-4 py-3 font-semibold w-32">Event</th>
            <th className="px-4 py-3 font-semibold">File Path</th>
            <th className="px-4 py-3 font-semibold w-40">Agent</th>
          </tr>
        </thead>
        <tbody>
          {events.map((ev, idx) => (
            <FileEventRow key={ev.id || idx} event={ev} />
          ))}
          {events.length === 0 && (
            <tr>
              <td colSpan="4" className="px-4 py-12 text-center text-slate-600 italic text-[12px]">
                No file activity detected yet...
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
