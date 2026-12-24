import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Code2, Activity, GitBranch } from "lucide-react";
import { fetchBenchmarks, fetchHealth, runAnalysis, runWhatIf } from "./api";
import { findBranch } from "./playback";
import Example from "./components/Example";
import HomePage from "./components/HomePage";
import useViewNavigation from "./useViewNavigation";
import Masthead from "./components/landing/Masthead";
import { bundledPresets, mergePresets } from "./benchmarkPresets";
import "./workspace.css";
import ConfigPanel from "./components/ConfigPanel";
import SummaryCards from "./components/SummaryCards";
import RankedLines from "./components/RankedLines";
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
  const [runId, setRunId] = useState(0);
  const [position, setPosition] = useState(0);
  const statistics = React.useRef(null);
  const page = result?.playback;
  const step = position - (page?.offset || 0);
  const events = result?.visual_events || [];
  const activeLine = events[step]?.line;

  const seek = async (index) => {
    if (loading || index < 0 || index >= page.count) return;
    const revision = sourceRevision.current;
    const offset = Math.floor(index / page.page_size) * page.page_size;
    if (offset !== page.offset) {
      setLoading(true);
      setError("");
      try {
        const data = await runWhatIf(result.trace_id, result.config, offset);
        if (revision !== sourceRevision.current) return;
        setResult({ ...result, ...data });
      } catch (err) {
        if (revision === sourceRevision.current) setError(err.message);
        return false;
      } finally {
        if (revision === sourceRevision.current) setLoading(false);
      }
    }
    setPosition(index);
    return true;
  };

  useEffect(() => {
    fetchHealth()
      .then(setHealth)
      .catch(() => setHealth({ status: "offline" }));
    fetchBenchmarks()
      .then((d) => setBenchmarks(mergePresets(d.benchmarks || [])))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (tab !== "cache" || !result) return;
    const timer = setTimeout(() => {
      document
        .querySelector(".live-workspace .tabs")
        ?.scrollIntoView({ block: "start" });
    }, 250);
    return () => clearTimeout(timer);
  }, [tab, runId]);

  const sourceRevision = React.useRef(0);
  const exampleLine = React.useRef(null);
  const handleBenchChange = (id) => {
    sourceRevision.current++;
    exampleLine.current = null;
    setLoading(false);
    const found = benchmarks.find((b) => b.id === id);
    setSelectedBench(found ? id : "custom");
    if (found) setCode(found.code);
    setResult(null);
    setTab("source");
    setPosition(0);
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
      if (revision === sourceRevision.current) {
        const start = data.visual_events.findIndex(
          (e) =>
            exampleLine.current !== null &&
            e.line === exampleLine.current &&
            e.kind === "READ",
        );
        setPosition(Math.max(0, start));
        setTab("cache");
        setRunId((id) => id + 1);
        setResult((prev) => ({ ...(replay ? prev : {}), ...data, config }));
      }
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
        onExample={(source, line) => {
          handleBenchChange("custom");
          exampleLine.current = line;
          setCode(source);
          setConfig(DEFAULT_CONFIG);
          setView("analyzer");
        }}
      />
    );
  }

  const ready =
    health?.status === "ok" && health.pin_ready && health.simulator_ready;
  const status = !health
    ? "Checking backend"
    : ready
      ? "Ready to run"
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
          <h1 tabIndex={-1}>Workspace</h1>
          <span className="status-dot" role="status">
            <span className={"dot " + (ready ? "ok" : health ? "err" : "")} />
            {status}
          </span>
        </header>

        <div className="grid-main">
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div className="card">
              <h2>
                <Code2 size={16} /> Source code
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
              hasTrace={
                Boolean(result?.trace_id) &&
                result.config.max_ins === config.max_ins
              }
            />
          </div>

          <div>
            {error && (
              <div className="card workspace-error" role="alert">
                {error}
              </div>
            )}

            {!result ? (
              <div className="workspace-start">
                <h2>{loading ? "Running your code…" : "How a read works"}</h2>
                <p>
                  {loading
                    ? "Collecting memory accesses and matching them to your source lines."
                    : "Step through this example, or select Compile & Analyze to follow your own program."}
                </p>
                <Example />
              </div>
            ) : (
              <>
                {result.config !== config && (
                  <p role="status">
                    {result.config.max_ins !== config.max_ins
                      ? "Run a fresh analysis to change the instruction limit."
                      : "Results show the last run. Select What-If to apply the new settings."}
                  </p>
                )}

                <div className="tabs">
                  <button
                    className={`tab ${tab === "source" ? "active" : ""}`}
                    onClick={() => setTab("source")}
                  >
                    <Code2 size={14} style={{ verticalAlign: "middle" }} />{" "}
                    Source lines
                  </button>
                  <button
                    className={`tab ${tab === "cache" ? "active" : ""}`}
                    onClick={() => setTab("cache")}
                  >
                    <Activity size={14} style={{ verticalAlign: "middle" }} />{" "}
                    CPU &amp; memory
                  </button>
                  <button
                    className={`tab ${tab === "branch" ? "active" : ""}`}
                    disabled={loading}
                    onClick={() => {
                      if (events[step]?.kind !== "BRANCH") {
                        const next = findBranch(events, page, step, 1);
                        seek(
                          next >= 0 ? next : findBranch(events, page, step, -1),
                        );
                      }
                      setTab("branch");
                    }}
                  >
                    <GitBranch size={14} style={{ verticalAlign: "middle" }} />{" "}
                    Branches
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
                          seek(result.line_stats[lineNo].first_event);
                          setTab("cache");
                        }}
                      />
                    )}
                    {tab === "cache" && (
                      <CacheVisualizer
                        key={runId}
                        onComplete={() => {
                          if (statistics.current) statistics.current.open = true;
                        }}
                        code={code}
                        l1dSets={result.l1d_sets}
                        visualEvents={events}
                        caches={result.summary.caches}
                        config={result.config}
                        page={page}
                        step={step}
                        seek={seek}
                        loading={loading}
                      />
                    )}
                    {tab === "branch" && (
                      <BranchView
                        branch={result.summary.branch}
                        hotspots={result.hotspots}
                        lineStats={result.line_stats}
                        config={result.config}
                        current={events[step]}
                        previous={findBranch(events, page, step, -1)}
                        next={findBranch(events, page, step, 1)}
                        seek={seek}
                        loading={loading}
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
                <details className="more-trace" ref={statistics}>
                  <summary>Full run statistics</summary>
                  {result.truncated && <p role="status">Instruction limit reached. Results cover the captured prefix only.</p>}
                  <RankedLines result={result} />
                  <SummaryCards summary={result.summary} />
                </details>
              </>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
