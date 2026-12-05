import React, { useEffect, useRef } from "react";
import { ArrowUpRight, Cpu } from "lucide-react";

const TOTAL_FRAMES = 90;

const BENCHMARK_CARDS = [
  { id: "matmul_naive", title: "Naive Matrix Multiply", tag: "Strided L1D misses" },
  { id: "matmul_blocked", title: "Blocked Matrix Multiply", tag: "16x16 L1D tiling" },
  { id: "linked_list", title: "Randomized Linked List", tag: "Pointer chasing, DTLB" },
  { id: "bfs", title: "Breadth-First Search", tag: "Graph traversal" },
  { id: "qsort", title: "Quicksort", tag: "Branch misprediction" },
];

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export default function HomePage({ onLaunch, onSelectBenchmark }) {
  const heroWrapRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const images = new Array(TOTAL_FRAMES);
    let targetFrame = 0;
    let currentFrame = 0;
    let lastDrawn = -1;
    let rafId = null;

    const drawFrame = (idx) => {
      const canvas = canvasRef.current;
      const img = images[idx];
      if (!canvas || !img || !img.complete || img.naturalWidth === 0) return;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      lastDrawn = idx;
    };

    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const img = new Image();
      const padded = String(i).padStart(3, "0");
      img.src = `/frames/frame_${padded}.webp`;
      if (i === 0) {
        img.onload = () => drawFrame(0);
      }
      images[i] = img;
    }

    const tick = () => {
      const diff = targetFrame - currentFrame;
      if (Math.abs(diff) > 0.04) {
        currentFrame += diff * 0.09;
        const idx = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(currentFrame)));
        if (idx !== lastDrawn) drawFrame(idx);
        rafId = requestAnimationFrame(tick);
      } else {
        const idx = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(targetFrame)));
        if (idx !== lastDrawn) drawFrame(idx);
        rafId = null;
      }
    };

    const onScroll = () => {
      const wrap = heroWrapRef.current;
      if (!wrap) return;
      const maxScroll = Math.max(1, wrap.offsetTop + wrap.offsetHeight - window.innerHeight);
      const progress = clamp01(window.scrollY / maxScroll);
      targetFrame = progress * (TOTAL_FRAMES - 1);
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    window.addEventListener("scroll", onScroll, { passive: true });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add("visible");
        });
      },
      { threshold: 0.12 }
    );
    document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));

    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="home-canvas">
      {/* Top Header */}
      <header className="editorial-header">
        <button className="editorial-brand" onClick={() => window.scrollTo(0, 0)}>
          <Cpu size={18} strokeWidth={1.8} />
          <div className="brand-name">memprof</div>
        </button>

        <nav className="pill-nav" aria-label="Primary">
          <a className="pill-nav-item active" href="#top">Home</a>
          <button className="pill-nav-item" onClick={onLaunch}>Analyzer</button>
          <a className="pill-nav-item" href="#benchmarks">Benchmarks</a>
        </nav>
      </header>

      {/* Sticky Scroll-Scrubbed Hero */}
      <div className="hero-scroll-wrap" id="top" ref={heroWrapRef}>
        <main className="editorial-hero">
          <div className="hero-left">
            <h1 className="editorial-title">
              Memory Bottlenecks,
              <br />
              Clearly Exposed.
            </h1>

            <div className="hero-buttons">
              <button className="btn-dark" onClick={onLaunch}>
                Get Started
              </button>
              <a className="btn-frost" href="#benchmarks">
                Benchmarks
              </a>
            </div>

            <div className="quick-links">
              <button className="quick-link-row" onClick={onLaunch}>
                <span>Analyze Custom C/C++ Code</span>
                <ArrowUpRight size={15} />
              </button>
              <button
                className="quick-link-row"
                onClick={() => onSelectBenchmark("matmul_naive")}
              >
                <span>Naive vs. Blocked Matmul</span>
                <ArrowUpRight size={15} />
              </button>
              <a className="quick-link-row" href="#benchmarks">
                <span>5 Validation Benchmarks</span>
                <ArrowUpRight size={15} />
              </a>
            </div>
          </div>

          {/* Right: 60fps Canvas Scroll-Scrubbed Animation */}
          <div className="hero-flow">
            <canvas
              ref={canvasRef}
              width={1920}
              height={1080}
              className="flow-scrub-canvas"
            />
          </div>
        </main>
      </div>

      {/* Benchmarks Section */}
      <section className="editorial-section reveal" id="benchmarks">
        <div className="bench-layout">
          <h2 className="bench-heading">Benchmarks</h2>
          <div className="bench-list">
            {BENCHMARK_CARDS.map((b, i) => (
              <button
                key={b.id}
                className="bench-row"
                onClick={() => onSelectBenchmark(b.id)}
              >
                <span className="bench-num">0{i + 1}</span>
                <span className="bench-title">{b.title}</span>
                <span className="bench-meta">{b.id}.cpp, {b.tag}</span>
                <ArrowUpRight size={15} className="bench-arrow" />
              </button>
            ))}
          </div>
        </div>
      </section>

      <footer className="editorial-footer">
        <span>memprof</span>
        <span>Cache &amp; Memory Analyzer</span>
      </footer>
    </div>
  );
}
