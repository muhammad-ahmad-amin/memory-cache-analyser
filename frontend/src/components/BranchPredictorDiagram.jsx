import React, { useState } from "react";
import { motion } from "framer-motion";

const FSM_STATES = [
  { id: 0, code: "00", label: "Strongly NT", pred: "NT", cx: 562, cy: 84 },
  { id: 1, code: "01", label: "Weakly NT", pred: "NT", cx: 748, cy: 84 },
  { id: 2, code: "10", label: "Weakly T", pred: "T", cx: 748, cy: 204 },
  { id: 3, code: "11", label: "Strongly T", pred: "T", cx: 562, cy: 204 },
];

export default function BranchPredictorDiagram({ branch, config }) {
  const [fsmState, setFsmState] = useState(3); // 11 (Strongly Taken)
  const [lastOutcome, setLastOutcome] = useState("HIT"); // HIT | FLUSH

  const isGshare = (config?.bp || "gshare") === "gshare";
  const bpSize = config?.bp_size || 4096;
  const accuracy = branch?.accuracy ?? 0;
  const mispredictRate = 100 - accuracy;
  const highMispredict = mispredictRate >= 10;

  const currentPred = FSM_STATES[fsmState].pred;

  const stepBranch = (actual) => {
    const isHit = actual === currentPred;
    setLastOutcome(isHit ? "HIT" : "FLUSH");
    setFsmState((s) => (actual === "T" ? Math.min(3, s + 1) : Math.max(0, s - 1)));
  };

  return (
    <div className="card">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div>
          <h3 style={{ margin: 0 }}>
            Branch Predictor Architecture ({isGshare ? "Gshare" : "Bimodal"} · {bpSize} entries)
          </h3>
          <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
            Textbook {isGshare ? "PC ⊕ GHR → PHT" : "PC → BHT"} lookup &amp; 2-bit saturating counter FSM
          </span>
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button
            className="btn"
            onClick={() => stepBranch("T")}
            style={{ fontSize: "0.76rem", borderColor: "#16a34a", color: "#15803d" }}
          >
            Simulate Taken (T)
          </button>
          <button
            className="btn"
            onClick={() => stepBranch("NT")}
            style={{ fontSize: "0.76rem", borderColor: "#0369a1", color: "#0369a1" }}
          >
            Simulate Not Taken (NT)
          </button>
        </div>
      </div>

      <svg
        viewBox="0 0 880 290"
        style={{
          width: "100%",
          height: "auto",
          display: "block",
          background: "#f8fafc",
          borderRadius: 8,
          border: "1px solid var(--border)",
        }}
      >
        <defs>
          <pattern id="bp-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148, 163, 184, 0.14)" strokeWidth="1" />
          </pattern>
          <marker id="bp-arrow-t" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#16a34a" />
          </marker>
          <marker id="bp-arrow-nt" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#0369a1" />
          </marker>
          <marker id="bp-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#334155" />
          </marker>
        </defs>

        <rect width="880" height="290" fill="url(#bp-grid)" />

        {/* === LEFT SIDE: PC + GHR -> PHT === */}
        <rect x={24} y={38} width={126} height={46} rx={5} fill="#ffffff" stroke="#0f172a" strokeWidth={1.6} />
        <rect x={24} y={38} width={126} height={18} rx={4} fill="#0f172a" />
        <text x={87} y={51} textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          BRANCH PC
        </text>
        <text x={87} y={72} textAnchor="middle" fill="#334155" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
          PC[13:2]
        </text>

        <rect
          x={24}
          y={112}
          width={126}
          height={46}
          rx={5}
          fill={isGshare ? "#f5f3ff" : "#f1f5f9"}
          stroke={isGshare ? "#7c3aed" : "#94a3b8"}
          strokeWidth={1.6}
          strokeDasharray={isGshare ? "none" : "4 3"}
        />
        <rect x={24} y={112} width={126} height={18} rx={4} fill={isGshare ? "#7c3aed" : "#64748b"} />
        <text x={87} y={125} textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          GHR
        </text>
        <text x={87} y={146} textAnchor="middle" fill="#334155" fontSize="10" fontFamily="JetBrains Mono, monospace">
          {isGshare ? "Global History" : "Unused (Bimodal)"}
        </text>

        {/* XOR Gate */}
        <circle cx={200} cy={98} r={16} fill="#ffffff" stroke={isGshare ? "#7c3aed" : "#94a3b8"} strokeWidth={1.8} />
        <text x={200} y={103} textAnchor="middle" fill={isGshare ? "#7c3aed" : "#64748b"} fontSize="15" fontWeight="700">
          {isGshare ? "⊕" : "→"}
        </text>

        <path d="M 150 61 L 174 61 L 188 86" fill="none" stroke="#334155" strokeWidth={1.6} markerEnd="url(#bp-arrow)" />
        {isGshare && (
          <path d="M 150 135 L 174 135 L 188 110" fill="none" stroke="#7c3aed" strokeWidth={1.6} markerEnd="url(#bp-arrow)" />
        )}

        {/* Pattern History Table (PHT) */}
        <rect x={252} y={36} width={190} height={124} rx={5} fill="#ffffff" stroke="#0369a1" strokeWidth={1.8} />
        <rect x={252} y={36} width={190} height={22} rx={4} fill="#0369a1" />
        <text x={347} y={51} textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          PHT ({bpSize} × 2-bit)
        </text>
        <text x={347} y={82} textAnchor="middle" fill="#0f172a" fontSize="11.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          Accuracy: {accuracy.toFixed(2)}%
        </text>
        <text x={347} y={102} textAnchor="middle" fill="#475569" fontSize="10" fontFamily="JetBrains Mono, monospace">
          Total: {(branch?.total || 0).toLocaleString()}
        </text>
        <text x={347} y={120} textAnchor="middle" fill="#dc2626" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          Mispred: {(branch?.mispredicted || 0).toLocaleString()}
        </text>
        <text x={347} y={143} textAnchor="middle" fill="#0369a1" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
          Active Counter: {FSM_STATES[fsmState].code} ({currentPred})
        </text>

        <path d="M 216 98 L 248 98" fill="none" stroke="#334155" strokeWidth={1.8} markerEnd="url(#bp-arrow)" />
        {/* PHT -> FSM connector */}
        <path d="M 442 98 L 474 98" fill="none" stroke="#334155" strokeWidth={1.6} markerEnd="url(#bp-arrow)" />

        {/* Pipeline Outcome / Flush Box */}
        <motion.rect
          key={`flush-${lastOutcome}-${fsmState}`}
          x={24}
          y={190}
          width={418}
          height={72}
          rx={6}
          fill={lastOutcome === "FLUSH" || highMispredict ? "#fef2f2" : "#f0fdf4"}
          stroke={lastOutcome === "FLUSH" || highMispredict ? "#dc2626" : "#16a34a"}
          strokeWidth={1.8}
          initial={{ scale: 0.985 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.2 }}
        />
        <text
          x={40}
          y={216}
          fill={lastOutcome === "FLUSH" ? "#dc2626" : "#15803d"}
          fontSize="11.5"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
        >
          {lastOutcome === "FLUSH"
            ? "MISPREDICTION → PIPELINE FLUSH (~18 cyc penalty)"
            : `PREDICTION MATCH (${currentPred}) → NO PIPELINE STALL`}
        </text>
        <text x={40} y={240} fill="#475569" fontSize="10" fontFamily="JetBrains Mono, monospace">
          {highMispredict
            ? `Backlog Warning: ${mispredictRate.toFixed(1)}% misprediction rate causes frequent flushes.`
            : `Predictor healthy: ${(branch?.taken || 0).toLocaleString()} Taken / ${(branch?.not_taken || 0).toLocaleString()} Not Taken.`}
        </text>

        {/* === RIGHT SIDE: TEXTBOOK 2-BIT SATURATING COUNTER FSM === */}
        <rect x={476} y={16} width={382} height={258} rx={6} fill="#ffffff" stroke="#cbd5e1" strokeWidth={1.4} />
        <text x={667} y={36} textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          2-Bit Saturating Counter FSM
        </text>

        {/* Self-loop on 00 (NT) */}
        <path d="M 526 62 C 520 40, 562 40, 558 60" fill="none" stroke="#0369a1" strokeWidth={1.5} markerEnd="url(#bp-arrow-nt)" />
        <text x={542} y={44} textAnchor="middle" fill="#0369a1" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">NT</text>

        {/* Self-loop on 11 (T) */}
        <path d="M 526 226 C 520 248, 562 248, 558 228" fill="none" stroke="#16a34a" strokeWidth={1.5} markerEnd="url(#bp-arrow-t)" />
        <text x={542} y={252} textAnchor="middle" fill="#16a34a" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">T</text>

        {/* 00 <-> 01 (gap x=619..691) */}
        <path d="M 621 75 L 689 75" fill="none" stroke="#16a34a" strokeWidth={1.6} markerEnd="url(#bp-arrow-t)" />
        <text x={655} y={70} textAnchor="middle" fill="#16a34a" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">T</text>
        <path d="M 689 93 L 621 93" fill="none" stroke="#0369a1" strokeWidth={1.6} markerEnd="url(#bp-arrow-nt)" />
        <text x={655} y={105} textAnchor="middle" fill="#0369a1" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">NT</text>

        {/* 01 <-> 10 (gap y=106..182) */}
        <path d="M 757 108 L 757 180" fill="none" stroke="#16a34a" strokeWidth={1.6} markerEnd="url(#bp-arrow-t)" />
        <text x={769} y={148} fill="#16a34a" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">T</text>
        <path d="M 739 180 L 739 108" fill="none" stroke="#0369a1" strokeWidth={1.6} markerEnd="url(#bp-arrow-nt)" />
        <text x={722} y={148} fill="#0369a1" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">NT</text>

        {/* 10 <-> 11 (gap x=619..691) */}
        <path d="M 689 195 L 621 195" fill="none" stroke="#16a34a" strokeWidth={1.6} markerEnd="url(#bp-arrow-t)" />
        <text x={655} y={190} textAnchor="middle" fill="#16a34a" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">T</text>
        <path d="M 621 213 L 689 213" fill="none" stroke="#0369a1" strokeWidth={1.6} markerEnd="url(#bp-arrow-nt)" />
        <text x={655} y={225} textAnchor="middle" fill="#0369a1" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">NT</text>

        {FSM_STATES.map((st) => {
          const isCurrent = fsmState === st.id;
          const isTakenState = st.pred === "T";
          const activeColor = isTakenState ? "#16a34a" : "#0369a1";
          const w = 114;
          const h = 44;
          const x = st.cx - w / 2;
          const y = st.cy - h / 2;
          return (
            <g key={st.id} onClick={() => setFsmState(st.id)} style={{ cursor: "pointer" }}>
              {isCurrent && (
                <motion.rect
                  x={x - 4}
                  y={y - 4}
                  width={w + 8}
                  height={h + 8}
                  rx={10}
                  fill="none"
                  stroke={activeColor}
                  strokeWidth={2}
                  animate={{ opacity: [0.3, 0.9, 0.3] }}
                  transition={{ duration: 1.4, repeat: Infinity }}
                />
              )}
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                rx={7}
                fill={isCurrent ? (isTakenState ? "#f0fdf4" : "#f0f9ff") : "#f8fafc"}
                stroke={isCurrent ? activeColor : "#94a3b8"}
                strokeWidth={isCurrent ? 2.2 : 1.3}
              />
              <text
                x={st.cx}
                y={st.cy - 4}
                textAnchor="middle"
                fill="#0f172a"
                fontSize="11"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {st.code} ({st.pred})
              </text>
              <text
                x={st.cx}
                y={st.cy + 13}
                textAnchor="middle"
                fill="#475569"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {st.label}
              </text>
            </g>
          );
        })}

        <text x={685} y={264} textAnchor="middle" fill="#64748b" fontSize="9" fontFamily="JetBrains Mono, monospace">
          Click buttons above or any state · T = Taken, NT = Not Taken
        </text>
      </svg>
    </div>
  );
}
