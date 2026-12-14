import "./ReadingGuide.css";
import React from "react";
import { motion } from "framer-motion";
const questions = [
  [
    "What is a cache miss?",
    "A miss means the requested cache line is absent at that level. The simulator checks the next level and counts the outcome there separately.",
  ],
  [
    "Where do stall cycles come from?",
    "They are estimates from the simulator’s latency model. Source attribution groups those estimates by line and function. Elapsed execution time is a separate measurement.",
  ],
  [
    "Can I compare configurations on the same trace?",
    "Yes. The backend’s what-if replay accepts a saved trace and a new simulator configuration, including cache sizes, associativity and branch predictor. Sample traces use illustrative results. Run your program in the live workspace for simulated results.",
  ],
];
export default function ReadingGuide({ reduce, open }) {
  const [expanded, setExpanded] = React.useState(0),
    uid = React.useId();
  return (
    <>
      <section className="guide spread">
        <div>
          <h2>Profiler notes</h2>
        </div>
        <div>
          {questions.map(([q, a], i) => (
            <div key={q} className="question">
              <button
                onClick={() => setExpanded(expanded === i ? null : i)}
                aria-expanded={expanded === i}
                aria-controls={uid + i}
              >
                {q}
                <span aria-hidden>{expanded === i ? "−" : "+"}</span>
              </button>
              <motion.div
                id={uid + i}
                initial={false}
                animate={{
                  height: expanded === i ? "auto" : 0,
                  opacity: expanded === i ? 1 : 0,
                }}
                aria-hidden={expanded !== i}
                transition={{ duration: reduce ? 0 : 0.22 }}
                style={{ overflow: "hidden" }}
              >
                <p>{a}</p>
              </motion.div>
            </div>
          ))}
        </div>
      </section>
      <footer className="endcap">
        <div>
          <span className="micro">Sample workspace</span>
          <h2>Explore a sample trace</h2>
          <p>
            Start with matrix multiplication and inspect the source hotspot.
          </p>
        </div>
        <button className="cta" onClick={() => open(0)}>
          Open sample trace
        </button>
      </footer>
    </>
  );
}
