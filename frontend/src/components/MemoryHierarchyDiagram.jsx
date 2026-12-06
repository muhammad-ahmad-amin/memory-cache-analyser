import React from "react";
import { motion } from "framer-motion";

function formatBytes(bytes) {
  if (!bytes) return "—";
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(bytes % 1048576 === 0 ? 0 : 1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(bytes % 1024 === 0 ? 0 : 1)} KB`;
  return `${bytes} B`;
}

function getBottleneckLevel(missRate) {
  if (missRate == null) return "normal";
  if (missRate >= 25) return "critical";
  if (missRate >= 10) return "warn";
  return "normal";
}

function getArrowMarker(color) {
  if (color === "#16a34a") return "url(#arrow-green)";
  if (color === "#d97706") return "url(#arrow-amber)";
  if (color === "#dc2626") return "url(#arrow-red)";
  return "url(#arrow-blue)";
}

function NodeBox({
  x,
  y,
  w,
  h,
  title,
  subtitle,
  stats,
  active,
  outcomeColor,
  bottleneck = "normal",
  badgeText,
}) {
  const borderColor = active
    ? outcomeColor
    : bottleneck === "critical"
    ? "#dc2626"
    : bottleneck === "warn"
    ? "#d97706"
    : "#334155";

  const fillColor = active
    ? outcomeColor === "#16a34a"
      ? "#f0fdf4"
      : outcomeColor === "#d97706"
      ? "#fffbeb"
      : "#fef2f2"
    : "#ffffff";

  const showBadge = Boolean(badgeText || bottleneck !== "normal");
  const badgeColor = badgeText
    ? outcomeColor
    : bottleneck === "critical"
    ? "#dc2626"
    : "#d97706";

  return (
    <g>
      {bottleneck !== "normal" && (
        <motion.rect
          x={x - 4}
          y={y - 4}
          width={w + 8}
          height={h + 8}
          rx={8}
          fill="none"
          stroke={bottleneck === "critical" ? "#ef4444" : "#f59e0b"}
          strokeWidth={2}
          initial={{ opacity: 0.25 }}
          animate={{ opacity: [0.25, 0.85, 0.25] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
        />
      )}

      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={5}
        fill={fillColor}
        stroke={borderColor}
        strokeWidth={active ? 2.4 : 1.5}
      />

      {/* Header bar */}
      <rect
        x={x}
        y={y}
        width={w}
        height={24}
        rx={4}
        fill={active ? borderColor : "#0f172a"}
      />
      <rect
        x={x}
        y={y + 16}
        width={w}
        height={8}
        fill={active ? borderColor : "#0f172a"}
      />

      <text
        x={x + 10}
        y={y + 16}
        fill="#ffffff"
        fontSize="11"
        fontWeight="700"
        fontFamily="JetBrains Mono, monospace"
      >
        {title}
      </text>

      {subtitle && (
        <text
          x={x + w - 10}
          y={y + 16}
          textAnchor="end"
          fill="#e2e8f0"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          {subtitle}
        </text>
      )}

      {/* Primary stat + status badge on separate right slot */}
      {stats && (
        <text
          x={x + 10}
          y={y + 44}
          fill="#0f172a"
          fontSize="11.5"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
        >
          {stats.primary}
        </text>
      )}

      {showBadge && (
        <g>
          <rect
            x={x + w - 76}
            y={y + 31}
            width={66}
            height={17}
            rx={3}
            fill={badgeColor}
          />
          <text
            x={x + w - 43}
            y={y + 42.5}
            textAnchor="middle"
            fill="#ffffff"
            fontSize="8.5"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {badgeText || (bottleneck === "critical" ? "BACKLOG!" : "HIGH MISS")}
          </text>
        </g>
      )}

      {/* Secondary stat cleanly on its own bottom line */}
      {stats?.secondary && (
        <text
          x={x + 10}
          y={y + 66}
          fill="#475569"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          {stats.secondary}
        </text>
      )}
    </g>
  );
}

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

function BusPath({
  id,
  d,
  active,
  color,
  width = 2.2,
  label,
  labelX,
  labelY,
  packetKey,
  delay = 0,
}) {
  const { xs, ys } = parsePathPoints(d);
  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke={active ? color : "#cbd5e1"}
        strokeWidth={active ? width + 1.1 : width}
        strokeDasharray={active ? "none" : "5 3"}
        markerEnd={active ? getArrowMarker(color) : "url(#arrow-idle)"}
      />

      {active && xs.length >= 2 && (
        <motion.circle
          key={`${id}-${packetKey}`}
          r={5}
          fill={color}
          stroke="#ffffff"
          strokeWidth={1.6}
          initial={{ cx: xs[0], cy: ys[0], opacity: 0 }}
          animate={{ cx: xs, cy: ys, opacity: [0, 1, 1, 0] }}
          transition={{ duration: 0.5, delay, ease: "linear" }}
        />
      )}

      {label && (
        <g>
          <rect
            x={labelX - 30}
            y={labelY - 9}
            width={60}
            height={16}
            rx={3}
            fill="#ffffff"
            stroke={active ? color : "#cbd5e1"}
            strokeWidth={1}
          />
          <text
            x={labelX}
            y={labelY + 2}
            textAnchor="middle"
            fill={active ? color : "#64748b"}
            fontSize="9"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {label}
          </text>
        </g>
      )}
    </g>
  );
}

export default function MemoryHierarchyDiagram({ caches, config, current, step }) {
  const l1i = caches?.l1i;
  const l1d = caches?.l1d;
  const l2 = caches?.l2;
  const l3 = caches?.l3;
  const dtlb = caches?.dtlb;
  const itlb = caches?.itlb;

  const hasEvent = Boolean(current);
  const isBranch = current?.kind === "BRANCH";
  const isData = current?.kind === "READ" || current?.kind === "WRITE";

  const hitLevel = !isData
    ? null
    : current.l1_hit
    ? "L1"
    : current.l2_hit
    ? "L2"
    : current.l3_hit
    ? "L3"
    : "DRAM";

  const outcomeColor = isBranch
    ? current.bp_ok
      ? "#16a34a"
      : "#dc2626"
    : hitLevel === "L1"
    ? "#16a34a"
    : hitLevel === "L2" || hitLevel === "L3"
    ? "#d97706"
    : "#dc2626";

  const tlbMiss = isData && !current.tlb_hit;
  const l2Active = hitLevel === "L2" || hitLevel === "L3" || hitLevel === "DRAM";
  const l3Active = hitLevel === "L3" || hitLevel === "DRAM";
  const dramActive = hitLevel === "DRAM";

  const l1ToL2Width = l1d?.misses > 1000 ? 3.2 : 2.2;
  const l2ToL3Width = l2?.misses > 500 ? 3.2 : 2.2;
  const l3ToDramWidth = l3?.misses > 200 ? 3.6 : 2.2;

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
          <h3 style={{ margin: 0 }}>Memory Hierarchy &amp; Data-Transfer Diagram</h3>
          <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
            CPU → TLB → L1 → L2 → L3 → DRAM architecture with live packet flow &amp; backlog alerts
          </span>
        </div>

        {hasEvent && (
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span className="pill" style={{ background: "#f1f5f9", color: "#0f172a" }}>
              {current.kind} {current.addr}
            </span>
            <span
              className={`pill ${
                isBranch
                  ? current.bp_ok
                    ? "ok"
                    : "miss"
                  : hitLevel === "L1"
                  ? "ok"
                  : hitLevel === "DRAM"
                  ? "miss"
                  : "warn"
              }`}
            >
              {isBranch
                ? current.bp_ok
                  ? `Branch ${current.taken ? "Taken" : "NT"} · Predicted`
                  : "Branch Mispredict → Flush"
                : hitLevel === "L1"
                ? "Served by L1D (~4 cyc)"
                : hitLevel === "L2"
                ? "L1 Miss → L2 Hit (~12 cyc)"
                : hitLevel === "L3"
                ? "L2 Miss → L3 Hit (~40 cyc)"
                : "L3 Miss → DRAM Fetch (~200 cyc)"}
            </span>
          </div>
        )}
      </div>

      <svg
        viewBox="0 0 960 485"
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
          {[
            { id: "arrow-idle", fill: "#94a3b8" },
            { id: "arrow-green", fill: "#16a34a" },
            { id: "arrow-amber", fill: "#d97706" },
            { id: "arrow-red", fill: "#dc2626" },
            { id: "arrow-blue", fill: "#0369a1" },
          ].map((m) => (
            <marker
              key={m.id}
              id={m.id}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill={m.fill} />
            </marker>
          ))}

          <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              stroke="rgba(148, 163, 184, 0.14)"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        <rect width="960" height="485" fill="url(#grid)" />

        {/* === BUS CONNECTIONS === */}
        {/* CPU -> ITLB */}
        <BusPath
          id="cpu-itlb"
          d="M 330 58 L 132 58 L 132 128"
          active={isBranch}
          color="#0369a1"
          label="VA→PA"
          labelX={230}
          labelY={58}
          packetKey={step}
        />

        {/* CPU -> DTLB */}
        <BusPath
          id="cpu-dtlb"
          d="M 630 58 L 828 58 L 828 128"
          active={isData}
          color={tlbMiss ? "#dc2626" : "#16a34a"}
          label={tlbMiss ? "PT WALK" : "VA→PA"}
          labelX={730}
          labelY={58}
          packetKey={step}
        />

        {/* CPU -> L1I */}
        <BusPath
          id="cpu-l1i"
          d="M 410 96 L 410 112 L 352 112 L 352 128"
          active={isBranch}
          color="#0369a1"
          packetKey={step}
        />

        {/* CPU -> L1D */}
        <BusPath
          id="cpu-l1d"
          d="M 550 96 L 550 112 L 608 112 L 608 128"
          active={isData}
          color={outcomeColor}
          label="~4 cyc"
          labelX={645}
          labelY={112}
          packetKey={step}
        />

        {/* L1I -> L2 */}
        <BusPath
          id="l1i-l2"
          d="M 352 214 L 352 238 L 420 238 L 420 260"
          active={false}
          color="#64748b"
          packetKey={step}
        />

        {/* L1D -> L2 */}
        <BusPath
          id="l1d-l2"
          d="M 608 214 L 608 238 L 540 238 L 540 260"
          active={l2Active}
          color={outcomeColor}
          width={l1ToL2Width}
          label="~12 cyc"
          labelX={648}
          labelY={238}
          packetKey={step}
          delay={0.12}
        />

        {/* L2 -> L3 */}
        <BusPath
          id="l2-l3"
          d="M 480 342 L 480 384"
          active={l3Active}
          color={outcomeColor}
          width={l2ToL3Width}
          label="~40 cyc"
          labelX={526}
          labelY={363}
          packetKey={step}
          delay={0.22}
        />

        {/* L3 -> DRAM */}
        <BusPath
          id="l3-dram"
          d="M 620 425 L 706 425"
          active={dramActive}
          color="#dc2626"
          width={l3ToDramWidth}
          label="~200 cyc"
          labelX={663}
          labelY={405}
          packetKey={step}
          delay={0.32}
        />

        {/* === HARDWARE BLOCKS === */}
        {/* CPU Core */}
        <NodeBox
          x={330}
          y={20}
          w={300}
          h={76}
          title="CPU CORE"
          subtitle="Fetch / Load-Store"
          stats={{
            primary: hasEvent
              ? `${current.kind} @ Line ${current.line || "?"}`
              : "Pipeline Idle",
            secondary: hasEvent
              ? `Addr: ${current.addr}`
              : "Step or Play trace to animate",
          }}
          active={hasEvent}
          outcomeColor={outcomeColor}
        />

        {/* ITLB */}
        <NodeBox
          x={40}
          y={132}
          w={185}
          h={82}
          title="ITLB"
          subtitle={`${config?.itlb_entries || 64} ent`}
          stats={{
            primary: itlb ? `${itlb.hit_rate.toFixed(1)}% hit` : "—",
            secondary: itlb ? `Misses: ${itlb.misses.toLocaleString()}` : "Instruction TLB",
          }}
          active={false}
          outcomeColor="#0369a1"
          bottleneck={getBottleneckLevel(itlb?.miss_rate)}
        />

        {/* L1I Cache */}
        <NodeBox
          x={250}
          y={132}
          w={205}
          h={82}
          title="L1I CACHE"
          subtitle={`${formatBytes(config?.l1i_size)} · ${config?.l1i_assoc || 8}w`}
          stats={{
            primary: l1i ? `${l1i.hit_rate.toFixed(1)}% hit` : "—",
            secondary: l1i ? `Misses: ${l1i.misses.toLocaleString()}` : "Instruction",
          }}
          active={isBranch || current?.ifetch_hit === false}
          outcomeColor={current?.ifetch_hit === false ? "#dc2626" : "#0369a1"}
          bottleneck={getBottleneckLevel(l1i?.miss_rate)}
          badgeText={
            isBranch
              ? current.bp_ok
                ? "PRED OK"
                : "FLUSH"
              : current?.ifetch_hit === false
              ? "L1I MISS"
              : undefined
          }
        />

        {/* L1D Cache */}
        <NodeBox
          x={505}
          y={132}
          w={205}
          h={82}
          title="L1D CACHE"
          subtitle={`${formatBytes(config?.l1d_size)} · ${config?.l1d_assoc || 8}w`}
          stats={{
            primary: l1d ? `${l1d.hit_rate.toFixed(1)}% hit` : "—",
            secondary: l1d
              ? `Misses: ${l1d.misses.toLocaleString()} (${l1d.miss_rate.toFixed(1)}%)`
              : "Data",
          }}
          active={isData}
          outcomeColor={hitLevel === "L1" ? "#16a34a" : "#dc2626"}
          bottleneck={getBottleneckLevel(l1d?.miss_rate)}
          badgeText={
            isData ? (hitLevel === "L1" ? "L1 HIT" : "L1 MISS") : undefined
          }
        />

        {/* DTLB */}
        <NodeBox
          x={735}
          y={132}
          w={185}
          h={82}
          title="DTLB"
          subtitle={`${config?.dtlb_entries || 64} ent`}
          stats={{
            primary: dtlb ? `${dtlb.hit_rate.toFixed(1)}% hit` : "—",
            secondary: dtlb ? `Misses: ${dtlb.misses.toLocaleString()}` : "Data TLB",
          }}
          active={isData}
          outcomeColor={tlbMiss ? "#dc2626" : "#16a34a"}
          bottleneck={getBottleneckLevel(dtlb?.miss_rate)}
          badgeText={isData ? (tlbMiss ? "TLB MISS" : "TLB HIT") : undefined}
        />

        {/* L2 Unified Cache */}
        <NodeBox
          x={340}
          y={260}
          w={280}
          h={82}
          title="L2 UNIFIED CACHE"
          subtitle={`${formatBytes(config?.l2_size)} · ${config?.l2_assoc || 8}w`}
          stats={{
            primary: l2 ? `${l2.hit_rate.toFixed(1)}% hit` : "—",
            secondary: l2
              ? `Acc: ${l2.accesses.toLocaleString()} · Miss: ${l2.misses.toLocaleString()}`
              : "Unified L2",
          }}
          active={l2Active}
          outcomeColor={hitLevel === "L2" ? "#d97706" : "#dc2626"}
          bottleneck={getBottleneckLevel(l2?.miss_rate)}
          badgeText={
            l2Active ? (hitLevel === "L2" ? "L2 HIT" : "L2 MISS") : undefined
          }
        />

        {/* L3 Shared Cache */}
        <NodeBox
          x={340}
          y={384}
          w={280}
          h={82}
          title="L3 SHARED CACHE"
          subtitle={`${formatBytes(config?.l3_size)} · ${config?.l3_assoc || 16}w`}
          stats={{
            primary: l3 ? `${l3.hit_rate.toFixed(1)}% hit` : "—",
            secondary: l3
              ? `Acc: ${l3.accesses.toLocaleString()} · Miss: ${l3.misses.toLocaleString()}`
              : "Shared L3",
          }}
          active={l3Active}
          outcomeColor={hitLevel === "L3" ? "#d97706" : "#dc2626"}
          bottleneck={getBottleneckLevel(l3?.miss_rate)}
          badgeText={
            l3Active ? (hitLevel === "L3" ? "L3 HIT" : "L3 MISS") : undefined
          }
        />

        {/* Main Memory (DRAM) */}
        <NodeBox
          x={710}
          y={384}
          w={210}
          h={82}
          title="MAIN MEMORY"
          subtitle="DRAM"
          stats={{
            primary: l3 ? `${l3.misses.toLocaleString()} fetches` : "—",
            secondary: "Off-chip memory bus",
          }}
          active={dramActive}
          outcomeColor="#dc2626"
          bottleneck={l3?.misses > 500 ? "critical" : "normal"}
          badgeText={dramActive ? "DRAM READ" : undefined}
        />
      </svg>

      {/* Textbook Legend */}
      <div
        style={{
          display: "flex",
          gap: 16,
          flexWrap: "wrap",
          fontSize: "0.75rem",
          color: "#475569",
          marginTop: 10,
        }}
      >
        <span>
          <strong style={{ color: "#16a34a" }}>● Green Packet</strong>: L1 / TLB Fast Hit (~4 cyc)
        </span>
        <span>
          <strong style={{ color: "#d97706" }}>● Amber Packet</strong>: L2 / L3 Cache Fill (~12–40 cyc)
        </span>
        <span>
          <strong style={{ color: "#dc2626" }}>● Red Packet</strong>: DRAM Fetch / TLB Miss (~200 cyc)
        </span>
        <span>
          <strong style={{ color: "#ef4444" }}>▭ Pulsing Halo</strong>: Backlog / High-Miss Bottleneck
        </span>
      </div>
    </div>
  );
}
