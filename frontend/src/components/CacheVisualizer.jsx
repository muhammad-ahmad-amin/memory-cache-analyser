import React, { useState } from "react";
import { cacheAt, nextMiss } from "../playback";
import { motion } from "framer-motion";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  AlertTriangle,
  Flag,
} from "lucide-react";
import useReducedMotion from "../useReducedMotion";
import TraceBoard from "./TraceBoard";
import { SignalDiagrams } from "./Hardware";
import CpuDatapathDiagram from "./CpuDatapathDiagram";
import MemoryHierarchyDiagram from "./MemoryHierarchyDiagram";
import { eventRoute, walk } from "../route";
import AddressDecoder from "./AddressDecoder";

const SPEEDS = [
  { label: "0.5x", rate: 0.5 },
  { label: "1x", rate: 1 },
  { label: "2x", rate: 2 },
  { label: "4x", rate: 4 },
];

export default function CacheVisualizer({
  l1dSets: checkpoint,
  visualEvents: memEvents,
  caches,
  config,
  page,
  step,
  seek: seekEvent,
  onComplete,
  loading,
  code,
}) {
  const reduced = useReducedMotion();
  const [restart, reset] = useState(0);
  const [playing, setPlaying] = useState(!reduced);
  const [speedIdx, setSpeedIdx] = useState(1);
  const [advanced, setAdvanced] = useState(false);
  const [mode, setMode] = useState("unified");
  const [inspect, select] = useState(null);
  const [hotOnly, setHotOnly] = useState(false);
  const current = memEvents[step];
  const position = page.offset + step;
  const eventKey = position + "-" + restart;
  const [cursor, setCursor] = useState(null);
  const [complete, setComplete] = useState(false);
  const finished = complete && position === page.count - 1;
  const seek = (index) => {
    setComplete(false);
    return seekEvent(index);
  };
  const moveTo = (next) => setCursor({ eventKey, phase: next });
  const route = current && eventRoute(current);
  const path = current ? walk(current) : [];
  const phase = finished ? path.length - 1 : cursor?.eventKey === eventKey ? cursor.phase : 0;
  const details = {
    event: current,
    config,
    caches,
    route,
    phase,
    path,
    inspect,
    select,
    mode,
    setMode,
  };
  const { sets: l1dSets, misses: l1dSetMisses } = cacheAt(
    checkpoint,
    page.misses,
    memEvents,
    step,
    config.l1d_block,
  );

  const finishTrace = async () => {
    setPlaying(false);
    if (position !== page.count - 1 && !(await seekEvent(page.count - 1))) return;
    select(null);
    setComplete(true);
    onComplete();
  };

  const advanceEvent = async () => {
    if (position + 1 >= page.count) return finishTrace();
    if (!(await seek(position + 1))) {
      setPlaying(false);
    }
  };

  const jumpToNextMiss = () => {
    setPlaying(false);
    seek(nextMiss(memEvents, page, step));
  };

  const numWays = l1dSets?.[0]?.length || config?.l1d_assoc || 8;

  const maxSetMiss = Math.max(1, ...(l1dSetMisses || [1]));

  return (
    <div
      className="trace-view"
      style={{ display: "flex", flexDirection: "column", gap: 16 }}
    >
      {/* Trace Playback Bar */}
      <div className="card trace-controls">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <h3 style={{ margin: 0 }} aria-live="polite">
            {loading ? "Loading trace…" : finished ? "Playback complete" : "Playback"}
          </h3>
          <div
            className="play-actions"
            style={{
              display: "flex",
              gap: 6,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <button
              className="btn"
              onClick={() => {
                if (!playing && position === page.count - 1) seek(0);
                setPlaying((p) => !p);
              }}
              disabled={loading || !memEvents.length}
            >
              {playing ? <Pause size={14} /> : <Play size={14} />}
              {playing ? "Pause" : "Play"}
            </button>
            <button
              className="btn"
              onClick={() => {
                setPlaying(false);
                seek(position - 1);
              }}
              disabled={loading || !memEvents.length || position === 0}
              title="Previous access"
            >
              <SkipBack size={14} /> Previous event
            </button>
            <button
              className="btn"
              onClick={() => {
                setPlaying(false);
                seek(position + 1);
              }}
              disabled={
                loading || !memEvents.length || position >= page.count - 1
              }
              title="Next access"
            >
              <SkipForward size={14} /> Next event
            </button>
            <button
              className="btn"
              onClick={jumpToNextMiss}
              disabled={loading || !memEvents.length}
              title="Jump to next L1D miss"
            >
              <AlertTriangle size={14} /> Next miss
            </button>
            <button
              className="btn"
              onClick={finishTrace}
              disabled={loading || !current || finished}
              title="Jump to the final step and stop all playback"
            >
              <Flag size={14} /> Finish
            </button>
            <button
              className="btn"
              onClick={() => {
                setPlaying(false);
                reset((r) => r + 1);
                seek(0);
              }}
              disabled={loading || !memEvents.length}
            >
              <RotateCcw size={14} /> Reset
            </button>
            <div style={{ display: "flex", gap: 3, marginLeft: 4 }}>
              {SPEEDS.map((sp, i) => (
                <button
                  key={sp.label}
                  className="btn"
                  aria-pressed={i === speedIdx}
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
            aria-label="Trace event"
            min={0}
            max={page.count - 1}
            value={position}
            disabled={loading}
            onChange={(e) => {
              setPlaying(false);
              seek(Number(e.target.value));
            }}
            style={{ width: "100%", marginTop: 10 }}
          />
        )}

        {current && (
          <TraceBoard
            key={eventKey + (finished ? "-done" : "")}
            phase={phase}
            onStep={(next) => {
              setComplete(false);
              moveTo(next);
            }}
            config={config}
            event={current}
            playing={playing && !loading}
            speed={SPEEDS[speedIdx].rate}
            onFinish={advanceEvent}
            onPause={() => setPlaying(false)}
            position={position + 1}
            total={page.count}
            source={current.line && code?.split("\n")[current.line - 1]}
          />
        )}
      </div>
      <details
        className="more-trace"
        onToggle={(e) => setAdvanced(e.currentTarget.open)}
      >
        <summary>Hardware details and cache contents</summary>
        {advanced && current && (
          <>
            <SignalDiagrams eventKey={eventKey} speed={SPEEDS[speedIdx].rate} finished={finished}>
              <CpuDatapathDiagram {...details} />
              <h3>Cache and address translation</h3>
              <MemoryHierarchyDiagram {...details} />
            </SignalDiagrams>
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
                <span>#{position + 1}</span>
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
                            : "DRAM ACCESS"}
                    </span>
                    <span className={`pill ${current.tlb_hit ? "ok" : "miss"}`}>
                      {current.tlb_hit ? "DTLB HIT" : "DTLB MISS"}
                    </span>
                    {current.evicted && (
                      <span className="pill warn">EVICTION</span>
                    )}
                  </>
                )}
              </div>
            )}
            {current?.kind !== "BRANCH" && (
              <>
                {/* Textbook Address Decoder */}
                <AddressDecoder
                  current={current}
                  config={config}
                  step={position}
                />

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
                        Shows the {config?.l1d_block || 64}-byte memory block
                        fetched on a miss and the exact word offset accessed
                      </span>
                    </div>
                    {current && (
                      <span
                        className="pill"
                        style={{ background: "#f1f5f9", color: "#204966" }}
                      >
                        Step #{position + 1} / {page.count}
                      </span>
                    )}
                  </div>

                  {(() => {
                    const blockSize = config?.l1d_block || 64;
                    const wordSize = 8;
                    const numWords = Math.max(
                      1,
                      Math.floor(blockSize / wordSize),
                    );
                    let blockBaseHex = "—";
                    let activeWordIdx = -1;
                    let byteOffset = 0;

                    if (current?.addr && current.kind !== "BRANCH") {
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
                    const winStart = Math.max(
                      0,
                      Math.min(memEvents.length - 16, step - 7),
                    );
                    const winEvents = memEvents.slice(winStart, winStart + 16);

                    return (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 14,
                        }}
                      >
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
                              <strong>Memory Block Base:</strong> {blockBaseHex}{" "}
                              ({blockSize} Bytes)
                            </span>
                            <span>
                              <strong>Target:</strong> Word{" "}
                              {activeWordIdx >= 0 ? activeWordIdx : "—"} (+
                              {byteOffset}B offset)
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
                                  <div
                                    style={{
                                      fontSize: "0.7rem",
                                      fontWeight: 700,
                                      color: "#204966",
                                    }}
                                  >
                                    W{wIdx}
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "0.65rem",
                                      color: "#64748b",
                                    }}
                                  >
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
                                    {isTarget
                                      ? hit
                                        ? "HIT"
                                        : "FETCH"
                                      : "loaded"}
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
                                    seek(page.offset + idx);
                                  }}
                                  title={`#${page.offset + idx + 1} ${ev.kind} ${ev.addr} (${
                                    isBr
                                      ? ok
                                        ? "PRED OK"
                                        : "MISPREDICT"
                                      : ok
                                        ? "L1 HIT"
                                        : "L1 MISS"
                                  })`}
                                  style={{
                                    cursor: "pointer",
                                    border: isCur
                                      ? "2px solid #204966"
                                      : `1px solid ${ok ? "#86efac" : "#fca5a5"}`,
                                    background: ok ? "#f0fdf4" : "#fef2f2",
                                    borderRadius: 5,
                                    padding: "6px 2px",
                                    textAlign: "center",
                                    transform: isCur
                                      ? "translateY(-2px)"
                                      : "none",
                                  }}
                                >
                                  <div
                                    style={{
                                      fontSize: "0.65rem",
                                      color: "#64748b",
                                    }}
                                  >
                                    #{page.offset + idx + 1}
                                  </div>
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
              </>
            )}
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
                  <h3 style={{ margin: 0 }}>
                    L1D Cache Set-Associative Table ({l1dSets?.length || 0} sets
                    × {numWays} ways)
                  </h3>
                  <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
                    Each cell holds a cached Tag; active set &amp; way flash on
                    Hit / Miss / Eviction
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

              <div className="ways-scroll">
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
                    <span
                      key={wIdx}
                      style={{ minWidth: 92, textAlign: "center" }}
                    >
                      Way {wIdx}
                    </span>
                  ))}
                </div>
                <div className="cache-grid">
                  {(l1dSets || []).map((ways, sIdx) => {
                    const misses = l1dSetMisses?.[sIdx] || 0;
                    const missHeat = Math.min(1, misses / maxSetMiss);
                    const isActiveSet =
                      current &&
                      current.kind !== "BRANCH" &&
                      current.set === sIdx;
                    if (hotOnly && !isActiveSet && missHeat < 0.25) return null;

                    return (
                      <div
                        className="cache-set-row"
                        key={sIdx}
                        style={{
                          background: isActiveSet
                            ? "rgba(20, 123, 102, 0.08)"
                            : "transparent",
                          borderRadius: 4,
                          padding: "2px 4px",
                          border: isActiveSet
                            ? "1px solid rgba(20, 123, 102, 0.35)"
                            : "1px solid transparent",
                        }}
                      >
                        <span
                          className="set-label"
                          style={{
                            color: isActiveSet ? "#087569" : undefined,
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
              </div>
              <div
                style={{
                  fontSize: "0.74rem",
                  color: "#475569",
                  marginTop: 10,
                  display: "flex",
                  gap: 14,
                  flexWrap: "wrap",
                }}
              >
                <span>
                  <strong style={{ color: "#0369a1" }}>▭ Blue Box</strong>:
                  Valid (Clean)
                </span>
                <span>
                  <strong style={{ color: "#b45309" }}>▭ Amber Box (D)</strong>:
                  Dirty (Modified)
                </span>
                <span>
                  <strong style={{ color: "#16a34a" }}>▭ Green Ring</strong>:
                  Active Hit
                </span>
                <span>
                  <strong style={{ color: "#dc2626" }}>▭ Red Ring</strong>:
                  Active Miss
                </span>
                <span>
                  <strong style={{ color: "#d97706" }}>▭ Amber Ring</strong>:
                  Eviction
                </span>
              </div>
            </div>
          </>
        )}
      </details>
    </div>
  );
}
