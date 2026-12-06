import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Cpu, Code2, Activity, GitBranch, ArrowLeft } from "lucide-react";
import { fetchBenchmarks, fetchHealth, runAnalysis, runWhatIf } from "./api";
import HomePage from "./components/HomePage";
import ConfigPanel from "./components/ConfigPanel";
import SummaryCards from "./components/SummaryCards";
import AnnotatedCodeView from "./components/AnnotatedCodeView";
import CacheVisualizer from "./components/CacheVisualizer";
import BranchView from "./components/BranchView";

const DEFAULT_CODE = `#include <vector>
#include <iostream>

int main() {
    const int N = 64;
    std::vector<double> A(N * N, 1.5);
    std::vector<double> B(N * N, 2.0);
    std::vector<double> C(N * N, 0.0);

    for (int i = 0; i < N; ++i) {
        for (int j = 0; j < N; ++j) {
            double sum = 0.0;
            for (int k = 0; k < N; ++k) {
                sum += A[i * N + k] * B[k * N + j];
            }
            C[i * N + j] = sum;
        }
    }
    std::cout << "C[0]=" << C[0] << "\\n";
    return 0;
}`;

const DEFAULT_CONFIG = {
  l1d_size: 32768,
  l1d_assoc: 8,
  l1d_block: 64,
  l1i_size: 32768,
  l1i_assoc: 8,
  l2_size: 262144,
  l2_assoc: 8,
  l3_size: 2097152,
  l3_assoc: 16,
  policy: "lru",
  dtlb_entries: 64,
  itlb_entries: 64,
  bp: "gshare",
  bp_size: 4096,
  max_ins: 1500000,
};

export default function App() {
  const [view, setView] = useState("home");
  const [health, setHealth] = useState(null);
  const [benchmarks, setBenchmarks] = useState([]);
  const [selectedBench, setSelectedBench] = useState("custom");
  const [code, setCode] = useState(DEFAULT_CODE);
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("source");
  const [activeLine, setActiveLine] = useState(null);
  const [jumpToLine, setJumpToLine] = useState(null);

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch(() => setHealth({ status: "offline" }));
    fetchBenchmarks()
      .then((d) => setBenchmarks(d.benchmarks || []))
      .catch(() => {});
  }, []);

  const handleBenchChange = (id) => {
    setSelectedBench(id);
    const found = benchmarks.find((b) => b.id === id);
    if (found) setCode(found.code);
  };

  const openBenchmarkInAnalyzer = (id) => {
    handleBenchChange(id);
    setResult(null);
    setError("");
    setView("analyzer");
  };

  const handleRun = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await runAnalysis(code, config);
      setResult(data);
    } catch (err) {
      setError(err.message || "Analysis failed");
    } finally {
      setLoading(false);
    }
  };

  const handleWhatIf = async () => {
    if (!result?.trace_id) return;
    setLoading(true);
    setError("");
    try {
      const data = await runWhatIf(result.trace_id, config);
      setResult((prev) => ({ ...prev, ...data }));
    } catch (err) {
      setError(err.message || "What-If failed");
    } finally {
      setLoading(false);
    }
  };

  if (view === "home") {
    return (
      <HomePage
        health={health}
        onLaunch={() => setView("analyzer")}
        onSelectBenchmark={openBenchmarkInAnalyzer}
      />
    );
  }

  const ready = health?.status === "ok" && health?.pin_ready;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button className="btn" onClick={() => setView("home")}>
            <ArrowLeft size={14} /> Home
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Cpu size={18} color="#38bdf8" />
            <strong style={{ fontSize: "0.95rem" }}>memprof Analyzer</strong>
          </div>
        </div>

        <span className="status-dot">
          <span className={`dot ${ready ? "ok" : "err"}`} />
          {ready ? "Pin + Simulator Ready" : "Backend Offline"}
        </span>
      </header>

      <div className="grid-main">
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="card">
            <h2>
              <Code2 size={16} /> C / C++ Source Input
            </h2>
            <div className="field" style={{ marginBottom: 10 }}>
              <label>Benchmark Preset</label>
              <select
                value={selectedBench}
                onChange={(e) => handleBenchChange(e.target.value)}
              >
                <option value="custom">Custom Code</option>
                {benchmarks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              className="code-input"
              value={code}
              onChange={(e) => {
                setSelectedBench("custom");
                setCode(e.target.value);
              }}
              spellCheck={false}
            />
          </div>

          <ConfigPanel
            config={config}
            onChange={setConfig}
            onRun={handleRun}
            onWhatIf={handleWhatIf}
            loading={loading}
            hasTrace={Boolean(result?.trace_id)}
          />
        </div>

        <div>
          {error && (
            <div
              className="card"
              style={{
                borderColor: "rgba(239,68,68,0.5)",
                color: "#fca5a5",
                marginBottom: 16,
                whiteSpace: "pre-wrap",
                fontSize: "0.85rem",
              }}
            >
              {error}
            </div>
          )}

          {!result ? (
            <div className="card" style={{ padding: 36, textAlign: "center" }}>
              <Activity size={28} color="#71717a" />
              <h2 style={{ justifyContent: "center", marginTop: 12 }}>
                No Trace Loaded
              </h2>
              <p style={{ color: "#a1a1aa", maxWidth: 480, margin: "8px auto", fontSize: "0.88rem" }}>
                Configure your cache, TLB, and branch predictor on the left, then click{" "}
                <strong>Compile &amp; Analyze</strong> to generate line-by-line profiling data.
              </p>
            </div>
          ) : (
            <>
              <SummaryCards summary={result.summary} />

              <div className="tabs">
                <button
                  className={`tab ${tab === "source" ? "active" : ""}`}
                  onClick={() => setTab("source")}
                >
                  <Code2 size={14} style={{ verticalAlign: "middle" }} /> Exact
                  Source Lines
                </button>
                <button
                  className={`tab ${tab === "cache" ? "active" : ""}`}
                  onClick={() => setTab("cache")}
                >
                  <Activity size={14} style={{ verticalAlign: "middle" }} />{" "}
                  Visual Cache &amp; Memory
                </button>
                <button
                  className={`tab ${tab === "branch" ? "active" : ""}`}
                  onClick={() => setTab("branch")}
                >
                  <GitBranch size={14} style={{ verticalAlign: "middle" }} />{" "}
                  Branching &amp; Hotspots
                </button>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={tab}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                >
                  {tab === "source" && (
                    <AnnotatedCodeView
                      code={code}
                      lineStats={result.line_stats}
                      activeLine={activeLine}
                      onSelectLine={(lineNo) => {
                        setActiveLine(lineNo);
                        setJumpToLine({ line: lineNo, ts: Date.now() });
                        setTab("cache");
                      }}
                    />
                  )}
                  {tab === "cache" && (
                    <CacheVisualizer
                      l1dSets={result.l1d_sets}
                      l1dSetMisses={result.l1d_set_misses}
                      visualEvents={result.visual_events}
                      caches={result.summary?.caches}
                      config={config}
                      jumpToLine={jumpToLine}
                      onActiveLineChange={setActiveLine}
                    />
                  )}
                  {tab === "branch" && (
                    <BranchView
                      branch={result.summary.branch}
                      hotspots={result.hotspots}
                      lineStats={result.line_stats}
                      config={config}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
