import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  FileCode2,
  ListFilter,
  Calculator,
  Cpu,
  Check,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { walk } from "../route";
import "./trace-board.css";

const cpu = ["Fetch", "Decode", "Execute", "Memory", "Finish"];
const icons = [FileCode2, ListFilter, Calculator, Cpu, Check];
const memory = ["RAM", "L3", "L2", "L1"];
const labels = ["Main memory", "Shared cache", "Larger cache", "Closest cache"];
const size = (bytes) =>
  bytes >= 1048576 ? bytes / 1048576 + " MB" : bytes / 1024 + " KB";
export default function TraceBoard({
  event,
  config = {},
  playing,
  speed = 1,
  onFinish,
  onPause,
  position,
  total,
  source,
  sample = false,
  phase,
  onStep,
}) {
  const path = walk(event);
  const [localStep, setLocalStep] = useState(0);
  const i = phase ?? localStep;
  const setI = onStep ?? setLocalStep;
  const step = path[i];
  const branch = event.kind === "BRANCH";
  const write = event.kind === "WRITE";
  const returning = step.back;
  const passed = path.slice(0, i + 1);
  const last = i === path.length - 1;
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(
      () => (last ? onFinish() : setI(i + 1)),
      (last ? 2200 : 1350) / speed,
    );
    return () => clearTimeout(timer);
  }, [i, playing, speed, last, onFinish, setI]);
  const go = (n) => {
    onPause();
    setI(n);
  };
  const title = branch ? "Branch" : write ? "Write" : "Read";
  const active = step.at;
  const names = branch
    ? ["Fetch", "Predict", "Check", "Update", "Finish"]
    : cpu;
  const lookup = passed.filter((s) => s.at >= 5 && !s.back);
  return (
    <section className="journey" aria-label="CPU and memory playback">
      <div className="journey-top">
        <span>
          {sample
            ? "Example"
            : title +
              " " +
              position.toLocaleString() +
              " of " +
              total.toLocaleString()}
        </span>
        <strong>
          {!branch && event.tlb_hit === false && event.stall_cycles > 40
            ? "40 address + " + (event.stall_cycles - 40) + " memory = " + event.stall_cycles + " extra cycles"
            : event.stall_cycles
            ? event.stall_cycles + " extra cycles"
            : "No extra cycles"}
        </strong>
      </div>
      {source && (
        <div className="source-strip">
          <span>{sample ? "C++" : "Line " + event.line}</span>
          <code>{source.trim()}</code>
        </div>
      )}
      <div className="journey-map">
        <div className="map-heading">
          CPU{" "}
          <span>
            {branch
              ? "Decide which instruction comes next"
              : write
                ? "Store a value"
                : "Load a value"}
          </span>
        </div>
        <div className="cpu-row">
          {names.map((name, j) => {
            const Icon = icons[j],
              seen = passed.some((s) => s.at === j);
            return (
              <React.Fragment key={j}>
                {j > 0 && (
                  <ArrowRight className={seen ? "crossed" : ""} aria-hidden />
                )}
                <div
                  className={
                    "station " + (active === j ? "here" : seen ? "seen" : "")
                  }
                >
                  <div className="glyph">
                    <Icon size={24} />
                  </div>
                  <b>{name}</b>
                </div>
              </React.Fragment>
            );
          })}
          {sample && <i
            aria-hidden
            className="runner"
            style={{
              left: 7 + 21.5 * (active > 4 ? 3 : active) + "%",
              opacity: active <= 4 ? 1 : 0,
            }}
          />}
        </div>
        <div className="map-heading lower">
          Memory{" "}
          <span>
            {branch
              ? "No data needed"
              : returning
                ? "Data travels back to the CPU"
                : active === 8 ? "All three caches missed"
                : step.status === "Hit" ? "Found in cache"
                : step.status === "Miss" ? "Check " + memory[7 - active] + " next"
                : "Check the closest cache first"}
          </span>
          {!branch && (
            <div
              className={
                "bridge " + (active >= 5 || returning ? "crossed" : "")
              }
            >
              {returning ? <ArrowUp /> : <ArrowDown />}
            </div>
          )}
        </div>
        <div className="memory-row">
          {memory.map((name, j) => {
            const at = 8 - j;
            const found = lookup.find((s) => s.at === at);
            const status = passed.some((s) => s.at === at && s.back)
              ? "Filled"
              : found?.status ||
                (branch || lookup.some((s) => s.at < at && s.status !== "Miss")
                  ? "Unused"
                  : "");
            const bytes = [0, config.l3_size, config.l2_size, config.l1d_size][
              j
            ];
            return (
              <React.Fragment key={j}>
                {j > 0 &&
                  (returning ? (
                    <ArrowRight
                      className={active < at + 1 && found ? "crossed" : ""}
                    />
                  ) : (
                    <ArrowLeft
                      className={
                        lookup.some((s) => s.at === at + 1) ? "crossed" : ""
                      }
                    />
                  ))}
                <div
                  className={
                    "station bank " +
                    (active === at
                      ? "here"
                      : status === "Miss"
                        ? "missed"
                        : found
                          ? "found"
                          : "")
                  }
                  title={labels[j] + (bytes ? " · " + size(bytes) : "")}
                >
                  <div className="glyph">
                    <div className={"silicon-bank " + (j === 0 ? "ram" : "")}>
                      {Array.from({ length: j === 0 ? 5 : 4 - j }, (_, k) => (
                        <i key={k} />
                      ))}
                    </div>
                  </div>
                  <b>{name}</b>
                  <small>{status || (bytes ? size(bytes) : labels[j])}</small>
                </div>
              </React.Fragment>
            );
          })}
          {sample && <i
            aria-hidden
            className="runner"
            style={{
              left: 7 + 21.5 * (8 - Math.max(5, active)) + "%",
              opacity: active >= 5 ? 1 : 0,
            }}
          />}
        </div>
        {!sample && <TravelDot active={active} returning={returning} speed={speed} />}
      </div>
      <div className="lesson">
        <div>
          <span className="step-count">
            Step {i + 1} / {path.length}
          </span>
          <strong>{step.title}</strong>
          <p>{step.text}</p>
        </div>
        <nav aria-label="Within this event">
          <button
            title="Previous step"
            aria-label="Previous step"
            disabled={!i}
            onClick={() => go(i - 1)}
          >
            <ChevronLeft />
          </button>
          <button
            title={last ? "Replay steps" : "Next step"}
            aria-label={last ? "Replay steps" : "Next step"}
            onClick={() => go(last ? 0 : i + 1)}
          >
            {last ? <RotateCcw /> : <ChevronRight />}
          </button>
        </nav>
      </div>
    </section>
  );
}

// Follow the actual icon edges, including the vertical link between Memory and L1.
function TravelDot({active, returning, speed}) {
  const ref = React.useRef(null);
  const previous = React.useRef(active);
  React.useLayoutEffect(() => {
    const dot = ref.current;
    const map = dot.parentElement;
    const icons = [...map.querySelectorAll(".station .glyph")];
    // The lower row is ordered RAM, L3, L2, L1 from left to right.
    const icon = (at) => icons[at > 4 ? icons.length - 1 - (at - 5) : at].getBoundingClientRect();
    const from = previous.current;
    previous.current = active;
    if (from === active) return;
    dot.getAnimations().forEach(animation => animation.cancel());
    if (active === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const a = icon(from), b = icon(active), origin = map.getBoundingClientRect();
    const vertical = (from === 3 && active === 5) || (from === 5 && active === 3);
    const point = (box, other) => {
      const x = vertical ? box.left + box.width / 2 : box.left < other.left ? box.right : box.left;
      const y = vertical
        ? box.top < other.top ? map.querySelector(".map-heading.lower").getBoundingClientRect().top : box.top
        : box.top + box.height / 2;
      return {transform: `translate(${x-origin.left}px,${y-origin.top}px)`};
    };
    dot.animate([point(a,b),point(b,a)], {
      duration: 920 / speed, easing: "ease-in-out", fill: "forwards"
    });
  }, [active]);
  return <i aria-hidden ref={ref} className={"travel-dot" + (returning ? " returning" : "")} />;
}
