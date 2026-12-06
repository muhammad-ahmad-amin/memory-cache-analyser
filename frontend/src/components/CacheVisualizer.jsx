import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Play, Pause, SkipBack, SkipForward, RotateCcw, AlertTriangle } from "lucide-react";
import MemoryHierarchyDiagram from "./MemoryHierarchyDiagram";
import CpuDatapathDiagram from "./CpuDatapathDiagram";
import AddressDecoder from "./AddressDecoder";

const SPEEDS = [
  { label: "0.5x", ms: 360 },
  { label: "1x", ms: 180 },
  { label: "2x", ms: 90 },
  { label: "4x", ms: 45 },
];

export default function CacheVisualizer({
  l1dSets,
  l1dSetMisses,
  visualEvents,
  caches,
  config,
  jumpToLine,
  onActiveLineChange,
}) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(1);
  const [hotOnly, setHotOnly] = useState(false);

  const memEvents = (visualEvents || []).filter(
    (e) => e.kind === "READ" || e.kind === "WRITE" || e.kind === "BRANCH"
  );
  const current = memEvents[step] || null;

  useEffect(() => {
    setStep(0);
    setPlaying(false);
  }, [visualEvents]);

  useEffect(() => {
    if (!jumpToLine?.line || memEvents.length === 0) return;
    const idx = memEvents.findIndex((e) => e.line === jumpToLine.line);
    if (idx !== -1) {
      setPlaying(false);
      setStep(idx);
    }
  }, [jumpToLine, memEvents.length]);

  useEffect(() => {
    if (onActiveLineChange) {
      onActiveLineChange(current?.line || null);
    }
  }, [current, onActiveLineChange]);

  useEffect(() => {
    if (!playing || memEvents.length === 0) return;
    const intervalMs = SPEEDS[speedIdx]?.ms || 180;
    const id = setInterval(() => {
      setStep((s) => {
        if (s + 1 >= memEvents.length) {
          setPlaying(false);
          return s;
        }
        return s + 1;
      });
    }, intervalMs);
    return () => clearInterval(id);
  }, [playing, memEvents.length, speedIdx]);

  const isMissOrFlush = (e) =>
    e.kind === "BRANCH" ? e.bp_ok === false : !e.l1_hit;

  const jumpToNextMiss = () => {
    if (!memEvents.length) return;
    setPlaying(false);
    const nextIdx = memEvents.findIndex((e, idx) => idx > step && isMissOrFlush(e));
    if (nextIdx !== -1) {
      setStep(nextIdx);
    } else {
      const wrapIdx = memEvents.findIndex(isMissOrFlush);
      if (wrapIdx !== -1) setStep(wrapIdx);
    }
  };

  const numWays = l1dSets?.[0]?.length || config?.l1d_assoc || 8;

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
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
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
              onClick={() => {
                setPlaying(false);
                setStep((s) => Math.max(0, s - 1));
              }}
              disabled={!memEvents.length || step === 0}
              title="Previous access"
            >
              <SkipBack size={14} /> Back
            </button>
            <button
              className="btn"
              onClick={() => {
                setPlaying(false);
                setStep((s) => Math.min(memEvents.length - 1, s + 1));
              }}
              disabled={!memEvents.length || step >= memEvents.length - 1}
              title="Next access"
            >
              <SkipForward size={14} /> Step
            </button>
            <button
              className="btn"
              onClick={jumpToNextMiss}
              disabled={!memEvents.length}
              title="Jump to next L1D miss"
              style={{ borderColor: "#dc2626", color: "#dc2626" }}
            >
              <AlertTriangle size={14} /> Next Miss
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
            <div style={{ display: "flex", gap: 3, marginLeft: 4 }}>
              {SPEEDS.map((sp, i) => (
                <button
                  key={sp.label}
                  className="btn"
                  onClick={() => setSpeedIdx(i)}
                  style={{
                    padding: "4px 8px",
                    fontSize: "0.74rem",
                    background: speedIdx === i ? "#0369a1" : undefined,
                    color: speedIdx === i ? "#ffffff" : undefined,
                    borderColor: speedIdx === i ? "#0369a1" : undefined,
                  }}
                >
                  {sp.label}
                </button>
              ))}
            </div>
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
            {current.kind === "BRANCH" ? (
              <>
                <span>Target: {current.addr}</span>
                {current.line && <span>Line {current.line}</span>}
                <span className={`pill ${current.bp_ok ? "ok" : "miss"}`}>
                  {current.taken ? "TAKEN" : "NOT TAKEN"} ·{" "}
                  {current.bp_ok ? "PREDICTED" : "MISPREDICT FLUSH"}
                </span>
              </>
            ) : (
              <>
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
              </>
            )}
          </div>
        )}
      </div>

      {/* Textbook Memory Hierarchy & Data-Transfer Diagram */}
      <MemoryHierarchyDiagram
        caches={caches}
        config={config}
        current={current}
        step={step}
      />

      {/* Hennessy & Patterson Single-Cycle CPU Datapath */}
      <CpuDatapathDiagram current={current} caches={caches} step={step} />

      {/* Textbook Address Decoder */}
      <AddressDecoder current={current} config={config} step={step} />

      {/* Textbook Cache Line (Spatial Locality) & Access Sequence Diagram */}
      <div className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 12,
          }}
        >
          <div>
            <h3 style={{ margin: 0 }}>
              Cache Line Block &amp; Spatial Locality (Textbook View)
            </h3>
            <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
              Shows the {config?.l1d_block || 64}-byte memory block fetched on a miss and the exact word offset accessed
            </span>
          </div>
          {current && (
            <span className="pill" style={{ background: "#f1f5f9", color: "#0f172a" }}>
              Step #{step + 1} / {memEvents.length}
            </span>
          )}
        </div>

        {(() => {
          const blockSize = config?.l1d_block || 64;
          const wordSize = 8;
          const numWords = Math.max(1, Math.floor(blockSize / wordSize));
          let blockBaseHex = "—";
          let activeWordIdx = -1;
          let byteOffset = 0;

          if (current?.addr) {
            try {
              const addr = BigInt(current.addr);
              const mask = BigInt(blockSize - 1);
              byteOffset = Number(addr & mask);
              activeWordIdx = Math.floor(byteOffset / wordSize);
              blockBaseHex = "0x" + (addr & ~mask).toString(16);
            } catch {
              // ignore
            }
          }

          // Window of 16 accesses around current step
          const winStart = Math.max(0, Math.min(memEvents.length - 16, step - 7));
          const winEvents = memEvents.slice(winStart, winStart + 16);

          return (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {/* 1. Active 64B Cache Line Block Diagram */}
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  padding: "12px 14px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 8,
                    marginBottom: 8,
                    fontSize: "0.78rem",
                    fontFamily: "JetBrains Mono, monospace",
                  }}
                >
                  <span>
                    <strong>Memory Block Base:</strong> {blockBaseHex} ({blockSize} Bytes)
                  </span>
                  <span>
                    <strong>Target:</strong> Word {activeWordIdx >= 0 ? activeWordIdx : "—"} (+{byteOffset}B offset)
                  </span>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: `repeat(${numWords}, minmax(0, 1fr))`,
                    gap: 4,
                    fontFamily: "JetBrains Mono, monospace",
                  }}
                >
                  {Array.from({ length: numWords }).map((_, wIdx) => {
                    const isTarget = wIdx === activeWordIdx;
                    const hit = current?.l1_hit;
                    return (
                      <motion.div
                        key={`${step}-${wIdx}`}
                        initial={isTarget ? { scale: 0.92 } : false}
                        animate={{ scale: 1 }}
                        transition={{ duration: 0.18 }}
                        style={{
                          border: isTarget
                            ? `2px solid ${hit ? "#16a34a" : "#dc2626"}`
                            : "1px solid #cbd5e1",
                          background: isTarget
                            ? hit
                              ? "#dcfce7"
                              : "#fee2e2"
                            : "#ffffff",
                          borderRadius: 5,
                          padding: "8px 4px",
                          textAlign: "center",
                        }}
                      >
                        <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#0f172a" }}>
                          W{wIdx}
                        </div>
                        <div style={{ fontSize: "0.65rem", color: "#64748b" }}>
                          +{wIdx * wordSize}B
                        </div>
                        <div
                          style={{
                            marginTop: 4,
                            fontSize: "0.65rem",
                            fontWeight: 700,
                            color: isTarget
                              ? hit
                                ? "#15803d"
                                : "#dc2626"
                              : "#94a3b8",
                          }}
                        >
                          {isTarget ? (hit ? "HIT" : "FETCH") : "loaded"}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              {/* 2. Access Sequence Timeline Strip */}
              <div>
                <div
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    color: "#475569",
                    marginBottom: 6,
                  }}
                >
                  Access Sequence Window (click any step to inspect):
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: `repeat(${Math.max(1, winEvents.length)}, minmax(0, 1fr))`,
                    gap: 4,
                    fontFamily: "JetBrains Mono, monospace",
                  }}
                >
                  {winEvents.map((ev, i) => {
                    const idx = winStart + i;
                    const isCur = idx === step;
                    const isBr = ev.kind === "BRANCH";
                    const ok = isBr ? ev.bp_ok : ev.l1_hit;
                    return (
                      <div
                        key={idx}
                        onClick={() => {
                          setPlaying(false);
                          setStep(idx);
                        }}
                        title={`#${idx + 1} ${ev.kind} ${ev.addr} (${
                          isBr ? (ok ? "PRED OK" : "MISPREDICT") : ok ? "L1 HIT" : "L1 MISS"
                        })`}
                        style={{
                          cursor: "pointer",
                          border: isCur
                            ? "2px solid #0f172a"
                            : `1px solid ${ok ? "#86efac" : "#fca5a5"}`,
                          background: ok ? "#f0fdf4" : "#fef2f2",
                          borderRadius: 5,
                          padding: "6px 2px",
                          textAlign: "center",
                          transform: isCur ? "translateY(-2px)" : "none",
                        }}
                      >
                        <div style={{ fontSize: "0.65rem", color: "#64748b" }}>#{idx + 1}</div>
                        <div
                          style={{
                            fontSize: "0.75rem",
                            fontWeight: 700,
                            color: ok ? "#16a34a" : "#dc2626",
                          }}
                        >
                          {isBr ? (ok ? "B" : "F") : ok ? "H" : "M"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* L1D Cache Sets & Ways Grid */}
      <div className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            marginBottom: 10,
          }}
        >
          <div>
            <h3 style={{ margin: 0 }}>L1D Cache Set-Associative Table ({l1dSets?.length || 0} sets × {numWays} ways)</h3>
            <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
              Each cell holds a cached Tag; active set &amp; way flash on Hit / Miss / Eviction
            </span>
          </div>
          <button
            className="btn"
            onClick={() => setHotOnly((h) => !h)}
            style={{ fontSize: "0.78rem" }}
          >
            {hotOnly ? "Show All Sets" : "Filter Hot Sets"}
          </button>
        </div>

        {/* Column Header */}
        <div
          className="cache-set-row"
          style={{
            padding: "4px 4px",
            borderBottom: "1.5px solid var(--border)",
            marginBottom: 6,
            fontSize: "0.7rem",
            fontWeight: 700,
            color: "#475569",
            fontFamily: "JetBrains Mono, monospace",
          }}
        >
          <span className="set-label">SET</span>
          <span style={{ width: 66 }}>MISSES</span>
          {Array.from({ length: numWays }).map((_, wIdx) => (
            <span key={wIdx} style={{ minWidth: 92, textAlign: "center" }}>
              Way {wIdx}
            </span>
          ))}
        </div>
        <div className="cache-grid">
          {(l1dSets || []).map((ways, sIdx) => {
            const misses = l1dSetMisses?.[sIdx] || 0;
            const missHeat = Math.min(1, misses / maxSetMiss);
            const isActiveSet = current && current.kind !== "BRANCH" && current.set === sIdx;
            if (hotOnly && !isActiveSet && missHeat < 0.25) return null;

            return (
              <div
                className="cache-set-row"
                key={sIdx}
                style={{
                  background: isActiveSet ? "rgba(124, 58, 237, 0.08)" : "transparent",
                  borderRadius: 4,
                  padding: "2px 4px",
                  border: isActiveSet
                    ? "1px solid rgba(124, 58, 237, 0.35)"
                    : "1px solid transparent",
                }}
              >
                <span
                  className="set-label"
                  style={{
                    color: isActiveSet ? "#7c3aed" : undefined,
                    fontWeight: isActiveSet ? 700 : 600,
                  }}
                >
                  S{sIdx}
                </span>
                <div
                  style={{
                    width: 66,
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                  }}
                  title={`${misses} misses in Set ${sIdx}`}
                >
                  <div
                    style={{
                      width: 28,
                      height: 6,
                      background: "#e2e8f0",
                      borderRadius: 3,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.round(missHeat * 100)}%`,
                        height: "100%",
                        background:
                          missHeat > 0.6
                            ? "#dc2626"
                            : missHeat > 0.25
                            ? "#d97706"
                            : "#0284c7",
                      }}
                    />
                  </div>
                  <span
                    style={{
                      fontSize: "0.7rem",
                      color: missHeat > 0.5 ? "#dc2626" : "#64748b",
                      fontFamily: "JetBrains Mono, monospace",
                    }}
                  >
                    {misses}m
                  </span>
                </div>
                {ways.map((w, wIdx) => {
                  const isActive = isActiveSet && current.way === wIdx;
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
                    <motion.div
                      key={wIdx}
                      className={cls}
                      animate={
                        isActive
                          ? {
                              scale: [1, 1.08, 1],
                              boxShadow: current.l1_hit
                                ? "0 0 0 2px #16a34a"
                                : current.evicted
                                ? "0 0 0 2px #d97706"
                                : "0 0 0 2px #dc2626",
                            }
                          : { scale: 1 }
                      }
                      transition={{ duration: 0.22 }}
                    >
                      {w.v ? `${w.d ? "D " : ""}${w.t}` : "empty"}
                    </motion.div>
                  );
                })}
              </div>
            );
          })}
        </div>
        <div style={{ fontSize: "0.74rem", color: "#475569", marginTop: 10, display: "flex", gap: 14, flexWrap: "wrap" }}>
          <span><strong style={{ color: "#0369a1" }}>▭ Blue Box</strong>: Valid (Clean)</span>
          <span><strong style={{ color: "#b45309" }}>▭ Amber Box (D)</strong>: Dirty (Modified)</span>
          <span><strong style={{ color: "#16a34a" }}>▭ Green Ring</strong>: Active Hit</span>
          <span><strong style={{ color: "#dc2626" }}>▭ Red Ring</strong>: Active Miss</span>
          <span><strong style={{ color: "#d97706" }}>▭ Amber Ring</strong>: LRU Eviction</span>
        </div>
      </div>
    </div>
  );
}
