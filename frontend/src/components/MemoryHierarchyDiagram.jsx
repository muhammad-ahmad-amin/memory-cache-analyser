import React from "react";
import {
  Board,
  Module,
  Label,
  Bus,
  Readout,
  cyan,
  mint,
  amber,
  muted,
  copper,
} from "./Hardware";

const capacity = (bytes) =>
  bytes >= 1048576 ? bytes / 1048576 + " MB" : bytes / 1024 + " KB";
const descriptions = {
  itlb: "Translates the instruction address.",
  dtlb: "Translates the data address using 4 KB pages.",
  l1i: "Supplies instructions to the front end.",
  l1d: "The first place the core looks for a load or store.",
  l2: "Handles misses from both first-level caches.",
  l3: "The last cache before main memory.",
};

export default function MemoryHierarchyDiagram({
  event: e,
  config,
  caches,
  route,
  path,
  phase: index,
  inspect,
  select,
}) {
  const branch = e.kind === "BRANCH";
  const depth = branch ? 0 : route.length - 1;
  const step = path[index];
  const phase = branch ? index : step.at >= 5
    ? (step.back ? 2 * depth + 1 - (step.at - 4) : step.at - 4)
    : step.back ? 2 * depth + 1 : step.at === 3 ? -1 : 0;
  const returning = phase > depth && !branch;
  const active = returning ? depth * 2 + 1 - phase : phase;
  const current = branch
    ? phase === 0
      ? "itlb"
      : phase === 1
        ? "l1i"
        : "core"
    : phase < 0
      ? "dtlb"
      : ["core", "l1d", "l2", "l3", "dram"][active];
  const info = typeof inspect === "string" ? inspect : current;
  const stats = caches?.[info];
  const fetch = e.ifetch_hit ? "Hit" : "Miss";
  const state = (level) =>
    level > depth
      ? "Idle"
      : active === level && returning
        ? level === depth
          ? "Send"
          : "Fill"
        : level > phase
          ? "Pending"
          : level === depth
            ? "Hit"
            : "Miss";
  function unit(key, x, y, name, status, h = 108) {
    const tlb = key.endsWith("tlb");
    const idle = status === "Idle";
    const sub = tlb
      ? config[key + "_entries"] + " entries"
      : capacity(config[key + "_size"]) +
        " · " +
        config[key + "_assoc"] +
        " way";
    return (
      <Module
        {...{ x, y, h, name, status, sub }}
        w={key === "l2" || key === "l3" ? 110 : 122}
        tone={status === "Miss" ? amber : status === "Pending" ? cyan : mint}
        lit={!idle}
        selected={inspect === key}
        highlight={!inspect && current === key}
        onSelect={() => select(key)}
      />
    );
  }
  function link(level, d, back) {
    if (level > depth) return <Bus d={d} />;
    const start = level - 1;
    const reverseStart = 2 * depth + 1 - level;
    return (
      <>
        <Bus d={d} start={start + 0.04} stop={start + 0.99} />
        <Bus
          d={back}
          tone={mint}
          reverse
          start={reverseStart + 0.04}
          stop={reverseStart + 0.99}
        />
      </>
    );
  }
  const ram = depth === 4;
  const dramText = ram
    ? returning
      ? "Return"
      : phase === 4
        ? "Fetch"
        : "Pending"
    : "Idle";
  const focusName = {
    core: "CPU core",
    dram: "Main memory",
    itlb: "ITLB",
    dtlb: "DTLB",
    l1i: "L1I",
    l1d: "L1D",
    l2: "L2",
    l3: "L3",
  }[info];
  return (
    <>
      <Board title="Memory hierarchy. Select a chip to inspect its statistics.">
        <rect
          x="20"
          y="41"
          width="783"
          height="342"
          rx="16"
          stroke="#3d5871"
          strokeWidth="1.5"
          fill="#edf6f6"
          fillOpacity=".66"
        />
        <Label x={38} y={29} align="start">
          PROCESSOR PACKAGE
        </Label>
        <Label x={879} y={29}>
          DIMM
        </Label>
        <Label x={193} y={69} align="start" color={copper}>
          INSTRUCTION FETCH
        </Label>
        <Label x={193} y={245} align="start" color={cyan}>
          DATA ACCESS
        </Label>
        <Label x={644} y={105}>
          UNIFIED CACHE
        </Label>
        <Bus d="M102 152 V132 H188" tone={copper} start={0} stop={0.38} />
        <Bus d="M314 132 H351" tone={copper} start={0.38} stop={0.8} />
        <Bus
          d="M477 132 H492 L516 156 V175 H524"
          tone={copper}
          start={!e.ifetch_hit ? 0.8 : null}
          stop={1.25}
        />
        <Bus
          d="M102 279 V304 H188"
          start={branch ? null : e.tlb_hit ? 0 : -1}
          stop={e.tlb_hit ? 0.5 : -0.2}
        />
        <Bus
          d="M314 304 H350"
          start={branch ? null : e.tlb_hit ? 0.5 : 0.04}
          stop={0.99}
        />
        <Bus
          d="M392 372 V376 H83 V286"
          start={branch ? null : depth * 2 + 0.04}
          stop={depth * 2 + 0.99}
          tone={mint}
        />
        {link(
          2,
          "M477 304 H492 L508 288 V247 H524",
          "M481 325 H500 L518 307 V262 H520",
        )}
        {link(3, "M634 202 H667", "M638 224 H671")}
        {link(4, "M781 202 H825", "M785 224 H829")}
        <Module
          x={102}
          y={215}
          h={134}
          w={116}
          name="CPU core"
          shape="core"
          sub={branch ? "Branch" : e.kind === "WRITE" ? "Store" : "Load"}
          status={
            branch
              ? e.bp_ok
                ? "Correct"
                : "Flush"
              : returning && active === 0
                ? "Complete"
                : "Execute"
          }
          highlight={!inspect && current === "core"}
          selected={inspect === "core"}
          onSelect={() => select("core")}
        />
        {unit("itlb", 253, 132, "ITLB", e.itlb_hit ? "Hit" : "Miss")}
        {unit("l1i", 416, 132, "L1I", fetch)}
        {unit(
          "dtlb",
          253,
          312,
          "DTLB",
          branch ? "Idle" : !e.tlb_hit ? "Miss" : "Hit",
        )}
        {unit("l1d", 416, 312, "L1D", state(1))}
        {unit("l2", 579, 214, "L2", state(2), 156)}
        {unit("l3", 726, 214, "L3", state(3), 156)}
        <Label x={579} y={323} color={depth === 2 ? mint : muted}>
          12 cyc
        </Label>
        <Label x={726} y={323} color={depth === 3 ? mint : muted}>
          40 cyc
        </Label>
        <g
          role="button"
          tabIndex={0}
          aria-pressed={inspect === "dram"}
          aria-label="Inspect DRAM"
          className="die-module"
          onClick={() => select("dram")}
          onKeyDown={(ev) => {
            if (["Enter", " "].includes(ev.key)) {
              ev.preventDefault();
              select("dram");
            }
          }}
        >
          <rect
            className="die-rim"
            x="829"
            y="51"
            width="105"
            height="320"
            rx="6"
            fill="url(#dimm)"
            stroke={inspect === "dram" ? "#17496a" : ram ? mint : "#48716d"}
            strokeWidth="1.6"
          />
          <rect x="833" y="57" width="9" height="308" fill="url(#contacts)" />
          {Array.from({ length: 8 }, (_, j) => (
            <g
              key={j}
              transform={`translate(${850 + 39 * (j % 2)} ${64 + Math.floor(j / 2) * 53 + (j >= 4 ? 85 : 0)})`}
            >
              <rect
                width="33"
                height="43"
                rx="2"
                fill="#649f94"
                stroke="#55706d"
              />
              <rect x="3" y="3" width="27" height="37" rx="2" fill="#a8d4c6" />
              <circle cx="8" cy="9" r="1.6" fill="#8295a6" />
              <path d="M8 24 H24 M8 29 H19" stroke="#53616d" />
            </g>
          ))}
          <text
            x="885"
            y="201"
            fill="#194866"
            fontSize="19"
            fontWeight="650"
            textAnchor="middle"
          >
            DRAM
          </text>
          <Label x={885} y={222}>
            200 cyc
          </Label>
          <Label x={885} y={244} color={ram ? mint : muted}>
            {dramText}
          </Label>
        </g>
        <Label x={40} y={414} align="start" color={copper}>
          ● Fetch
        </Label>
        <Label x={178} y={414} align="start" color={cyan}>
          ● Request
        </Label>
        <Label x={335} y={414} align="start" color={mint}>
          ● Return / hit
        </Label>
        <Label x={534} y={414} align="start" color={amber}>
          ● Miss
        </Label>
        <Label x={930} y={414} align="end">
          SELECT A CHIP
        </Label>
      </Board>
      <Readout
        name={focusName}
        reset={inspect ? () => select(null) : null}
        text={
          stats
            ? descriptions[info] +
              " Run hit rate " +
              stats.hit_rate.toFixed(1) +
              "% · " +
              stats.misses.toLocaleString() +
              " misses."
            : info === "dram"
              ? "A last-level miss costs 200 modeled cycles. " +
                caches.l3.misses.toLocaleString() +
                " requests reached DRAM in this run."
              : branch
                ? "This branch uses the instruction path. The data cache stays idle."
                : "Address " +
                  e.addr +
                  " maps to L1D set " +
                  e.set +
                  ", way " +
                  e.way +
                  "."
        }
      />
    </>
  );
}
