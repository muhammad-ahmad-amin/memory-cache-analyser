import SampleTrace from "./landing/SampleTrace";
import ReadingGuide from "./landing/ReadingGuide";
import BenchmarkIndex from "./landing/BenchmarkIndex";

import LocalityLab from "./landing/LocalityLab";
import Pipeline from "./landing/Pipeline";
import React from "react";
import { motion } from "framer-motion";
import Masthead from "./landing/Masthead";
import HardwareSequence from "./landing/HardwareSequence";
import useViewNavigation from "../useViewNavigation";
import useReducedMotion from "../useReducedMotion";
import "./landing/landing.css";
export default function HomePage({ onLaunch, onSelectBenchmark }) {
  const track = React.useRef(null),
    reduce = useReducedMotion();
  const [sample, setSample] = React.useState(null);
  useViewNavigation(sample === null ? "overview" : "sample");
  const reveal = reduce
    ? {}
    : {
        initial: false,
        whileInView: { y: [10, 0] },
        viewport: { once: true, amount: 0.12 },
        transition: { duration: 0.34, ease: "easeOut" },
      };
  function showSample(index) {
    setSample(index);
  }
  function showOverview() {
    setSample(null);
  }
  if (sample !== null)
    return (
      <div className="memprof">
        <div className="wrap">
          <Masthead onHome={showOverview} />
          <SampleTrace
            selected={sample}
            onSelect={showSample}
            onAnalyze={onSelectBenchmark}
            reduce={reduce}
          />
        </div>
      </div>
    );
  return (
    <div className="memprof">
      <div className="wrap">
        <Masthead
          overview
          onHome={() => window.scrollTo({ top: 0 })}
          onWorkspace={onLaunch}
        />
        <main>
          <div
            ref={track}
            className={
              !reduce ? "hardware-track scroll-track" : "hardware-track"
            }
          >
            <section className="intro-hero">
              <div>
                <span className="eyebrow micro">
                  Memory performance analyzer
                </span>
                <h1 tabIndex={-1}>
                  Follow the
                  <br />
                  <span>memory.</span>
                </h1>
                <p className="lede">
                  See how a line of C++ moves through the cache, and where the
                  processor has to wait.
                </p>
                <div className="actions">
                  <motion.button
                    className="cta"
                    whileHover={reduce ? {} : { y: -2 }}
                    whileTap={reduce ? {} : { scale: 0.97 }}
                    onClick={() => showSample(0)}
                  >
                    Explore a trace
                  </motion.button>
                  <a className="link" href="#benchmarks">
                    Benchmarks
                  </a>
                </div>
              </div>
              <HardwareSequence reduce={reduce} track={track} />
            </section>
          </div>
          <motion.section
            {...reveal}
            id="method"
            tabIndex={-1}
            className="section-anchor"
          >
            <Pipeline reduce={reduce} />
          </motion.section>
          <motion.section
            {...reveal}
            id="locality"
            tabIndex={-1}
            className="section-anchor"
          >
            <LocalityLab reduce={reduce} open={showSample} />
          </motion.section>
          <motion.section
            {...reveal}
            id="benchmarks"
            tabIndex={-1}
            className="bench-index section-anchor"
          >
            <BenchmarkIndex reduce={reduce} open={showSample} />
          </motion.section>
          <ReadingGuide reduce={reduce} open={showSample} />
        </main>
      </div>
    </div>
  );
}
