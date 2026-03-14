import React, { useState, useEffect } from "react";

/**
 * Real-time CPU Line Chart (SVG)
 */
function LiveCpuChart({ name, samples, interventions }) {
  const width = 300;
  const height = 120;
  const maxPoints = 20; // 60s / 3s poll = 20 points
  
  // Normalize data for SVG
  const padSamples = Array(maxPoints).fill(0).concat(samples.map(s => s.cpu)).slice(-maxPoints);
  
  const points = padSamples.map((cpu, i) => {
    const x = (i / (maxPoints - 1)) * width;
    const y = height - (cpu / 100) * height;
    return `${x},${y}`;
  }).join(" ");

  const getColor = (cpu) => {
    if (cpu >= 75) return "#ef4444"; // Red
    if (cpu >= 60) return "#f59e0b"; // Yellow
    return "#10b981"; // Green
  };

  const currentCpu = padSamples[padSamples.length - 1] || 0;
  const lineColor = getColor(currentCpu);

  return (
    <div className="bg-[#1e293b] rounded-xl border border-white/5 p-4 shadow-lg overflow-hidden relative">
      <div className="flex justify-between items-center mb-4">
        <h4 className="text-sm font-bold text-slate-200 truncate pr-4">{name}</h4>
        <div className="flex flex-col items-end">
          <span className={`text-lg font-mono font-black ${lineColor}`}>{currentCpu.toFixed(1)}%</span>
          <span className="text-[8px] text-slate-500 uppercase tracking-widest font-bold">Real-time CPU</span>
        </div>
      </div>
      
      <div className="relative h-[120px] w-full bg-slate-900/50 rounded-lg border border-white/5 overflow-hidden">
        {/* Background Grids */}
        <div className="absolute inset-0 flex flex-col justify-between opacity-10 pointer-events-none p-1">
          <div className="border-t border-white w-full h-0" />
          <div className="border-t border-dashed border-white w-full h-0" />
          <div className="border-t border-white w-full h-0" />
        </div>

        <svg viewBox={`0 0 ${width} ${height}`} className="absolute inset-0 h-full w-full preserve-3d">
          {/* Main Line */}
          <polyline
            fill="none"
            stroke={lineColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={points}
            className="transition-all duration-1000 ease-linear"
          />
          
          {/* Intervention Markers */}
          {interventions.map((iv, idx) => {
            // Find relative X by timestamp (this is a simplification for the mvp)
            const timeDiff = Date.now() - new Date(iv.timestamp).getTime();
            const xPercent = 1 - (timeDiff / 60000);
            if (xPercent < 0 || xPercent > 1) return null;
            const x = xPercent * width;
            
            return (
              <g key={iv.id || idx}>
                <line x1={x} y1="0" x2={x} y2={height} stroke="white" strokeWidth="1" strokeDasharray="4,2" opacity="0.4" />
                <text x={x + 2} y="15" fill="white" fontSize="8" fontWeight="bold" opacity="0.8">
                  {iv.type === 'throttle' ? "⚡ Throttled" : "⏸ Suspended"}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/**
 * Historical/Status Card
 */
function StatCard({ title, value, sub, accentColor = "text-sky-400" }) {
  return (
    <div className="bg-[#1e293b] rounded-xl border border-white/5 p-6 shadow-xl flex flex-col gap-2">
      <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest">{title}</h3>
      <div className={`text-3xl font-black ${accentColor}`}>{value}</div>
      <p className="text-xs text-slate-500 font-medium leading-tight">{sub}</p>
    </div>
  );
}

export default function AnalyticsTab() {
  const [liveData, setLiveData] = useState({});
  const [historyStats, setHistoryStats] = useState({ interventionsToday: 0, mostHungry: null });
  const [sysMem, setSysMem] = useState({ total: 0, free: 0 });
  const [interventions, setInterventions] = useState([]);
  const [activeAgents, setActiveAgents] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [cpuHist, stats, mem, ivs, procs] = await Promise.all([
          window.hawk.getCpuHistory(),
          window.hawk.getAnalyticsStats(),
          window.hawk.getSystemMemory(),
          window.hawk.getInterventions(20),
          window.hawk.getAgentProcesses()
        ]);

        setLiveData(cpuHist || {});
        setHistoryStats(stats || { interventionsToday: 0, mostHungry: null });
        setSysMem(mem || { total: 0, free: 0 });
        setInterventions(ivs || []);
        setActiveAgents(procs || []);
      } catch (err) {
        console.error("Analytics fetch error:", err);
      }
    };

    fetchData();
    const id = setInterval(fetchData, 3000);
    return () => clearInterval(id);
  }, []);

  // Group processes by Display Name for the live charts
  const agentChartData = [];
  const uniqueNames = [...new Set(activeAgents.map(p => p.displayName))];
  
  uniqueNames.forEach(name => {
    // Find all PIDs for this name
    const pids = activeAgents.filter(p => p.displayName === name).map(p => p.pid);
    // Combine their latest history
    let combinedSamples = [];
    pids.forEach(pid => {
      if (liveData[pid]) combinedSamples = liveData[pid]; 
    });
    
    // Get interventions for these PIDs
    const agentIvs = interventions.filter(iv => pids.includes(iv.pid));

    agentChartData.push({ name, samples: combinedSamples, interventions: agentIvs });
  });

  const totalAiRam = activeAgents.reduce((sum, p) => sum + p.memMB, 0);
  const ramPercent = sysMem.total > 0 ? ((totalAiRam / sysMem.total) * 100).toFixed(1) : 0;

  return (
    <div className="flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      
      {/* SECTION 1: LIVE PERFORMANCE */}
      <div>
        <div className="flex items-center gap-3 mb-6">
          <div className="h-6 w-1 bg-emerald-500 rounded-full" />
          <h2 className="text-lg font-black text-white uppercase tracking-tighter italic">Live Performance</h2>
          <span className="text-[10px] text-slate-500 font-mono bg-slate-900 px-2 py-0.5 rounded border border-white/5">TYPE A • 60s Rolling</span>
        </div>

        {agentChartData.length === 0 ? (
          <div className="bg-slate-900/40 border-2 border-dashed border-slate-800 rounded-2xl p-12 text-center">
            <div className="text-4xl mb-4">🟢</div>
            <p className="text-lg font-bold text-slate-400">No agents running — your machine is clean</p>
            <p className="text-xs text-slate-600 font-medium">Any AI processes detected will appear here automatically.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {agentChartData.map((data, idx) => (
              <LiveCpuChart 
                key={data.name || idx} 
                name={data.name} 
                samples={data.samples} 
                interventions={data.interventions}
              />
            ))}
          </div>
        )}
      </div>

      {/* SECTION 2: HISTORICAL IMPACT */}
      <div>
        <div className="flex items-center gap-3 mb-6">
          <div className="h-6 w-1 bg-blue-500 rounded-full" />
          <h2 className="text-lg font-black text-white uppercase tracking-tighter italic">Historical Impact</h2>
          <span className="text-[10px] text-slate-500 font-mono bg-slate-900 px-2 py-0.5 rounded border border-white/5">TYPE B • SQLite Aggregated</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatCard 
            title="Interventions Today"
            value={historyStats.interventionsToday}
            sub="Times Hawk protected your machine from resource exhaustion today"
            accentColor="text-emerald-400"
          />
          
          <StatCard 
            title="Most Resource-Hungry Agent"
            value={historyStats.mostHungry ? historyStats.mostHungry.displayName : "None"}
            sub={historyStats.mostHungry ? `Averaging ${historyStats.mostHungry.avgCpu}% CPU and ${historyStats.mostHungry.avgMem} MB RAM per session` : "No historical data recorded yet"}
            accentColor="text-orange-400"
          />

          <StatCard 
            title="Total AI RAM Footprint"
            value={`${totalAiRam.toFixed(0)} MB`}
            sub={`${ramPercent}% of your machine currently consumed by AI agents (${sysMem.total} MB total)`}
            accentColor="text-blue-400"
          />
        </div>
      </div>

    </div>
  );
}
