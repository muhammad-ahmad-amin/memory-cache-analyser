import React from "react";
import {
  Board,
  Bus,
  Label,
  Module,
  Readout,
  cyan,
  mint,
  amber,
  copper,
  muted,
  coral,
} from "./Hardware";

const stages = ["FETCH", "DECODE", "EXECUTE", "MEMORY", "WRITEBACK"];
const names = ["Fetch", "Decode", "Execute", "Memory", "Writeback"];
const modes = [
  ["unified", "Full CPU"],
  ["auto", "Auto"],
  ["control", "Control"],
  ["pipeline", "5-stage pipeline"],
  ["hazard", "Hazards"],
];
const center = (i) => 112 + 184 * i;

export default function CpuDatapathDiagram({
  event: e,
  route,
  phase,
  steps,
  mode,
  setMode,
  inspect,
  select,
}) {
  const branch = e.kind === "BRANCH",
    read = e.kind === "READ",
    store = e.kind === "WRITE";
  const flush = branch && !e.bp_ok;
  const stall = e.stall_cycles > 0;
  const focus =
    mode === "auto"
      ? stall || e.dependency
        ? "hazard"
        : branch
          ? "control"
          : "pipeline"
      : mode;
  const dest = route.at(-1).name;
  const memActive = !branch && phase >= 1 && phase < steps;
  const active =
    phase < 0
      ? 3
      : phase === 0
        ? 0
        : phase === 1
          ? 1
          : branch
            ? 2
            : memActive || store
              ? 3
              : 4;
  const status = [
    e.ifetch_hit ? "L1I hit" : "L1I miss",
    read ? "Load" : store ? "Store" : "Branch",
    branch ? (e.taken ? "Taken" : "Not taken") : "Address",
    branch ? "Bypass" : dest,
    read ? "RegWrite" : "Idle",
  ];
  const notes = [
    "PC " +
      e.ip +
      " · " +
      (e.itlb_hit
        ? "Instruction translation hit."
        : "Instruction translation missed."),
    "Decode selects " +
      (branch
        ? "the branch comparator."
        : read
          ? "a load and register write."
          : "a store with no register writeback."),
    branch
      ? "Branch target " +
        e.addr +
        ". " +
        (flush ? "Misprediction redirects fetch." : "Prediction was correct.")
      : "Effective address " +
        e.addr +
        " · Set " +
        e.set +
        " · Way " +
        e.way +
        ".",
    branch
      ? "Branches bypass the data cache."
      : (e.tlb_hit ? "Translation hit. " : "Translation miss. ") +
        dest +
        " serves this " +
        (read ? "load." : "store.") +
        " " +
        e.stall_cycles +
        " modeled stall cycles.",
    read
      ? "The loaded value is routed back to the register file."
      : "No destination register write is modeled for this event.",
  ];
  const hazard = flush
    ? "Flush"
    : stall
      ? "Stall"
      : e.dependency
        ? "RAW"
        : "Clear";
  const latch = ["IF / ID", "ID / EX", "EX / MEM", "MEM / WB"];
  const detail =
    focus === "control"
      ? "MemRead " +
        Number(read) +
        "   ·   MemWrite " +
        Number(store) +
        "   ·   RegWrite " +
        Number(read) +
        "   ·   Branch " +
        Number(branch) +
        "   ·   PCSrc " +
        Number(branch && e.taken)
      : focus === "hazard"
        ? (stall
            ? hazard + " adds " + e.stall_cycles + " modeled cycles. "
            : "No modeled stall. ") +
          (e.dependency
            ? "Adjacent register dependency detected. Forwarding is possible."
            : "No adjacent general-purpose register dependency.")
        : notes[active];
  const last = steps;
  return (
    <>
      <div className="cpu-modes">
        {modes.map(([id, title]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              select(null);
              setMode(id);
            }}
            aria-pressed={mode === id}
          >
            {title}
          </button>
        ))}
      </div>
      <Board
        focus={focus}
        title="Five-stage CPU datapath. Select a stage to inspect the current instruction."
      >
        {stages.map((s, i) => (
          <g key={s}>
            <rect
              x={center(i) - 87}
              y="16"
              width="174"
              height="398"
              rx="8"
              fill={active === i ? "#bde6ef" : "#e7f0ed"}
              fillOpacity={active === i ? 0.74 : 0.38}
              stroke={active === i ? "#38769b" : "#bacfda"}
              strokeDasharray={active === i ? undefined : "3 5"}
            />
            <Label x={center(i)} y={42} color={active === i ? cyan : muted}>
              0{i + 1} {s}
            </Label>
          </g>
        ))}
        <g className="control-bus">
          <Bus
            d="M112 155 V106 H235"
            start={0}
            stop={0.38}
            tone={copper}
            dashed
          />
          <Bus
            d="M357 106 H480 V154"
            start={0.35}
            stop={1}
            tone={copper}
            dashed
          />
          <Bus
            d="M357 88 H664 V155"
            start={!branch ? 0.4 : null}
            stop={1.4}
            tone={copper}
            dashed
          />
          <Bus
            d="M357 74 H848 V155"
            start={read ? 0.5 : null}
            stop={1.55}
            tone={copper}
            dashed
          />
        </g>
        <g className="operand-bus">
          <Bus d="M177 211 H227" start={0} stop={0.6} />
          <Bus d="M361 211 H433" start={0.6} stop={1.2} />
          <Bus d="M538 211 H595" start={!branch ? 1.2 : null} stop={1.9} />
          <Bus
            d="M729 211 H779"
            start={read ? last - 0.9 : null}
            stop={last + 0.12}
            tone={mint}
          />
          <Bus
            d="M848 269 V387 H296 V269"
            start={read ? last + 0.12 : null}
            stop={last + 1.55}
            tone={mint}
          />
        </g>
        <g className="hazard-bus">
          <Bus
            d="M480 274 V350 H112 V269"
            start={branch ? 2 : null}
            stop={3.9}
            tone={flush ? coral : copper}
          />
          <Bus
            d="M664 269 V315 H541"
            start={stall && !branch ? 1.9 : null}
            stop={2.8}
            tone={amber}
            dashed
          />
          <Bus
            d="M419 315 H390 V254 H361"
            start={stall ? 2.8 : null}
            stop={3.65}
            tone={flush ? coral : amber}
            dashed
          />
          <Bus
            d="M848 269 V350 H578 V244 H538"
            start={e.dependency ? 0.7 : null}
            stop={1.5}
            tone={amber}
            dashed
          />
        </g>
        <g opacity={focus === "pipeline" ? 0.64 : 1}>
          <rect
            x="235"
            y="62"
            width="122"
            height="67"
            rx="7"
            fill="#fff0dc"
            stroke={copper}
          />
          <text
            x="296"
            y="88"
            fill="#194866"
            textAnchor="middle"
            fontWeight="600"
            fontSize="17"
          >
            Control
          </text>
          <Label x={296} y={111} color={copper}>
            {read ? "MR · RW" : store ? "MW" : "BR · PC"}
          </Label>
        </g>
        {latch.map((name, i) => (
          <g key={name}>
            <rect
              x={center(i) + 87}
              y="161"
              width="10"
              height="102"
              rx="3"
              fill={
                flush && i < 2
                  ? coral
                  : focus === "pipeline"
                    ? cyan
                    : "url(#alloy)"
              }
            />
            <Label
              x={center(i) + 92}
              y={286}
              color={flush && i < 2 ? coral : muted}
            >
              {flush && i < 2 ? "FLUSH" : name}
            </Label>
          </g>
        ))}
        {[0, 1, 3, 4].map((i) => (
          <Module
            key={i}
            x={center(i)}
            y={212}
            w={130}
            h={116}
            name={["PC + L1I", "Registers", "", "L1D", "WB mux"][i]}
            sub={
              [
                "Instruction",
                "Read ports",
                "",
                branch ? "No access" : read ? "Load" : "Store",
                read ? "Data in" : "No write",
              ][i]
            }
            status={status[i]}
            tone={i === 3 && stall ? amber : i === 4 ? mint : cyan}
            lit={i < 3 || (i === 3 ? !branch : read)}
            selected={inspect === i}
            onSelect={() => select(i)}
          />
        ))}
        <g
          className="die-module"
          role="button"
          tabIndex={0}
          aria-label="Execute ALU"
          aria-pressed={inspect === 2}
          onClick={() => select(2)}
          onKeyDown={(ev) => {
            if (["Enter", " "].includes(ev.key)) {
              ev.preventDefault();
              select(2);
            }
          }}
        >
          <path
            className="die-rim"
            d="M422 147 L538 175 V249 L422 277 V230 L442 211 L422 192 Z"
            fill="url(#ceramic)"
            stroke={inspect === 2 ? "#17496a" : cyan}
            strokeWidth="2"
          />
          <text
            x="486"
            y="208"
            fill="#194866"
            textAnchor="middle"
            fontSize="22"
            fontWeight="bold"
          >
            ALU
          </text>
          <text x="486" y="231" fill={cyan} textAnchor="middle" fontSize="15">
            {status[2]}
          </text>
        </g>
        <rect
          x="419"
          y="296"
          width="122"
          height="38"
          rx="6"
          fill="#fdf6e8"
          stroke={flush ? coral : stall ? amber : muted}
        />
        <Label x={480} y={320} color={flush ? coral : stall ? amber : mint}>
          {hazard}
          {stall ? " +" + e.stall_cycles : ""}
        </Label>
        {focus === "control" && (
          <>
            <Label x={189} y={97} color={copper}>
              OPCODE
            </Label>
            <Label x={534} y={123} color={copper}>
              ALUSrc {Number(!branch)}
            </Label>
            <Label x={716} y={121} color={copper}>
              {read ? "READ" : store ? "WRITE" : "OFF"}
            </Label>
            <Label x={891} y={121} color={copper}>
              RW {Number(read)}
            </Label>
          </>
        )}
        {focus === "pipeline" &&
          stages.map((_, i) => (
            <Label
              key={i}
              x={center(i)}
              y={i === 1 ? 146 : 139}
              color={active === i ? cyan : muted}
            >
              {i === active
                ? i === 3 && memActive && stall
                  ? "WAIT"
                  : "ACTIVE"
                : (i > 2 && branch) || (i === 4 && store)
                  ? "BYPASS"
                  : i < active
                    ? "DONE"
                    : "READY"}
            </Label>
          ))}
        {focus === "hazard" && (
          <>
            <Label x={110} y={87} color={flush ? coral : muted}>
              {flush ? "FLUSH" : "PC READY"}
            </Label>
            <Label x={654} y={126} color={stall ? amber : mint}>
              {stall && !branch ? "WAIT +" + e.stall_cycles : "NO WAIT"}
            </Label>
            <Label x={844} y={126} color={e.dependency ? amber : muted}>
              {e.dependency ? "RAW POSSIBLE" : "NO RAW"}
            </Label>
          </>
        )}
        <Label x={192} y={340} color={branch ? copper : muted}>
          PC REDIRECT
        </Label>
        <Label x={712} y={340} color={e.dependency ? amber : muted}>
          FORWARDING
        </Label>
        <Label x={568} y={377} color={read ? mint : muted}>
          REGISTER WRITEBACK
        </Label>
      </Board>
      <Readout
        name={
          inspect != null
            ? names[inspect]
            : focus === "hazard"
              ? "Hazards"
              : focus === "control"
                ? "Control signals"
                : names[active]
        }
        text={inspect != null ? notes[inspect] : detail}
        reset={inspect != null ? () => select(null) : null}
      />
    </>
  );
}
