import "./BenchmarkIndex.css";
import React from "react";
import { motion } from "framer-motion";
import { benchmarks } from "./benchmarks";
export default function BenchmarkIndex({ open, reduce }) {
  const [active, setActive] = React.useState(0);
  const item = benchmarks[active];
  return (
    <>
      <header>
        <h2>Benchmark library</h2>
        <p>Select a benchmark to inspect its source and open a sample trace.</p>
      </header>
      <div className="catalog-body">
        <div
          className="catalog-list"
          role="group"
          aria-label="Choose a benchmark"
        >
          {benchmarks.map((t, i) => (
            <button
              key={t.file}
              className="catalog-option"
              aria-pressed={active === i}
              onClick={() => setActive(i)}
            >
              <span>
                {t.title}
                <small>{t.focus}</small>
              </span>
            </button>
          ))}
        </div>
        <div className="catalog-reader">
          <motion.div
            key={item.file}
            initial={{ opacity: reduce ? 1 : 0.65 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduce ? 0 : 0.18 }}
          >
            <div className="source-caption">
              <code>{item.file}</code>
              <span>{item.input}</span>
            </div>
            <div className="source-lines" aria-label="Benchmark source excerpt">
              {item.lines.map((line, i) => (
                <div
                  className={item.start + i === item.hot ? "hot-line" : ""}
                  key={i}
                >
                  <span aria-hidden className="lineno">
                    {item.start + i}
                  </span>
                  <code>{line}</code>
                </div>
              ))}
            </div>
            <p>{item.note}</p>
            <button
              className="trace-action"
              onClick={() => open(active)}
              aria-label={"Open sample trace for " + item.title}
            >
              Open sample trace
            </button>
          </motion.div>
        </div>
      </div>
    </>
  );
}
