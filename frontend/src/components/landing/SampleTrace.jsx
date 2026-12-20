import "./SampleTrace.css";
import React from "react";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import { benchmarks } from "./benchmarks";
import Example from "../Example";
export default function SampleTrace({ selected, onSelect, onAnalyze, reduce }) {
  const item = benchmarks[selected],
    [tab, setTab] = React.useState("Source"),
    id = React.useId();
  const timing = { duration: reduce ? 0 : 0.2 },
    enter = { opacity: reduce ? 1 : 0.65, y: reduce ? 0 : 5 };
  const meter = (v) => (
    <div className="track">
      <motion.i
        initial={{ width: reduce ? v + "%" : "0%" }}
        animate={{ width: v + "%" }}
        transition={{ duration: reduce ? 0 : 0.5 }}
      />
    </div>
  );
  return (
    <LayoutGroup id={id}>
      <motion.main
        key="workspace"
        className="work"
        initial={enter}
        animate={{ opacity: 1, y: 0 }}
        exit={enter}
        transition={timing}
      >
        <span className="eyebrow micro">
          Trace workspace · illustrative data
        </span>
        <h1 tabIndex={-1}>{item.title}</h1>
        <select
          aria-label="Benchmark"
          value={selected}
          onChange={(e) => {
            onSelect(Number(e.target.value));
            setTab("Source");
          }}
        >
          {benchmarks.map((t, i) => (
            <option value={i} key={t.file}>
              {t.title}
            </option>
          ))}
        </select>
        <button className="link live-preset" onClick={() => onAnalyze(item.id)}>
          Analyze this benchmark
        </button>
        <div className="stats">
          {[
            ["L1 data hit rate", item.hit],
            ["Branch accuracy", item.branch],
          ].map(([name, v]) => (
            <div className="stat" key={name}>
              <span className="micro">{name}</span>
              <strong>{v}%</strong>
              {meter(Number(v))}
            </div>
          ))}
        </div>
        <div className="tabs">
          {["Source", "Cache", "Branches"].map((t) => (
            <button aria-pressed={t === tab} key={t} onClick={() => setTab(t)}>
              {t === tab && (
                <motion.span
                  className="under"
                  layoutId="view-selector"
                  transition={timing}
                />
              )}
              <b>{t}</b>
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.section
            className="result"
            key={selected + tab}
            initial={enter}
            animate={{ opacity: 1, y: 0 }}
            exit={enter}
            transition={{ duration: reduce ? 0 : 0.15 }}
          >
            {tab === "Source" ? (
              <>
                <span className="micro">{item.file}</span>
                <h2>Source hotspot</h2>
                <pre>{item.line}</pre>
                <p>{item.note}</p>
              </>
            ) : tab === "Cache" ? (
              <>
                <span className="micro">L1 data cache</span>
                <h2>Hits and misses</h2>
                {meter(item.hit)}
                <p>
                  {item.hit}% hits　/　{(100 - item.hit).toFixed(1)}% misses
                </p>
                <Example/>
              </>
            ) : (
              <>
                <span className="micro">Gshare predictor</span>
                <h2>Prediction accuracy</h2>
                {meter(item.branch)}
                <p>
                  {item.branch}% correct　/　{(100 - item.branch).toFixed(1)}%
                  mispredicted
                </p>
              </>
            )}
          </motion.section>
        </AnimatePresence>
      </motion.main>
    </LayoutGroup>
  );
}
