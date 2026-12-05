import React, { useEffect, useState } from "react";
import { Play, Pause, SkipForward, RotateCcw } from "lucide-react";

export default function CacheVisualizer({
  l1dSets,
  l1dSetMisses,
  visualEvents,
  onActiveLineChange,
}) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  const memEvents = (visualEvents || []).filter(
    (e) => e.kind === "READ" || e.kind === "WRITE"
  );
  const current = memEvents[step] || null;

  useEffect(() => {
    setStep(0);
    setPlaying(false);
  }, [visualEvents]);

  useEffect(() => {
    if (onActiveLineChange) {
      onActiveLineChange(current?.line || null);
    }
  }, [current, onActiveLineChange]);

  useEffect(() => {
    if (!playing || memEvents.length === 0) return;
    const id = setInterval(() => {
      setStep((s) => {
        if (s + 1 >= memEvents.length) {
          setPlaying(false);
          return s;
        }
        return s + 1;
      });
    }, 180);
    return () => clearInterval(id);
  }, [playing, memEvents.length]);

  // Memory access address scatter plot coordinates
  const addrs = memEvents.map((e) => Number(BigInt(e.addr) & 0xffffffffn));
  const minAddr = addrs.length ? Math.min(...addrs) : 0;
  const maxAddr = addrs.length ? Math.max(...addrs) : 1;
  const span = Math.max(1, maxAddr - minAddr);

  const maxSetMiss = Math.max(1, ...(l1dSetMisses || [1]));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Trace Playback Bar */}
      <div className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <h3 style={{ margin: 0 }}>
            Live Memory & Cache Playback ({memEvents.length} sampled accesses)
          </h3>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              className="btn"
              onClick={() => setPlaying((p) => !p)}
              disabled={!memEvents.length}
            >
              {playing ? <Pause size={14} /> : <Play size={14} />}
              {playing ? "Pause" : "Play"}
            </button>
            <button
              className="btn"
              onClick={() =>
                setStep((s) => Math.min(memEvents.length - 1, s + 1))
              }
              disabled={!memEvents.length}
            >
              <SkipForward size={14} /> Step
            </button>
            <button
              className="btn"
              onClick={() => {
                setPlaying(false);
                setStep(0);
              }}
              disabled={!memEvents.length}
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>
        </div>

        {memEvents.length > 0 && (
          <input
            type="range"
            min={0}
            max={memEvents.length - 1}
            value={step}
            onChange={(e) => {
              setPlaying(false);
              setStep(Number(e.target.value));
            }}
            style={{ width: "100%", marginTop: 10 }}
          />
        )}

        {current && (
          <div
            style={{
              display: "flex",
              gap: 12,
              flexWrap: "wrap",
              marginTop: 10,
              fontSize: "0.8rem",
              fontFamily: "monospace",
              background: "#f8fafc",
              padding: "8px 12px",
              borderRadius: 6,
              border: "1px solid var(--border)",
            }}
          >
            <span>#{step + 1}</span>
            <span>{current.kind}</span>
            <span>Addr: {current.addr}</span>
            <span>
              Set {current.set} / Way {current.way}
            </span>
            {current.line && <span>Line {current.line}</span>}
            <span
              className={`pill ${
                current.l1_hit ? "ok" : current.l2_hit ? "warn" : "miss"
              }`}
            >
              {current.l1_hit
                ? "L1 HIT"
                : current.l2_hit
                ? "L1 MISS → L2 HIT"
                : current.l3_hit
                ? "L2 MISS → L3 HIT"
                : "DRAM MISS"}
            </span>
            <span className={`pill ${current.tlb_hit ? "ok" : "miss"}`}>
              {current.tlb_hit ? "DTLB HIT" : "DTLB MISS"}
            </span>
            {current.evicted && <span className="pill warn">EVICTION</span>}
          </div>
        )}
      </div>

      {/* Memory Access Pattern SVG */}
      <div className="card">
        <h3>Memory Access Pattern (Address vs. Time)</h3>
        <svg
          viewBox="0 0 700 180"
          style={{
            width: "100%",
            height: 180,
            background: "#f8fafc",
            borderRadius: 8,
            border: "1px solid var(--border)",
          }}
        >
          {memEvents.map((ev, idx) => {
            const x =
              memEvents.length > 1
                ? 16 + (idx / (memEvents.length - 1)) * 668
                : 350;
            const val = Number(BigInt(ev.addr) & 0xffffffffn);
            const y = 164 - ((val - minAddr) / span) * 148;
            const isCur = idx === step;
            return (
              <circle
                key={idx}
                cx={x}
                cy={y}
                r={isCur ? 5 : 2.5}
                fill={ev.l1_hit ? "#16a34a" : "#dc2626"}
                stroke={isCur ? "#0f172a" : "none"}
                strokeWidth={isCur ? 1.5 : 0}
                opacity={isCur ? 1 : 0.8}
              />
            );
          })}
        </svg>
        <div style={{ fontSize: "0.75rem", color: "#94a3b8", marginTop: 6 }}>
          <span style={{ color: "#22c55e" }}>● L1 Hit</span> &nbsp;&nbsp;
          <span style={{ color: "#ef4444" }}>● L1 Miss</span> &nbsp;&nbsp;
          (Diagonal lines = sequential streaming; scattered dots = pointer chasing / strided misses)
        </div>
      </div>

      {/* L1D Cache Sets & Ways Grid */}
      <div className="card">
        <h3>L1D Cache Set / Way State (Showing up to 64 sets)</h3>
        <div className="cache-grid">
          {(l1dSets || []).map((ways, sIdx) => {
            const misses = l1dSetMisses?.[sIdx] || 0;
            const missHeat = Math.min(1, misses / maxSetMiss);
            return (
              <div className="cache-set-row" key={sIdx}>
                <span className="set-label">S{sIdx}</span>
                <span
                  style={{
                    width: 48,
                    fontSize: "0.7rem",
                    color: missHeat > 0.5 ? "#dc2626" : "#64748b",
                  }}
                  title="Total misses in this set"
                >
                  {misses}m
                </span>
                {ways.map((w, wIdx) => {
                  const isActive =
                    current &&
                    current.set === sIdx &&
                    current.way === wIdx;
                  const cls = [
                    "way-box",
                    w.v ? (w.d ? "dirty" : "valid") : "",
                    isActive
                      ? current.l1_hit
                        ? "active-hit"
                        : "active-miss"
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <div key={wIdx} className={cls}>
                      {w.v ? `${w.d ? "D " : ""}${w.t}` : "empty"}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
