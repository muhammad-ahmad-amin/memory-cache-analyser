import "./Pipeline.css";
import React from "react";
import { motion, AnimatePresence, useInView } from "framer-motion";
const pipeline = [
  {
    name: "Capture",
    title: "Record the executed path.",
    body: "The backend compiles the program with debug information. Intel Pin instruments the executable and records the events used by the simulator.",
    chain: ["C++ source", "g++ · -O2 -g", "Intel Pin", "Trace records"],
  },
  {
    name: "Simulate",
    title: "Replay the same accesses.",
    body: "The simulator feeds the trace through the configured caches, TLBs and branch predictor. What-if replay lets you change the model and reuse a saved trace.",
    chain: ["Saved trace", "Cache + TLB", "Predictor", "Model totals"],
  },
  {
    name: "Attribute",
    title: "Find the responsible line.",
    body: "Debug information maps instruction addresses back to source where a mapping exists. The report aggregates misses, branch mispredictions and estimated stall cycles by line and function.",
    chain: ["Instruction IP", "addr2line", "Source line", "Hotspot report"],
  },
];
function StageRoute({ labels, reduce }) {
  const ref = React.useRef(null);
  const visible = useInView(ref, { once: true, amount: 0.5 });
  return (
    <div
      className={"stage-route" + (visible && !reduce ? " route-on" : "")}
      ref={ref}
    >
      {labels.map((label, i) => (
        <div
          key={label}
          className="route-step"
          style={{ "--lag": i * 0.43 + "s" }}
        >
          <i className="stage-stop" aria-hidden />
          {i < labels.length - 1 && <i className="stage-packet" aria-hidden />}
          {label}
        </div>
      ))}
    </div>
  );
}
export default function Pipeline({ reduce }) {
  const [step, setStep] = React.useState(0),
    entry = pipeline[step];
  return (
    <section className="method" aria-label="How memprof works">
      <div className="method-heading">
        <h2>From source to stalls</h2>
      </div>
      <div>
        <div className="step-nav" role="group" aria-label="Profiling stage">
          {pipeline.map((p, i) => (
            <button
              key={p.name}
              onClick={() => setStep(i)}
              aria-pressed={step === i}
            >
              {p.name}
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            className="stage-copy"
            key={step}
            initial={{ opacity: reduce ? 1 : 0.4, y: reduce ? 0 : 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: reduce ? 1 : 0.4 }}
            transition={{ duration: reduce ? 0 : 0.16 }}
          >
            <h3>{entry.title}</h3>
            <p>{entry.body}</p>
            <StageRoute labels={entry.chain} reduce={reduce} />
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
