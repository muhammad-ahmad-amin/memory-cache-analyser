import SampleTrace from "./landing/SampleTrace";
import ReadingGuide from "./landing/ReadingGuide";
import BenchmarkIndex from "./landing/BenchmarkIndex";

import LocalityLab from "./landing/LocalityLab";
import Pipeline from "./landing/Pipeline";
import React from "react";
import { motion } from "framer-motion";
import Masthead from "./landing/Masthead";
import StackDrawing from "./landing/StackDrawing";
import Example from "./Example";
import { ArrowUpRight } from "lucide-react";
import useViewNavigation from "../useViewNavigation";
import useReducedMotion from "../useReducedMotion";
import "./landing/landing.css";
export default function HomePage({ onLaunch, onSelectBenchmark, onExample }) {
  const reduce = useReducedMotion();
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
          <div className="stack-track">
            <StackDrawing
              reduce={reduce}
              onLaunch={onLaunch}
              onExample={onExample}
            />
          </div>
          <section className="walk-spread" id="walkthrough">
            <div>
              <span className="eyebrow micro">01 / Guided example</span>
              <h2>One read, two paths.</h2>
              <p className="explain">
                A cache keeps frequently used data close to the processor. When
                the data is there, the CPU can skip a longer trip to main
                memory.
              </p>
              <p className="explain">
                Choose <b>L1 hit</b> for the short path or <b>RAM access</b> for
                the long one. Use the arrows to go at your own pace.
              </p>
              <button className="link" onClick={() => showSample(0)}>
                Explore a sample trace <ArrowUpRight size={16} />
              </button>
            </div>
            <Example />
          </section>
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
