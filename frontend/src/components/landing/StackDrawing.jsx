import React, { useLayoutEffect, useRef, useState } from "react";
import { Play, Pause, RotateCcw, ArrowUpRight } from "lucide-react";

import "./stack.css";

// Two reads captured with the default simulator on the aligned array below.
// Only the second offset changes. Keep these line numbers in sync with the editor.
export function readProgram(index) {
  return `alignas(64) volatile double data[16] = {2, 3, 4, 5, 6, 7, 8, 9, 10};

int main() {
    double a = data[0];
    double b = data[${index}];
    return a + b > 0 ? 0 : 1;
}`;
}

const chapters = ["Overview", "Read", "Cache miss", "Fetch", "Reuse"];
const points = [0, 0.16, 0.54, 0.817, 1];
const clamp = (x) => Math.max(0, Math.min(x, 1));
export default function StackDrawing({ reduce, onLaunch, onExample }) {
  const root = useRef(),
    control = useRef({ playing: false, index: 1 });
  const [playing, setPlaying] = useState(false),
    [step, setStep] = useState(0),
    [index, setIndex] = useState(1);
  useLayoutEffect(() => {
    const el = root.current,
      track = el.parentElement,
      c = control.current;
    let scene,
      dead = false,
      usePoster = false,
      id,
      last = 0,
      t = 0,
      p = 0,
      prev = -1,
      elapsed = 0;
    const canvas = el.querySelector("canvas");
    const packet = el.querySelector(".film-packet");
    c.playing = false;
    setPlaying(false);
    const stop = (event) => {
      if (event?.key === " " && event.target instanceof HTMLButtonElement)
        return;
      if (
        event?.type === "keydown" &&
        ![
          "ArrowUp",
          "ArrowDown",
          "PageUp",
          "PageDown",
          "Home",
          "End",
          " ",
        ].includes(event.key)
      )
        return;
      c.playing = false;
      setPlaying(false);
    };
    const travel = () => track.offsetHeight - el.offsetHeight;
    const seek = (value) => {
      if (reduce) {
        p = value;
        prev = -1;
      } else
        window.scrollTo({
          top:
            window.scrollY +
            track.getBoundingClientRect().top +
            value * travel(),
          behavior: "instant",
        });
    };
    c.jump = (value) => {
      stop();
      seek(value);
    };
    c.toggle = () => {
      if (c.playing) return stop();
      if (reduce) return c.jump(points[(prev + 1) % points.length]);
      if (prev === 4) p = 0;
      elapsed = p * 18500;
      c.playing = true;
      setPlaying(true);
    };
    function frame(now) {
      id = requestAnimationFrame(frame);
      const rect = track.getBoundingClientRect();
      const dt = Math.min(80, now - last);
      last = now;
      if (rect.bottom < 0 || rect.top > innerHeight || document.hidden) return;
      if (c.playing && (scene || usePoster)) {
        elapsed += dt;
        p = clamp(elapsed / 18500);
        seek(p);
        if (p === 1) stop();
      } else if (!reduce && !c.playing) {
        const dest = clamp(-rect.top / travel());
        p =
          Math.abs(dest - p) < 0.0005
            ? dest
            : p + (dest - p) * (1 - Math.exp(-dt / 95));
      }
      const next =
        p < 0.085 ? 0 : p < 0.235 ? 1 : p < 0.63 ? 2 : p < 0.86 ? 3 : 4;
      if (next !== prev) {
        setStep(next);
        prev = next;
      }
      el.style.setProperty("--pct", 100 * p + "%");
      // Send the operand from the highlighted expression to the processor.
      const flight = clamp((p - 0.1) / 0.104);

      packet.style.offsetDistance = flight * 100 + "%";
      packet.style.opacity = Math.min(1, Math.sin(flight * Math.PI) * 4);

      if (!reduce) t += dt / 1000;
      if (scene && (!reduce || c.dirty || c.lastP !== p)) {
        scene.draw(p, t, c.index);
        if (!canvas.hasAttribute("data-ready"))
          canvas.setAttribute("data-ready", "");
        c.dirty = false;
        c.lastP = p;
      }
    }
    import("./cinema")
      .then(({ mount }) => {
        if (dead) return;
        scene = mount(canvas, [...el.querySelectorAll(".film-tag")]);
        c.dirty = true;
      })
      .catch((e) => {
        if (!dead) {
          console.warn("3D preview unavailable", e);
          canvas.removeAttribute("data-ready");
          usePoster = true;
        }
      });
    const resize = () => {
      c.dirty = true;
    };
    window.addEventListener("resize", resize);
    const inputs = ["wheel", "touchmove", "keydown"];
    inputs.forEach((k) => window.addEventListener(k, stop, { passive: true }));
    id = requestAnimationFrame(frame);
    return () => {
      dead = true;
      scene?.dispose();
      cancelAnimationFrame(id);
      window.removeEventListener("resize", resize);
      inputs.forEach((k) => window.removeEventListener(k, stop));
    };
  }, [reduce]);
  const titles = [
    ["Inside a", "cache miss."],
    ["One", "read."],
    ["Three", "misses."],
    ["64 bytes,", "8 values."],
    [
      index === 1 ? "L1 hit." : "RAM read.",
      index === 1 ? "+0 cycles." : "+200 cycles.",
    ],
  ];
  const copy = [
    "See where your C++ code waits for memory. Follow a simulated read from the processor to RAM and back.",
    "The CPU needs one 8-byte double. It checks the fastest cache first.",
    "The first read finds no copy in L1, L2 or L3. The request continues to RAM.",
    "RAM returns a whole cache line. This read adds 200 memory cycles and 40 for address translation.",
    index === 1
      ? "The first read brought data[1] into L1 too. Try crossing the cache line."
      : "Index 8 starts the next line. The CPU has to fetch it from RAM.",
  ];
  return (
    <section
      className="trace-film"
      ref={root}
      aria-label="A simulated C++ memory read"
    >
      <div className="film-scene">
        <canvas aria-hidden="true" />
        {["CPU", "L1", "L2", "L3"].map((l) => (
          <span className="film-tag" key={l}>
            {l}
          </span>
        ))}

      </div>
      <div className="film-packet" aria-hidden="true" />
      <div className="film-copy">
        <div key={step} className="film-type">
          <div className="film-kicker">
            {step === 0 ? (
              "C++ memory profiler"
            ) : (
              <code>
                double {step === 4 ? "b" : "a"} ={" "}
                <strong>data[{step === 4 ? index : 0}]</strong>;
              </code>
            )}
          </div>
          <h1>
            {titles[step][0]} <br />
            <em>{titles[step][1]}</em>
          </h1>
          <p>{copy[step]}</p>
        </div>
        {step === 4 && (
          <div className="film-switch">
            {[1, 8].map((i) => (
              <button
                key={i}
                aria-pressed={index === i}
                onClick={() => {
                  control.current.index = i;
                  control.current.dirty = true;
                  setIndex(i);
                }}
              >
                data[{i}]
              </button>
            ))}
          </div>
        )}
        <div className="film-actions">
          <button onClick={() => control.current.toggle()}>
            {playing ? (
              <Pause size={16} />
            ) : step === 4 ? (
              <RotateCcw size={17} />
            ) : (
              <Play size={15} fill="currentColor" />
            )}
            {playing
              ? "Pause"
              : step === 4
                ? "Replay"
                : reduce
                  ? "Next step"
                  : step
                    ? "Resume"
                    : "Play trace"}
          </button>
          <button
            onClick={() =>
              step ? onExample(readProgram(index), 5) : onLaunch()
            }
          >
            {step ? "Open example" : "Analyze code"}
            <ArrowUpRight size={18} />
          </button>
        </div>
      </div>
      <nav className="film-rail" aria-label="Trace chapters">
        {chapters.map((name, i) => (
          <button
            key={name}
            aria-current={step === i ? "step" : undefined}
            onClick={() => control.current.jump(points[i])}
          >
            <span>0{i + 1}</span> {name}
          </button>
        ))}
      </nav>
    </section>
  );
}
