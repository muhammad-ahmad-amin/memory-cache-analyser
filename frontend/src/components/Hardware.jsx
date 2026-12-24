import React from "react";
import useReducedMotion from "../useReducedMotion";

export const cyan = "#12679c",
  mint = "#087569",
  amber = "#b35615",
  copper = "#a44e23",
  muted = "#546c7b",
  coral = "#b94327";

// Replay the selected access independently so it can be studied while stepping.
export function SignalDiagrams({ eventKey, speed, finished, children }) {
  const section = React.useRef(null);
  const animations = React.useRef([]);
  const reduced = useReducedMotion();
  const [paused, setPaused] = React.useState(reduced);
  React.useEffect(() => setPaused(reduced), [reduced]);

  React.useLayoutEffect(() => {
    if (finished) return;
    const running = [];
    for (const board of section.current.querySelectorAll("svg.silicon")) {
      const dots = [...board.querySelectorAll("[data-start]")];
      const first = Math.min(0, ...dots.map(dot => Number(dot.dataset.start)));
      const period = Math.max(0, ...dots.map(dot => Number(dot.dataset.stop))) - first + 0.15;
      for (const dot of dots) {
        const { start, stop, reverse } = dot.dataset;
        const from = (start - first) / period;
        const to = (stop - first) / period;
        const backwards = reverse === "true";
        running.push(dot.animate([
          { offset: from, offsetDistance: backwards ? "100%" : "0%", opacity: 0 },
          { offset: from + (to - from) * 0.06, opacity: 1 },
          { offset: to - (to - from) * 0.06, opacity: 1 },
          { offset: to, offsetDistance: backwards ? "0%" : "100%", opacity: 0 },
        ], { duration: period * 850, iterations: Infinity }));
      }
    }
    animations.current = running;
    return () => {
      running.forEach(animation => animation.cancel());
      animations.current = [];
    };
  }, [eventKey, finished]);

  React.useLayoutEffect(() => {
    for (const animation of animations.current) {
      animation.updatePlaybackRate(speed);
      if (paused) animation.pause();
      else animation.play();
    }
  }, [eventKey, speed, paused, finished]);

  return (
    <section className="engineering" ref={section}>
      <div className="signal-heading">
        <h3>CPU signals</h3>
        <button type="button" disabled={finished} onClick={() => setPaused(!paused)}>
          {finished ? "Dots stopped" : paused ? "Play dots" : "Pause dots"}
        </button>
      </div>
      {children}
    </section>
  );
}

export function Board({ title, children, focus = "" }) {
  return (
    <div className="silicon-scroll" tabIndex={0} aria-label={title}>
      <svg
        viewBox="0 0 960 430"
        className={"silicon focus-" + focus}
        role="group"
        aria-label={title}
      >
        <defs>
          {[cyan, mint, copper, amber, coral].map((c) => (
            <marker
              key={c}
              id={"arrow-" + c.slice(1)}
              markerWidth="8"
              markerHeight="8"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerUnits="userSpaceOnUse"
              orient="auto-start-reverse"
            >
              <path d="M0 0 L10 5 L0 10 L2 5 Z" fill={c} />
            </marker>
          ))}
          <pattern
            id="vias"
            width="18"
            height="18"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="0.85" fill="#557390" opacity=".18" />
          </pattern>
          <pattern
            id="contacts"
            width="7"
            height="8"
            patternUnits="userSpaceOnUse"
          >
            <rect width="4" height="8" rx="1" fill="#ba9761" />
          </pattern>
          <pattern
            id="banks"
            width="14"
            height="10"
            patternUnits="userSpaceOnUse"
          >
            <rect width="12" height="8" rx="1" fill="#b0cbd2" />
            <path d="M2 1h8M2 4h8" stroke="#557a99" strokeWidth="1" />
          </pattern>
          <linearGradient id="ceramic" x2="0.2" y2="1">
            <stop stopColor="#eef3f2" />
            <stop offset=".54" stopColor="#dae7eb" />
            <stop offset="1" stopColor="#e0edec" />
          </linearGradient>
          <linearGradient id="alloy" x2=".9" y2=".8">
            <stop stopColor="#b8cfe0" />
            <stop offset=".4" stopColor="#486179" />
            <stop offset="1" stopColor="#83a1b8" />
          </linearGradient>
          <linearGradient id="dimm" x2="1" y2="0">
            <stop stopColor="#cfe9df" />
            <stop offset="1" stopColor="#cde8de" />
          </linearGradient>
        </defs>
        <rect width="960" height="430" fill="#f7faf6" />
        <rect width="960" height="430" fill="url(#vias)" />
        {[0, 1].map((side) => (
          <g
            key={side}
            transform={side ? "translate(960 430) rotate(180)" : ""}
          >
            {Array.from({ length: 5 }, (_, i) => (
              <path
                key={i}
                d={`M0 ${8 + i * 7}h${48 + i * 5}l15 -15h65`}
                stroke="#cee1de"
                fill="none"
              />
            ))}
          </g>
        ))}
        {children}
      </svg>
    </div>
  );
}

// Start and stop are expressed in playback beats.
export function Bus({
  d,
  start,
  stop,
  tone = cyan,
  reverse = false,
  dashed = false,
}) {
  const live = start != null;
  const arrow = live ? "url(#arrow-" + tone.slice(1) + ")" : undefined;
  return (
    <g fill="none" className={dashed ? "signal-wire" : "data-wire"}>
      <path d={d} stroke="#d6e5e5" strokeWidth={live ? 8 : 4} />
      <path
        d={d}
        stroke={live ? tone : "#b3c4c8"}
        strokeWidth={live ? 2.3 : 1.6}
        markerStart={reverse ? arrow : undefined}
        markerEnd={reverse ? undefined : arrow}
        opacity={live ? 0.9 : 0.35}
        strokeDasharray={dashed ? "5 5" : undefined}
      />
      {live && (
        <g
          data-start={start}
          data-stop={stop}
          data-reverse={reverse}
          aria-hidden="true"
          style={{
            offsetPath: `path("${d}")`,
            offsetAnchor: "0px 0px",
            offsetRotate: "0deg",
            pointerEvents: "none",
          }}
          opacity="0"
        >
          <circle r="13" fill={tone} opacity=".2" />
          <circle r="7" fill={tone} stroke="white" strokeWidth="2" />
        </g>
      )}
    </g>
  );
}

export function Label({ x, y, children, color = muted, align = "middle" }) {
  return (
    <text x={x} y={y} fill={color} textAnchor={align} className="silk">
      {children}
    </text>
  );
}

export function Module({
  x,
  y,
  w = 120,
  h = 102,
  name,
  sub,
  status,
  tone = cyan,
  lit = true,
  highlight,
  selected,
  onSelect,
  shape = "bank",
}) {
  const left = -w / 2,
    top = -h / 2;
  const color = lit ? tone : muted;
  return (
    <g
      transform={`translate(${x} ${y})`}
      className="die-module"
      role="button"
      tabIndex={0}
      aria-label={name + " " + (status || sub)}
      aria-pressed={selected}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (["Enter", " "].includes(e.key)) {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      {highlight && (
        <rect
          x={left - 4}
          y={top - 4}
          width={w + 8}
          height={h + 8}
          fill="none"
          stroke={color}
          strokeWidth="6"
          opacity=".3"
          rx="10"
        />
      )}
      <rect
        x={left + 8}
        y={top - 5}
        width={w - 16}
        height={h + 10}
        fill="url(#contacts)"
        opacity=".78"
      />
      <rect x={left} y={top + 4} width={w} height={h} rx="7" fill="#adc9cb" />
      <rect
        className="die-rim"
        x={left}
        y={top}
        width={w}
        height={h}
        rx="7"
        fill="url(#ceramic)"
        stroke={selected ? "#fff" : lit ? tone : "#486280"}
        strokeWidth={selected ? 2.5 : 1.25}
      />
      <rect
        x={left + 6}
        y={top + 6}
        width={w - 12}
        height={h - 12}
        rx="3"
        fill="#ffffff"
        stroke="#b4cdd0"
      />
      {shape === "core" ? (
        <g transform={`translate(0 ${top + 10})`}>
          <rect x="-35" width="70" height="37" rx="2" fill="url(#alloy)" />
          <rect x="-31" y="4" width="62" height="29" fill="#9cbbb6" />
          {[0, 1, 2, 3].map((j) => (
            <rect
              key={j}
              x={-28 + j * 15}
              y="7"
              width="12"
              height="23"
              fill="url(#banks)"
              stroke="#709cba"
            />
          ))}
        </g>
      ) : (
        <g>
          <rect
            x={left + 10}
            y={top + 10}
            width={w - 20}
            height={h - 88}
            fill="url(#banks)"
          />
          <rect
            x={left + 10}
            y={top + 10}
            width={w - 20}
            height={h - 88}
            fill={color}
            opacity={lit ? 0.14 : 0.02}
          />
        </g>
      )}
      <text
        y={h / 2 - 56}
        textAnchor="middle"
        fill="#17496a"
        fontSize="19"
        fontWeight="650"
      >
        {name}
      </text>
      <text y={h / 2 - 35} textAnchor="middle" fill="#436477" fontSize="14">
        {sub}
      </text>
      <text
        y={h / 2 - 14}
        textAnchor="middle"
        fill={color}
        className="chip-state"
      >
        {status}
      </text>
    </g>
  );
}

export function Readout({ name, text, reset }) {
  return (
    <div className="die-readout">
      <strong>{name}</strong>
      <span>{text}</span>
      {reset && (
        <button type="button" onClick={reset}>
          Back to event
        </button>
      )}
    </div>
  );
}
