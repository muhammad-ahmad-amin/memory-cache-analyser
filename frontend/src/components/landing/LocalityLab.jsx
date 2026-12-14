import "./LocalityLab.css";
import React from "react";
import { useInView } from "framer-motion";
function MatrixWalk({ blocked, reduce }) {
  const ref = React.useRef(null),
    visible = useInView(ref, { amount: 0.4 });
  const [pass, replay] = React.useReducer((n) => n + 1, 0),
    [step, setStep] = React.useState(7);
  React.useEffect(() => {
    if (!visible || reduce) {
      setStep(7);
      return;
    }
    let n = 0;
    setStep(0);
    const timer = window.setInterval(() => {
      n++;
      setStep(n);
      if (n === 7) window.clearInterval(timer);
    }, 245);
    return () => window.clearInterval(timer);
  }, [visible, reduce, pass]);
  return (
    <figure ref={ref} className="matrix-panel">
      <figcaption className="matrix-cap">
        <span className="micro">Matrix B · 8 × 8 detail</span>
        <code>{blocked ? "B[k][j] · j varies" : "B[k][j] · k varies"}</code>
      </figcaption>
      <div className="matrix-pane">
        <div
          className="matrix"
          role="img"
          aria-label={
            blocked
              ? "Eight successive reads across a row"
              : "Eight successive reads down a column"
          }
        >
          {Array.from({ length: 64 }, (_, i) => {
            const onPath = blocked ? i < 8 : i % 8 === 0,
              order = blocked ? i : i / 8;
            return (
              <span
                key={i}
                className={
                  onPath
                    ? order === step
                      ? "read-cell"
                      : order < step
                        ? "visited-cell"
                        : "pending-cell"
                    : undefined
                }
              />
            );
          })}
        </div>
        <div className="stride">
          <span className="micro">Address stride</span>
          <strong>
            {blocked ? "8" : "512"}
            <small> B</small>
          </strong>
          <span>per inner-loop step</span>
        </div>
      </div>
      <div className="matrix-foot">
        <span className="read-label">
          B[{blocked ? 0 : step}][{blocked ? step : 0}] · offset +
          {step * (blocked ? 8 : 512)} B
        </span>
        {!reduce && (
          <button className="replay" onClick={replay}>
            Replay reads
          </button>
        )}
      </div>
    </figure>
  );
}
export default function LocalityLab({ open, reduce }) {
  const [blocked, setBlocked] = React.useState(false);
  return (
    <section className="lab spread">
      <div>
        <span className="eyebrow micro">Matrix access patterns</span>
        <h2>Two ways to read a matrix</h2>
        <p className="explain">
          Both examples multiply 64 × 64 matrices. Switch the inner loop to see
          which elements of B it reads in sequence.
        </p>
        <div
          className="mode-switch"
          role="group"
          aria-label="Matrix access pattern"
        >
          {["Naive", "Blocked"].map((s, i) => (
            <button
              key={s}
              aria-pressed={blocked === Boolean(i)}
              onClick={() => setBlocked(Boolean(i))}
            >
              {s}
            </button>
          ))}
        </div>
        <p className="loop-detail">
          {blocked
            ? "The blocked version advances j within a 16 × 16 tile. Neighboring doubles sit 8 bytes apart."
            : "The naive version advances k down a column. Consecutive reads are a full row apart: 64 doubles × 8 bytes."}
        </p>
        <button className="link" onClick={() => open(blocked ? 1 : 0)}>
          Inspect this sample trace
        </button>
      </div>
      <MatrixWalk key={String(blocked)} blocked={blocked} reduce={reduce} />
    </section>
  );
}
