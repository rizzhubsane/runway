import React, { useState, useEffect } from "react";
import { 
  cpuColor, StatusDot, TabBar, StatPill, ProcessTable, FileTable, 
  HawkGuardianToggle, AlertFeed
} from "./components";
import InsightsTab from "./InsightsTab";
import AnalyticsTab from "./AnalyticsTab";

function HeaderBar({ processes, guardian, onToggleGuardian }) {
  const totalCpu = processes.reduce((sum, p) => sum + p.cpu, 0).toFixed(1);
  const totalMem = processes.reduce((sum, p) => sum + p.memMB, 0).toFixed(0);

  return (
    <header className="flex items-center justify-between px-6 py-4 bg-slate-900 border-b border-white/5 shadow-xl">
      <div className="flex items-center gap-4">
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black tracking-tighter text-white uppercase italic">Hawk</h1>
            <StatusDot />
          </div>
          <span className="text-[10px] text-slate-500 font-mono tracking-widest uppercase">Agent Sentinel</span>
        </div>
        <div className="h-8 w-[1px] bg-white/10 mx-2" />
        <div className="flex gap-4">
          <StatPill label="Global CPU" value={totalCpu} unit="%" color={cpuColor(parseFloat(totalCpu))} />
          <StatPill label="Global RAM" value={totalMem} unit=" MB" color="text-blue-400" />
        </div>
      </div>
      <HawkGuardianToggle enabled={guardian} onToggle={onToggleGuardian} />
    </header>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState("processes");
  const [processes, setProcesses] = useState([]);
  const [fileEvents, setFileEvents] = useState([]);
  const [guardian, setGuardian] = useState(true);
  const [interventions, setInterventions] = useState([]);
  const [statusFlags, setStatusFlags] = useState({});

  useEffect(() => {
    refreshData();
    const id = setInterval(refreshData, 3000);
    return () => clearInterval(id);
  }, []);

  const refreshData = async () => {
    try {
      const snap = await window.hawk.getAgentProcesses();
      setProcesses(snap || []);
      
      const g = await window.hawk.getAutoKill();
      setGuardian(g);

      const iv = await window.hawk.getInterventions(10);
      setInterventions(iv || []);

      const sf = await window.hawk.getStatusFlags();
      setStatusFlags(sf || {});

      const files = await window.hawk.getRecentFileEvents();
      setFileEvents(files || []);
    } catch (err) {
      console.error("[Hawk App] refresh error:", err);
    }
  };

  const handleKill = async (pid) => {
    const res = await window.hawk.killProcess(pid);
    if (res.success) refreshData();
  };

  const handleResume = async (pid) => {
    const res = await window.hawk.resumeProcess(pid);
    if (res.success) refreshData();
  };

  const toggleGuardian = async (val) => {
    const res = await window.hawk.setAutoKill(val);
    setGuardian(res);
  };

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-300 font-sans selection:bg-emerald-500/30">
      <HeaderBar 
        processes={processes} 
        guardian={guardian} 
        onToggleGuardian={toggleGuardian} 
      />
      
      <TabBar activeTab={activeTab} onTabChange={setActiveTab} />

      <main className="flex-1 p-6 overflow-auto scrollbar-hide">
        {activeTab === "processes" && (
          <div className="flex flex-col gap-2">
            <ProcessTable 
              processes={processes} 
              statusFlags={statusFlags}
              onKill={handleKill} 
              onResume={handleResume}
            />
            <AlertFeed alerts={interventions} />
          </div>
        )}
        
        {activeTab === "files" && (
          <FileTable events={fileEvents} />
        )}

        {activeTab === "insights" && <InsightsTab />}
        {activeTab === "analytics" && <AnalyticsTab />}
      </main>

      <footer className="px-6 py-2 text-[11px] text-slate-600 border-t border-slate-800/50 font-mono flex justify-between">
        <span>Polling every 3s • Guardian Mode: {guardian ? "PROTECTING" : "MONITOR ONLY"}</span>
        <span>Agents Tracked: 40+ Registry Active</span>
      </footer>
    </div>
  );
}
