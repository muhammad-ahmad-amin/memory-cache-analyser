import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Code2, Activity, GitBranch } from "lucide-react";
import { fetchBenchmarks, fetchHealth, runAnalysis, runWhatIf } from "./api";
import HomePage from "./components/HomePage";
import useViewNavigation from "./useViewNavigation";
import Masthead from "./components/landing/Masthead";
import { bundledPresets, mergePresets } from "./benchmarkPresets";
import "./workspace.css";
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
  useViewNavigation(view);
  const [health, setHealth] = useState(null);
  const [benchmarks, setBenchmarks] = useState(bundledPresets);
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
      .then((d) => setBenchmarks(mergePresets(d.benchmarks || [])))
      .catch(() => {});
  }, []);

  const sourceRevision = React.useRef(0);
  const handleBenchChange = (id) => {
    sourceRevision.current++;
    setLoading(false);
    const found = benchmarks.find((b) => b.id === id);
    setSelectedBench(found ? id : "custom");
    if (found) setCode(found.code);
    setResult(null);
    setTab("source");
    setActiveLine(null);
    setJumpToLine(null);
    setError("");
    if (!found && id !== "custom") {
      setCode("");
      setError(
        "This benchmark source is unavailable. Paste its C++ source to run it.",
      );
    }
  };

  const openBenchmarkInAnalyzer = (id) => {
    handleBenchChange(id);
    setView("analyzer");
  };

  async function submitTrace(replay) {
    const revision = sourceRevision.current;
    setLoading(true);
    setError("");
    try {
      const data = replay
        ? await runWhatIf(result.trace_id, config)
        : await runAnalysis(code, config);
      if (revision === sourceRevision.current)
        setResult((prev) => (replay ? { ...prev, ...data } : data));
    } catch (err) {
      if (revision === sourceRevision.current)
        setError(err.message || "Analysis failed");
    } finally {
      if (revision === sourceRevision.current) setLoading(false);
    }
  }
  if (view === "home") {
    return (
      <HomePage
        onLaunch={() => setView("analyzer")}
        onSelectBenchmark={openBenchmarkInAnalyzer}
      />
    );
  }

  const ready =
    health?.status === "ok" && health.pin_ready && health.simulator_ready;
  const status = !health
    ? "Checking backend"
    : ready
      ? "Pin and simulator ready"
      : health.status === "ok"
        ? "Profiling tools unavailable"
        : "Backend offline";
  return (
    <>
      <div className="memprof workspace-mast">
        <div className="wrap">
          <Masthead onHome={() => setView("home")} />
        </div>
      </div>
      <main className="app-shell live-workspace">
        <header className="workspace-heading">
          <h1 tabIndex={-1}>Trace workspace</h1>
          <span className="status-dot" role="status">
            <span className={"dot " + (ready ? "ok" : health ? "err" : "")} />
            {status}
          </span>
        </header>

        <div className="grid-main">
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div className="card">
              <h2>
                <Code2 size={16} /> C / C++ Source Input
              </h2>
              <div className="field" style={{ marginBottom: 10 }}>
                <label htmlFor="live-benchmark">Benchmark preset</label>
                <select
                  id="live-benchmark"
                  value={selectedBench}
                  disabled={loading}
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
                aria-label="C or C++ source"
                readOnly={loading}
                value={code}
                onChange={(e) => {
                  handleBenchChange("custom");
                  setCode(e.target.value);
                }}
                spellCheck={false}
              />
            </div>

            <ConfigPanel
              config={config}
              onChange={setConfig}
              onRun={() => submitTrace(false)}
              onWhatIf={() => submitTrace(true)}
              loading={loading}
              hasTrace={Boolean(result?.trace_id)}
            />
          </div>

          <div>
            {error && (
              <div className="card workspace-error" role="alert">
                {error}
              </div>
            )}

            {!result ? (
              <div className="card workspace-empty">
                <Activity size={28} aria-hidden="true" />
                <h2>Run your first trace</h2>
                <p>
                  Choose a benchmark or paste C++ source, set the cache and
                  branch predictor, then select{" "}
                  <strong>Compile &amp; Analyze</strong> to see the results
                  here.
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
                    <Code2 size={14} style={{ verticalAlign: "middle" }} />{" "}
                    Exact Source Lines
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
      </main>
    </>
  );
}
