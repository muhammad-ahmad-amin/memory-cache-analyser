import React, { useState } from "react";
import { motion } from "framer-motion";

function parsePathPoints(d) {
  const tokens = d.match(/[ML]|-?\d+(\.\d+)?/g) || [];
  const xs = [];
  const ys = [];
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] === "M" || tokens[i] === "L") {
      const x = parseFloat(tokens[i + 1]);
      const y = parseFloat(tokens[i + 2]);
      if (!Number.isNaN(x) && !Number.isNaN(y)) {
        xs.push(x);
        ys.push(y);
      }
      i += 2;
    }
  }
  return { xs, ys };
}

function SignalWire({ d, active, color = "#0369a1", dashed = false, packetKey, delay = 0 }) {
  const { xs, ys } = parsePathPoints(d);
  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke={active ? color : "#64748b"}
        strokeWidth={active ? 2.4 : 1.35}
        strokeDasharray={dashed ? "5 3" : "none"}
        opacity={active ? 1 : 0.55}
      />
      {active && xs.length >= 2 && (
        <motion.circle
          key={`${d}-${packetKey}`}
          r={4.5}
          fill={color}
          stroke="#ffffff"
          strokeWidth={1.5}
          initial={{ cx: xs[0], cy: ys[0], opacity: 0 }}
          animate={{ cx: xs, cy: ys, opacity: [0, 1, 1, 0] }}
          transition={{ duration: 0.55, delay, ease: "linear" }}
        />
      )}
    </g>
  );
}

function Mux({ x, y, h = 56, w = 24, active, color = "#0369a1", sel }) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={w / 2}
        fill={active ? "#f0f9ff" : "#ffffff"}
        stroke={active ? color : "#0f172a"}
        strokeWidth={active ? 2 : 1.5}
      />
      <text x={x + w / 2} y={y + h / 2 - 4} textAnchor="middle" fill="#0f172a" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">M</text>
      <text x={x + w / 2} y={y + h / 2 + 6} textAnchor="middle" fill="#0f172a" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">u</text>
      <text x={x + w / 2} y={y + h / 2 + 16} textAnchor="middle" fill="#0f172a" fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">x</text>
      {sel && (
        <text x={x + w / 2} y={y - 6} textAnchor="middle" fill={active ? color : "#475569"} fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          {sel}
        </text>
      )}
    </g>
  );
}

function AluShape({ x, y, w = 58, h = 108, label = "ALU", sub, active, color = "#0369a1" }) {
  const notch = 15;
  const d = [
    `M ${x} ${y}`,
    `L ${x + w} ${y + 20}`,
    `L ${x + w} ${y + h - 20}`,
    `L ${x} ${y + h}`,
    `L ${x} ${y + h / 2 + notch}`,
    `L ${x + 13} ${y + h / 2}`,
    `L ${x} ${y + h / 2 - notch}`,
    "Z",
  ].join(" ");
  return (
    <g>
      <path d={d} fill={active ? "#f0f9ff" : "#ffffff"} stroke={active ? color : "#0f172a"} strokeWidth={active ? 2 : 1.6} />
      <text x={x + w / 2 + 4} y={y + h / 2 + 4} textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
        {label}
      </text>
      {sub && (
        <text x={x + w / 2 + 4} y={y + h / 2 + 18} textAnchor="middle" fill="#475569" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
          {sub}
        </text>
      )}
    </g>
  );
}

export default function CpuDatapathDiagram({ current, caches, step }) {
  const [mode, setMode] = useState("unified"); // unified | auto | control | pipeline | hazard

  const hasEvent = Boolean(current);
  const isBranch = current?.kind === "BRANCH";
  const isRead = current?.kind === "READ";
  const isWrite = current?.kind === "WRITE";
  const backendHazard = current?.hazard || "NONE";
  const stallCycles = current?.stall_cycles || 0;
  const isCacheMiss = (isRead || isWrite) && !current.l1_hit;
  const isBranchMispred = isBranch && current.bp_ok === false;
  const hasHazard =
    backendHazard === "CONTROL_FLUSH" ||
    backendHazard === "MEM_STALL" ||
    backendHazard === "TLB_STALL" ||
    isCacheMiss ||
    isBranchMispred;
  const isForwarding = backendHazard === "RAW_FORWARD";

  // Dynamic mode resolution in "auto"
  const activeMode =
    mode !== "auto"
      ? mode
      : hasHazard || isForwarding
      ? "hazard"
      : isBranch
      ? "pipeline"
      : "control";

  const memColor = !hasEvent
    ? "#0369a1"
    : isBranch
    ? isBranchMispred
      ? "#dc2626"
      : "#16a34a"
    : current.l1_hit
    ? "#16a34a"
    : current.l2_hit || current.l3_hit
    ? "#d97706"
    : "#dc2626";

  const l1iHitRate = caches?.l1i ? `${caches.l1i.hit_rate.toFixed(1)}%` : "—";
  const l1dHitRate = caches?.l1d ? `${caches.l1d.hit_rate.toFixed(1)}%` : "—";

  const memReadSig = isRead ? 1 : 0;
  const memWriteSig = isWrite ? 1 : 0;
  const memToRegSig = isRead ? 1 : 0;
  const regWriteSig = isRead ? 1 : 0;
  const branchSig = isBranch ? 1 : 0;
  const pcSrcSig = isBranch && current.taken ? 1 : 0;
  const aluSrcSig = isRead || isWrite ? 1 : 0;

  return (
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
            Textbook CPU Architecture —{" "}
            {activeMode === "unified"
              ? "Full Unified Pipelined CPU (Control + Pipeline + Hazards)"
              : activeMode === "control"
              ? "Control Unit & Datapath"
              : activeMode === "pipeline"
              ? "5-Stage Pipelined Datapath (IF / ID / EX / MEM / WB)"
              : "Hazard Detection & Forwarding Unit"}
          </h3>
          <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
            {mode === "unified"
              ? "Complete CPU with all units visible — only active units & wires light up per step"
              : mode === "auto"
              ? "Auto-switching between Control Unit, Pipeline, and Hazard views based on trace events"
              : "Manual textbook diagram view"}
          </span>
        </div>

        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {[
            { id: "unified", label: "Full Unified CPU" },
            { id: "auto", label: "Focused (Auto)" },
            { id: "control", label: "Control Unit" },
            { id: "pipeline", label: "5-Stage Pipeline" },
            { id: "hazard", label: "Hazards & Forwarding" },
          ].map((m) => (
            <button
              key={m.id}
              className="btn"
              onClick={() => setMode(m.id)}
              style={{
                padding: "4px 9px",
                fontSize: "0.74rem",
                background: mode === m.id ? "#0369a1" : undefined,
                color: mode === m.id ? "#ffffff" : undefined,
                borderColor: mode === m.id ? "#0369a1" : undefined,
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* === MODE 0: FULL UNIFIED PIPELINED CPU (ALL UNITS TOGETHER, STEP-HIGHLIGHTED) === */}
      {activeMode === "unified" && (
        <svg
          viewBox="0 0 980 480"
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
            <pattern id="dp-grid-u" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148, 163, 184, 0.12)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="980" height="480" fill="url(#dp-grid-u)" />

          {/* Stage Header Labels */}
          {[
            { label: "IF", x: 96 },
            { label: "ID", x: 300 },
            { label: "EX", x: 525 },
            { label: "MEM", x: 735 },
            { label: "WB", x: 905 },
          ].map((s) => (
            <text
              key={s.label}
              x={s.x}
              y={20}
              textAnchor="middle"
              fill="#64748b"
              fontSize="11"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              {s.label}
            </text>
          ))}

          {/* === TOP BRANCHING & PC+4 LOOP === */}
          <SignalWire d="M 47 156 L 47 60 L 96 60" active={hasEvent} color="#0369a1" packetKey={step} />
          <path d="M 78 90 L 96 90" fill="none" stroke="#475569" strokeWidth={1.4} />
          <text x={72} y={94} textAnchor="end" fill="#0f172a" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">4</text>
          <AluShape x={96} y={40} w={38} h={68} label="Add" active={hasEvent} />

          <AluShape x={596} y={38} w={42} h={72} label="Add" sub="Br" active={isBranch} color={memColor} />
          <SignalWire d="M 134 74 L 182 74 L 182 26 L 732 26 L 732 48" active={hasEvent && !pcSrcSig} color="#0369a1" packetKey={step} delay={0.06} />
          <SignalWire d="M 638 74 L 732 74" active={isBranch && Boolean(pcSrcSig)} color={memColor} packetKey={step} delay={0.14} />

          <Mux x={732} y={36} h={54} w={22} sel={`PCSrc=${pcSrcSig}`} active={isBranch} color={memColor} />
          <SignalWire
            d="M 754 63 L 776 63 L 776 16 L 16 16 L 16 190 L 28 190"
            active={hasEvent}
            color={isBranch ? memColor : "#0369a1"}
            packetKey={step}
            delay={0.18}
          />

          {/* Pipeline Registers (IF/ID, ID/EX, EX/MEM, MEM/WB) */}
          {[
            { name: "IF/ID", x: 196, flush: isBranchMispred },
            { name: "ID/EX", x: 416, flush: isCacheMiss },
            { name: "EX/MEM", x: 632, flush: false },
            { name: "MEM/WB", x: 836, flush: false },
          ].map((reg) => (
            <g key={reg.name}>
              <rect
                x={reg.x}
                y={104}
                width={16}
                height={208}
                rx={3}
                fill={reg.flush ? "#dc2626" : "#0f172a"}
              />
              <text
                x={reg.x + 8}
                y={328}
                textAnchor="middle"
                fill={reg.flush ? "#dc2626" : "#0f172a"}
                fontSize="9"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {reg.flush ? `${reg.name} FLUSH` : reg.name}
              </text>
            </g>
          ))}

          {/* TOP: Hazard Detection Unit (lights up ONLY on real backend hazard) */}
          <motion.g
            animate={{ opacity: hasHazard ? 1 : 0.35 }}
            transition={{ duration: 0.2 }}
          >
            <rect
              x={226}
              y={34}
              width={176}
              height={52}
              rx={6}
              fill={hasHazard ? "#fef2f2" : "#ffffff"}
              stroke={hasHazard ? "#dc2626" : "#64748b"}
              strokeWidth={hasHazard ? 2.2 : 1.4}
            />
            <text x={314} y={54} textAnchor="middle" fill={hasHazard ? "#dc2626" : "#334155"} fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              Hazard Detection Unit
            </text>
            <text x={314} y={72} textAnchor="middle" fill="#475569" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
              {hasHazard ? `${backendHazard} (+${stallCycles} cyc)` : "No Hazard (0 stall)"}
            </text>
          </motion.g>

          {/* TOP: Control Unit (lights up on any active event) */}
          <motion.g animate={{ opacity: hasEvent ? 1 : 0.4 }}>
            <ellipse cx={526} cy={60} rx={62} ry={28} fill="#eff6ff" stroke="#0284c7" strokeWidth={hasEvent ? 2 : 1.4} />
            <text x={526} y={57} textAnchor="middle" fill="#0369a1" fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              Control Unit
            </text>
            <text x={526} y={71} textAnchor="middle" fill="#475569" fontSize="8" fontFamily="JetBrains Mono, monospace">
              {isBranch ? `Br=${branchSig} PCSrc=${pcSrcSig}` : `MR=${memReadSig} MW=${memWriteSig} RW=${regWriteSig}`}
            </text>
          </motion.g>

          {/* Dashed Control & Hazard Wires */}
          <SignalWire d="M 226 60 L 66 60 L 66 156" active={hasHazard} color="#dc2626" dashed packetKey={step} />
          <SignalWire d="M 588 60 L 735 60 L 735 128" active={isRead || isWrite} color="#0284c7" dashed packetKey={step} delay={0.08} />
          <SignalWire d="M 588 68 L 905 68 L 905 162" active={isRead} color="#0284c7" dashed packetKey={step} delay={0.12} />

          {/* IF STAGE: PC + L1I */}
          <rect x={28} y={156} width={38} height={68} rx={4} fill="#f0f9ff" stroke={hasEvent ? "#0369a1" : "#64748b"} strokeWidth={1.8} />
          <text x={47} y={194} textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">PC</text>
          <SignalWire d="M 66 190 L 84 190" active={hasEvent} color="#0369a1" packetKey={step} />

          <rect x={84} y={136} width={96} height={110} rx={5} fill="#f0f9ff" stroke={hasEvent ? "#0369a1" : "#64748b"} strokeWidth={1.8} />
          <text x={132} y={168} textAnchor="middle" fill="#0f172a" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">Instr Mem</text>
          <text x={132} y={184} textAnchor="middle" fill="#0f172a" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">(L1I)</text>
          <text x={132} y={214} textAnchor="middle" fill="#0369a1" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">{l1iHitRate} hit</text>
          <SignalWire d="M 180 190 L 240 190" active={hasEvent} color="#0369a1" packetKey={step} delay={0.05} />

          {/* ID STAGE: Registers + Sign Extend */}
          <rect x={240} y={128} width={118} height={114} rx={5} fill="#ffffff" stroke={hasEvent ? "#0f172a" : "#94a3b8"} strokeWidth={1.6} />
          <text x={299} y={150} textAnchor="middle" fill="#0f172a" fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">Registers</text>
          <text x={299} y={182} textAnchor="middle" fill="#475569" fontSize="8.5" fontFamily="JetBrains Mono, monospace">Read Regs</text>
          <text x={299} y={222} textAnchor="middle" fill={regWriteSig ? "#16a34a" : "#64748b"} fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            RegWrite={regWriteSig}
          </text>

          <ellipse cx={299} cy={278} rx={36} ry={20} fill="#f0f9ff" stroke="#0369a1" strokeWidth={1.4} />
          <text x={299} y={282} textAnchor="middle" fill="#0f172a" fontSize="9" fontWeight="700" fontFamily="JetBrains Mono, monospace">SignExt</text>

          <SignalWire d="M 358 170 L 474 170" active={hasEvent} color="#0369a1" packetKey={step} delay={0.12} />
          <SignalWire d="M 335 278 L 444 278 L 444 218 L 474 218" active={isRead || isWrite} color="#0369a1" packetKey={step} delay={0.14} />

          {/* EX STAGE: ALUSrc Mux + ALU */}
          <Mux x={450} y={190} h={48} w={20} sel={`ALUSrc=${aluSrcSig}`} active={hasEvent} />
          <AluShape x={486} y={140} w={56} h={104} label="ALU" sub={isBranch ? "Branch" : "Addr"} active={hasEvent} color={isBranch ? memColor : "#0369a1"} />
          <SignalWire d="M 542 192 L 664 192" active={hasEvent} color={isBranch ? memColor : "#0369a1"} packetKey={step} delay={0.2} />

          {/* MEM STAGE: Data Memory (L1D) — dimmed on BRANCH */}
          <motion.g animate={{ opacity: isBranch ? 0.35 : 1 }}>
            <rect
              x={664}
              y={128}
              width={142}
              height={126}
              rx={5}
              fill={isRead || isWrite ? (memColor === "#16a34a" ? "#f0fdf4" : memColor === "#d97706" ? "#fffbeb" : "#fef2f2") : "#ffffff"}
              stroke={isRead || isWrite ? memColor : "#64748b"}
              strokeWidth={isRead || isWrite ? 2.4 : 1.5}
            />
            <text x={735} y={154} textAnchor="middle" fill="#0f172a" fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">Data Mem (L1D)</text>
            <text x={735} y={174} textAnchor="middle" fill={memColor} fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">{l1dHitRate} hit</text>
            {(isRead || isWrite) && (
              <text x={735} y={204} textAnchor="middle" fill={memColor} fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                {current.l1_hit ? "L1 HIT" : current.l2_hit ? "L2 HIT" : current.l3_hit ? "L3 HIT" : "DRAM MISS"}
              </text>
            )}
            <text x={735} y={236} textAnchor="middle" fill="#475569" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
              MR={memReadSig} · MW={memWriteSig}
            </text>
          </motion.g>

          {/* WB STAGE: MemtoReg Mux — active ONLY on READ */}
          <motion.g animate={{ opacity: isRead ? 1 : 0.35 }}>
            <SignalWire d="M 806 192 L 892 192" active={isRead} color={memColor} packetKey={step} delay={0.28} />
            <Mux x={892} y={162} h={60} w={24} sel={`MemtoReg=${memToRegSig}`} active={isRead} color={memColor} />
            <SignalWire d="M 916 192 L 946 192 L 946 392 L 222 392 L 222 214 L 240 214" active={isRead} color={memColor} packetKey={step} delay={0.34} />
          </motion.g>

          {/* BOTTOM: Forwarding Unit (active on normal data/compute flow) */}
          <motion.g animate={{ opacity: isRead || isWrite ? 1 : 0.4 }}>
            <rect x={442} y={322} width={174} height={48} rx={6} fill="#eff6ff" stroke="#0284c7" strokeWidth={1.6} />
            <text x={529} y={342} textAnchor="middle" fill="#0369a1" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              Forwarding Unit
            </text>
            <text x={529} y={358} textAnchor="middle" fill="#475569" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
              EX/MEM &amp; MEM/WB → ALU
            </text>
          </motion.g>
          <SignalWire d="M 529 322 L 529 244" active={isRead || isWrite} color="#0284c7" dashed packetKey={step} delay={0.22} />
        </svg>
      )}

      {/* === MODE 1: CONTROL UNIT & SINGLE-CYCLE DATAPATH === */}
      {activeMode === "control" && (
        <svg
          viewBox="0 0 960 465"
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
            <pattern id="dp-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(148, 163, 184, 0.12)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="960" height="465" fill="url(#dp-grid)" />

          {/* Control Unit Oval */}
          <ellipse cx={384} cy={128} rx={52} ry={34} fill="#eff6ff" stroke="#0284c7" strokeWidth={2} />
          <text x={384} y={125} textAnchor="middle" fill="#0369a1" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            Control
          </text>
          <text x={384} y={139} textAnchor="middle" fill="#0369a1" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            Unit
          </text>

          {/* Dashed Blue Control Wires */}
          <SignalWire d="M 262 256 L 262 128 L 332 128" active={hasEvent} color="#0284c7" dashed packetKey={step} />
          <SignalWire d="M 436 122 L 741 122 L 741 190" active={isWrite} color="#0284c7" dashed packetKey={step} delay={0.08} />
          <SignalWire d="M 436 134 L 506 134 L 506 242" active={hasEvent} color="#0284c7" dashed packetKey={step} delay={0.08} />
          <SignalWire d="M 426 150 L 872 150 L 872 238" active={isRead} color="#0284c7" dashed packetKey={step} delay={0.1} />
          <SignalWire d="M 384 162 L 384 194" active={isRead} color="#0284c7" dashed packetKey={step} delay={0.1} />

          {/* PC + 4 Add */}
          <SignalWire d="M 78 214 L 78 60 L 154 60" active={hasEvent} color="#0369a1" packetKey={step} />
          <path d="M 124 98 L 154 98" fill="none" stroke="#475569" strokeWidth={1.5} />
          <text x={115} y={102} textAnchor="end" fill="#0f172a" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">4</text>
          <AluShape x={154} y={38} w={46} h={82} label="Add" active={hasEvent} />

          {/* PC+4 -> PCSrc Mux */}
          <SignalWire d="M 200 79 L 556 79 L 556 58 L 732 58" active={hasEvent} color="#0369a1" packetKey={step} delay={0.05} />
          <AluShape x={574} y={56} w={48} h={84} label="Add" active={isBranch} color={memColor} />
          <path d="M 622 98 L 732 98" fill="none" stroke="#475569" strokeWidth={1.4} />
          <Mux x={732} y={44} h={70} sel={`PCSrc=${pcSrcSig}`} active={hasEvent} />
          <SignalWire d="M 756 79 L 786 79 L 786 18 L 32 18 L 32 246 L 56 246" active={hasEvent} color="#0369a1" packetKey={step} delay={0.1} />

          {/* PC */}
          <rect x={56} y={214} width={44} height={64} rx={4} fill="#f0f9ff" stroke="#0369a1" strokeWidth={1.8} />
          <text x={78} y={250} textAnchor="middle" fill="#0f172a" fontSize="11.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">PC</text>
          <SignalWire d="M 100 246 L 128 246" active={hasEvent} color="#0369a1" packetKey={step} />

          {/* Instruction Memory (L1I) */}
          <rect x={128} y={196} width={126} height={124} rx={5} fill="#f0f9ff" stroke="#0369a1" strokeWidth={1.8} />
          <text x={191} y={220} textAnchor="middle" fill="#0f172a" fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">Instruction</text>
          <text x={191} y={234} textAnchor="middle" fill="#0f172a" fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">Memory (L1I)</text>
          <text x={191} y={294} textAnchor="middle" fill="#0369a1" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">{l1iHitRate} hit</text>
          <text x={246} y={260} textAnchor="end" fill="#475569" fontSize="8.5" fontFamily="JetBrains Mono, monospace">Instr</text>

          {/* Instr -> Registers & Sign Extend */}
          <SignalWire d="M 254 256 L 280 256 L 280 218 L 316 218" active={hasEvent} color="#0369a1" packetKey={step} delay={0.08} />
          <path d="M 280 244 L 316 244" fill="none" stroke="#475569" strokeWidth={1.4} />
          <path d="M 280 270 L 316 270" fill="none" stroke="#475569" strokeWidth={1.4} />
          <SignalWire d="M 280 256 L 280 388 L 352 388" active={hasEvent} color="#0369a1" packetKey={step} delay={0.08} />

          {/* Registers */}
          <rect x={316} y={194} width={136} height={126} rx={5} fill="#ffffff" stroke="#0f172a" strokeWidth={1.6} />
          <text x={384} y={212} textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">Registers</text>
          <text x={324} y={230} fill="#475569" fontSize="8" fontFamily="JetBrains Mono, monospace">Read reg 1</text>
          <text x={324} y={248} fill="#475569" fontSize="8" fontFamily="JetBrains Mono, monospace">Read reg 2</text>
          <text x={324} y={272} fill="#475569" fontSize="8" fontFamily="JetBrains Mono, monospace">Write reg</text>
          <text x={324} y={298} fill="#475569" fontSize="8" fontFamily="JetBrains Mono, monospace">Write data</text>
          <text x={444} y={232} textAnchor="end" fill="#475569" fontSize="8" fontFamily="JetBrains Mono, monospace">Read data 1</text>
          <text x={444} y={272} textAnchor="end" fill="#475569" fontSize="8" fontFamily="JetBrains Mono, monospace">Read data 2</text>
          <text x={384} y={336} textAnchor="middle" fill={regWriteSig ? "#16a34a" : "#64748b"} fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            RegWrite={regWriteSig}
          </text>

          {/* Sign Extend (moved cleanly down to y=388) */}
          <ellipse cx={392} cy={388} rx={40} ry={22} fill="#f0f9ff" stroke="#0369a1" strokeWidth={1.5} />
          <text x={392} y={385} textAnchor="middle" fill="#0f172a" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">Sign</text>
          <text x={392} y={397} textAnchor="middle" fill="#0f172a" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">extend</text>
          <SignalWire d="M 432 388 L 474 388 L 474 282 L 494 282" active={hasEvent} color="#0369a1" packetKey={step} delay={0.14} />

          {/* Registers -> ALU & Data Mem */}
          <SignalWire d="M 452 228 L 542 228" active={hasEvent} color="#0369a1" packetKey={step} delay={0.14} />
          <SignalWire d="M 474 268 L 474 300 L 664 300" active={isWrite} color={memColor} packetKey={step} delay={0.16} />
          <Mux x={494} y={244} h={56} sel={`ALUSrc=${aluSrcSig}`} active={hasEvent} />
          <SignalWire d="M 518 272 L 542 272" active={hasEvent} color="#0369a1" packetKey={step} delay={0.18} />
          <AluShape x={542} y={196} w={62} h={108} label="ALU" sub="Addr" active={hasEvent} />
          <SignalWire d="M 604 250 L 664 250" active={hasEvent} color={memColor} packetKey={step} delay={0.22} />

          {/* Data Memory (L1D) */}
          <rect
            x={664}
            y={192}
            width={154}
            height={132}
            rx={5}
            fill={hasEvent ? (memColor === "#16a34a" ? "#f0fdf4" : memColor === "#d97706" ? "#fffbeb" : "#fef2f2") : "#ffffff"}
            stroke={hasEvent ? memColor : "#0f172a"}
            strokeWidth={hasEvent ? 2.4 : 1.6}
          />
          <text x={741} y={216} textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">Data Memory (L1D)</text>
          <text x={741} y={234} textAnchor="middle" fill={memColor} fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">{l1dHitRate} hit</text>
          <text x={672} y={254} fill="#475569" fontSize="8.5" fontFamily="JetBrains Mono, monospace">Address</text>
          <text x={672} y={304} fill="#475569" fontSize="8.5" fontFamily="JetBrains Mono, monospace">Write data</text>
          <text x={810} y={254} textAnchor="end" fill="#475569" fontSize="8.5" fontFamily="JetBrains Mono, monospace">Read data</text>
          {hasEvent && (
            <text x={741} y={278} textAnchor="middle" fill={memColor} fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
              {current.l1_hit ? "L1 HIT" : current.l2_hit ? "L2 HIT" : current.l3_hit ? "L3 HIT" : "DRAM MISS"}
            </text>
          )}
          <text x={741} y={184} textAnchor="middle" fill={isWrite ? memColor : "#64748b"} fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">MemWrite={memWriteSig}</text>
          <text x={741} y={338} textAnchor="middle" fill={isRead ? memColor : "#64748b"} fontSize="8.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">MemRead={memReadSig}</text>

          {/* Writeback */}
          <SignalWire d="M 818 250 L 860 250" active={isRead} color={memColor} packetKey={step} delay={0.28} />
          <Mux x={860} y={238} h={66} sel={`MemtoReg=${memToRegSig}`} active={isRead} color={memColor} />
          <SignalWire d="M 884 271 L 916 271 L 916 436 L 296 436 L 296 296 L 316 296" active={isRead} color={memColor} packetKey={step} delay={0.34} />
        </svg>
      )}

      {/* === MODE 2: 5-STAGE PIPELINED DATAPATH === */}
      {activeMode === "pipeline" && (
        <svg
          viewBox="0 0 960 300"
          style={{
            width: "100%",
            height: "auto",
            display: "block",
            background: "#f8fafc",
            borderRadius: 8,
            border: "1px solid var(--border)",
          }}
        >
          <rect width="960" height="300" fill="url(#dp-grid)" />
          {[
            { name: "IF", title: "Instr Fetch", unit: "PC + L1I", x: 30, active: hasEvent, color: "#0369a1" },
            { name: "ID", title: "Instr Decode", unit: "Reg + Ctrl", x: 215, active: hasEvent, color: "#0369a1" },
            { name: "EX", title: "Execute / Addr", unit: isBranch ? "Branch Comp" : "ALU", x: 400, active: hasEvent, color: isBranch ? memColor : "#0369a1" },
            { name: "MEM", title: "Memory Access", unit: isBranch ? `PCSrc=${pcSrcSig}` : "L1D / DTLB", x: 585, active: isRead || isWrite || isBranch, color: memColor },
            { name: "WB", title: "Write Back", unit: isRead ? "RegWrite=1" : "No WB", x: 770, active: isRead, color: "#16a34a" },
          ].map((st, idx) => (
            <g key={st.name}>
              {/* Stage Box */}
              <motion.rect
                key={`${st.name}-${step}`}
                x={st.x}
                y={52}
                width={142}
                height={172}
                rx={6}
                fill={st.active ? "#ffffff" : "#f1f5f9"}
                stroke={st.active ? st.color : "#94a3b8"}
                strokeWidth={st.active ? 2.2 : 1.4}
                initial={{ opacity: 0.7 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2, delay: idx * 0.05 }}
              />
              <rect x={st.x} y={52} width={142} height={26} rx={5} fill={st.active ? st.color : "#64748b"} />
              <text x={st.x + 71} y={69} textAnchor="middle" fill="#ffffff" fontSize="11.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                {st.name} STAGE
              </text>
              <text x={st.x + 71} y={108} textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                {st.title}
              </text>
              <text x={st.x + 71} y={132} textAnchor="middle" fill="#475569" fontSize="10" fontFamily="JetBrains Mono, monospace">
                {st.unit}
              </text>
              <text x={st.x + 71} y={196} textAnchor="middle" fill={st.active ? st.color : "#94a3b8"} fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                {st.active ? (st.name === "MEM" && isCacheMiss ? "STALLED" : "ACTIVE") : "IDLE"}
              </text>

              {/* Pipeline Register Bar between stages */}
              {idx < 4 && (
                <g>
                  <rect
                    x={st.x + 154}
                    y={44}
                    width={18}
                    height={188}
                    rx={3}
                    fill="#0f172a"
                  />
                  <text
                    x={st.x + 163}
                    y={250}
                    textAnchor="middle"
                    fill="#0f172a"
                    fontSize="9"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {["IF/ID", "ID/EX", "EX/MEM", "MEM/WB"][idx]}
                  </text>
                  <SignalWire
                    d={`M ${st.x + 142} 138 L ${st.x + 185} 138`}
                    active={st.active}
                    color={st.color}
                    packetKey={step}
                    delay={idx * 0.08}
                  />
                </g>
              )}
            </g>
          ))}
          <text x={480} y={280} textAnchor="middle" fill="#475569" fontSize="10" fontFamily="JetBrains Mono, monospace">
            {isBranch
              ? `Branch ${current.taken ? "TAKEN" : "NOT TAKEN"} · Predictor ${current.bp_ok ? "CORRECT" : "MISPREDICT (Flush IF/ID)"}`
              : hasEvent
              ? `${current.kind} @ ${current.addr} flowing through 5 pipeline stages`
              : "Step or Play trace to animate pipeline stages"}
          </text>
        </svg>
      )}

      {/* === MODE 3: HAZARD DETECTION & FORWARDING UNIT === */}
      {activeMode === "hazard" && (
        <svg
          viewBox="0 0 960 320"
          style={{
            width: "100%",
            height: "auto",
            display: "block",
            background: "#f8fafc",
            borderRadius: 8,
            border: "1px solid var(--border)",
          }}
        >
          <rect width="960" height="320" fill="url(#dp-grid)" />

          {/* Hazard Detection Unit */}
          <motion.rect
            x={190}
            y={28}
            width={220}
            height={66}
            rx={6}
            fill={isCacheMiss || isBranchMispred ? "#fef2f2" : "#ffffff"}
            stroke={isCacheMiss || isBranchMispred ? "#dc2626" : "#0f172a"}
            strokeWidth={2}
            animate={isCacheMiss || isBranchMispred ? { scale: [1, 1.02, 1] } : undefined}
            transition={{ duration: 0.9, repeat: Infinity }}
          />
          <text x={300} y={52} textAnchor="middle" fill="#dc2626" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            Hazard Detection Unit
          </text>
          <text x={300} y={74} textAnchor="middle" fill="#0f172a" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
            {isBranchMispred
              ? "Control Hazard: IF.Flush = 1"
              : isCacheMiss
              ? "Memory Stall: PCWrite=0, Bubble"
              : "Monitoring Load-Use & Control"}
          </text>

          {/* Pipeline Stages */}
          <rect x={60} y={132} width={120} height={82} rx={5} fill="#ffffff" stroke="#0f172a" strokeWidth={1.6} />
          <text x={120} y={168} textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">IF / ID</text>
          <text x={120} y={188} textAnchor="middle" fill={isBranchMispred ? "#dc2626" : "#475569"} fontSize="9" fontFamily="JetBrains Mono, monospace">
            {isBranchMispred ? "FLUSHED" : "Decoded"}
          </text>

          <AluShape x={360} y={120} w={62} h={108} label="ALU" sub="EX" active={hasEvent} />

          <rect
            x={560}
            y={132}
            width={150}
            height={82}
            rx={5}
            fill={isCacheMiss ? "#fef2f2" : "#f0fdf4"}
            stroke={memColor}
            strokeWidth={2.2}
          />
          <text x={635} y={164} textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            MEM (L1D)
          </text>
          <text x={635} y={186} textAnchor="middle" fill={memColor} fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            {isCacheMiss ? "STALL / BACKLOG" : isBranch ? `Branch ${current.bp_ok ? "OK" : "FLUSH"}` : "L1 HIT (0 stall)"}
          </text>

          <rect x={800} y={132} width={110} height={82} rx={5} fill="#ffffff" stroke="#0f172a" strokeWidth={1.6} />
          <text x={855} y={176} textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">MEM / WB</text>

          {/* Forwarding Unit */}
          <rect x={440} y={244} width={220} height={56} rx={6} fill="#eff6ff" stroke="#0284c7" strokeWidth={1.8} />
          <text x={550} y={268} textAnchor="middle" fill="#0369a1" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            Forwarding Unit
          </text>
          <text x={550} y={286} textAnchor="middle" fill="#475569" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
            EX/MEM → ALU &amp; MEM/WB → ALU
          </text>

          {/* Forwarding & Stall Wires */}
          <SignalWire d="M 300 94 L 300 112 L 120 112 L 120 132" active={isCacheMiss || isBranchMispred} color="#dc2626" dashed packetKey={step} />
          <SignalWire d="M 180 174 L 360 174" active={hasEvent} color="#0369a1" packetKey={step} />
          <SignalWire d="M 422 174 L 560 174" active={hasEvent} color={memColor} packetKey={step} delay={0.1} />
          <SignalWire d="M 710 174 L 800 174" active={!isCacheMiss} color="#16a34a" packetKey={step} delay={0.2} />
          <SignalWire d="M 635 214 L 635 232 L 550 232 L 550 244" active={hasEvent} color="#0284c7" dashed packetKey={step} delay={0.15} />
          <SignalWire d="M 440 272 L 391 272 L 391 228" active={hasEvent} color="#0284c7" dashed packetKey={step} delay={0.22} />
        </svg>
      )}
    </div>
  );
}
