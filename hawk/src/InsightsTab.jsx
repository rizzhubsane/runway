import React, { useState, useEffect, useRef } from "react";

function severityColor(severity) {
  if (severity === "critical") return "border-red-500/40 bg-red-500/5";
  if (severity === "warning") return "border-yellow-500/40 bg-yellow-500/5";
  return "border-sky-500/40 bg-sky-500/5";
}

function severityBadge(severity) {
  const colors = { critical: "bg-red-500/20 text-red-400", warning: "bg-yellow-500/20 text-yellow-400", info: "bg-sky-500/20 text-sky-400" };
  return colors[severity] || colors.info;
}

function scoreColor(score) {
  if (score > 75) return "text-red-400";
  if (score > 50) return "text-yellow-400";
  if (score > 20) return "text-sky-400";
  return "text-emerald-400";
}

function scoreBarColor(score) {
  if (score > 75) return "bg-red-500";
  if (score > 50) return "bg-yellow-500";
  if (score > 20) return "bg-sky-500";
  return "bg-emerald-500";
}

function ThreatScoreCard({ report }) {
  return (
    <div className="bg-slate-800/40 border border-slate-700/50 rounded-lg p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-white font-semibold">{report.agent}</span>
        <span className={`font-mono text-2xl font-bold ${scoreColor(report.threatScore)}`}>
          {report.threatScore}
        </span>
      </div>
      <div className="w-full bg-slate-700/50 rounded-full h-2">
        <div className={`h-2 rounded-full transition-all ${scoreBarColor(report.threatScore)}`} style={{ width: `${report.threatScore}%` }} />
      </div>
      <p className="text-xs text-slate-400">{report.verdict}</p>
      {report.anomalies.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1">
          {report.anomalies.map((a, i) => (
            <span key={i} className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${severityBadge(a.severity)}`}>
              {a.message}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function AnomalyCard({ anomaly }) {
  return (
    <div className={`border rounded-lg px-4 py-3 flex items-start gap-3 ${severityColor(anomaly.severity)}`}>
      <span className="text-lg">{anomaly.severity === "critical" ? "🔴" : anomaly.severity === "warning" ? "🟡" : "🔵"}</span>
      <div>
        <p className="text-sm text-white font-medium">{anomaly.agent}</p>
        <p className="text-xs text-slate-400 mt-0.5">{anomaly.message}</p>
      </div>
      <span className={`ml-auto font-mono text-xs ${scoreColor(anomaly.threatScore)}`}>{anomaly.threatScore}/100</span>
    </div>
  );
}

function ChatMessage({ msg }) {
  const isUser = msg.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[80%] rounded-lg px-4 py-2.5 text-sm ${
        isUser ? "bg-emerald-600/20 text-emerald-200 border border-emerald-500/20" : "bg-slate-800/80 text-slate-300 border border-slate-700/50"
      }`}>
        <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed">{msg.text}</pre>
      </div>
    </div>
  );
}

export default function InsightsTab() {
  const [analysis, setAnalysis] = useState(null);
  const [chatHistory, setChatHistory] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef(null);

  useEffect(() => {
    loadAnalysis();
    const id = setInterval(loadAnalysis, 5000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory]);

  async function loadAnalysis() {
    try {
      const data = await window.hawk.getAnalysis();
      setAnalysis(data);
    } catch (err) {
      console.error("[Hawk AI] analysis error:", err);
    }
  }

  async function handleAsk(e) {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;
    setInput("");
    setChatHistory((prev) => [...prev, { role: "user", text: q }]);
    setLoading(true);
    try {
      const result = await window.hawk.askHawk(q);
      setChatHistory((prev) => [...prev, { role: "hawk", text: result.answer }]);
    } catch (err) {
      setChatHistory((prev) => [...prev, { role: "hawk", text: "Error: " + err.message }]);
    }
    setLoading(false);
  }

  const reports = analysis?.reports || [];
  const anomalies = analysis?.anomalies || [];
  const killRecs = analysis?.killRecs || [];

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex-1 overflow-auto px-6 py-4 flex flex-col gap-5">

        {/* Threat Scores */}
        <section>
          <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3 font-medium">Agent Threat Scores</h2>
          {reports.length === 0 ? (
            <p className="text-slate-600 text-sm">No agent data available yet. Monitoring...</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {reports.map((r) => <ThreatScoreCard key={r.agent} report={r} />)}
            </div>
          )}
        </section>

        {/* Anomalies */}
        <section>
          <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3 font-medium">Live Anomalies</h2>
          {anomalies.length === 0 ? (
            <div className="flex items-center gap-2 text-emerald-500/70 text-sm">
              <span>✅</span> All clear — no anomalies detected.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {anomalies.map((a, i) => <AnomalyCard key={i} anomaly={a} />)}
            </div>
          )}
        </section>

        {/* Kill Recommendations */}
        {killRecs.length > 0 && (
          <section>
            <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3 font-medium">Kill Recommendations</h2>
            <div className="flex flex-col gap-2">
              {killRecs.map((r, i) => (
                <div key={i} className="border border-red-500/30 bg-red-500/5 rounded-lg px-4 py-3 flex items-center justify-between">
                  <div>
                    <span className="text-white font-medium text-sm">{r.agent}</span>
                    <span className={`ml-2 text-xs px-2 py-0.5 rounded ${r.confidence === "high" ? "bg-red-500/20 text-red-400" : "bg-yellow-500/20 text-yellow-400"}`}>
                      {r.confidence}
                    </span>
                    <p className="text-xs text-slate-400 mt-1">{r.reason}</p>
                  </div>
                  <span className={`font-mono text-lg font-bold ${scoreColor(r.threatScore)}`}>{r.threatScore}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Chat */}
        <section className="flex-1 flex flex-col min-h-[200px]">
          <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3 font-medium">Ask Hawk</h2>
          <div className="flex-1 flex flex-col gap-2 mb-3 overflow-auto max-h-[300px]">
            {chatHistory.length === 0 && (
              <p className="text-slate-600 text-xs">Ask anything: "What is Cursor doing?", "Show me anomalies", "Which agent uses the most CPU?"</p>
            )}
            {chatHistory.map((msg, i) => <ChatMessage key={i} msg={msg} />)}
            <div ref={chatEndRef} />
          </div>
          <form onSubmit={handleAsk} className="flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Hawk something..."
              className="flex-1 bg-slate-800/60 border border-slate-700/50 rounded-lg px-4 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-emerald-500/50 transition-colors"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2.5 bg-emerald-600/20 text-emerald-400 rounded-lg text-sm font-medium border border-emerald-500/20 hover:bg-emerald-600/30 transition-colors disabled:opacity-50"
            >
              {loading ? "..." : "Ask"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
