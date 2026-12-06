import React from "react";
import { motion } from "framer-motion";

function CacheCard({ title, data }) {
  if (!data) return null;
  return (
    <div className="stat-card">
      <div className="stat-title">
        <span>{title}</span>
        <span>{data.accesses.toLocaleString()} acc</span>
      </div>
      <div className="stat-value">{data.hit_rate.toFixed(1)}% hit</div>
      <div className="bar-track">
        <div
          className="bar-fill-hit"
          style={{ width: `${Math.min(100, data.hit_rate)}%` }}
        />
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: "0.72rem",
          color: "#94a3b8",
          marginTop: 6,
        }}
      >
        <span>Misses: {data.misses.toLocaleString()}</span>
        <span>{data.miss_rate.toFixed(1)}%</span>
      </div>
    </div>
  );
}

export default function SummaryCards({ summary }) {
  if (!summary) return null;
  const { caches, branch, stalls } = summary;
  const totalStalls = stalls.cache + stalls.tlb + stalls.branch || 1;

  return (
    <>
      <div className="summary-grid">
        <CacheCard title="L1 Data Cache" data={caches.l1d} />
        <CacheCard title="L1 Inst Cache" data={caches.l1i} />
        <CacheCard title="L2 Unified" data={caches.l2} />
        <CacheCard title="L3 Unified" data={caches.l3} />
        <CacheCard title="Data TLB" data={caches.dtlb} />

        <div className="stat-card">
          <div className="stat-title">
            <span>Branch Predictor</span>
            <span>{branch.total.toLocaleString()} br</span>
          </div>
          <div className="stat-value">{branch.accuracy.toFixed(1)}% acc</div>
          <div className="bar-track">
            <div
              className="bar-fill-hit"
              style={{ width: `${Math.min(100, branch.accuracy)}%` }}
            />
          </div>
          <div
            style={{
              fontSize: "0.72rem",
              color: "#94a3b8",
              marginTop: 6,
            }}
          >
            Mispredicts: {branch.mispredicted.toLocaleString()}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 8,
          }}
        >
          <h3 style={{ margin: 0 }}>
            Cycle Stall &amp; Backlog Waterfall ({totalStalls.toLocaleString()} cycles)
          </h3>
          {(() => {
            const top =
              stalls.cache >= stalls.tlb && stalls.cache >= stalls.branch
                ? { name: "Cache Latency", val: stalls.cache, cls: "miss" }
                : stalls.branch >= stalls.tlb
                ? { name: "Branch Mispredicts", val: stalls.branch, cls: "warn" }
                : { name: "TLB Page Walks", val: stalls.tlb, cls: "warn" };
            const pct = ((top.val / totalStalls) * 100).toFixed(1);
            return (
              <span className={`pill ${top.cls}`}>
                Primary Bottleneck: {top.name} ({pct}%)
              </span>
            );
          })()}
        </div>
        <div
          style={{
            display: "flex",
            height: 16,
            borderRadius: 8,
            overflow: "hidden",
            background: "#e2e8f0",
          }}
        >
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${(stalls.cache / totalStalls) * 100}%` }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            style={{ background: "#0284c7" }}
            title={`Cache Stalls: ${stalls.cache}`}
          />
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${(stalls.tlb / totalStalls) * 100}%` }}
            transition={{ duration: 0.45, delay: 0.08, ease: "easeOut" }}
            style={{ background: "#7c3aed" }}
            title={`TLB Stalls: ${stalls.tlb}`}
          />
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${(stalls.branch / totalStalls) * 100}%` }}
            transition={{ duration: 0.45, delay: 0.16, ease: "easeOut" }}
            style={{ background: "#d97706" }}
            title={`Branch Stalls: ${stalls.branch}`}
          />
        </div>
        <div
          style={{
            display: "flex",
            gap: 18,
            fontSize: "0.78rem",
            color: "#475569",
            marginTop: 8,
            flexWrap: "wrap",
          }}
        >
          <span>
            <strong style={{ color: "#0284c7" }}>● Cache:</strong>{" "}
            {stalls.cache.toLocaleString()} cyc ({((stalls.cache / totalStalls) * 100).toFixed(1)}%)
          </span>
          <span>
            <strong style={{ color: "#7c3aed" }}>● TLB:</strong>{" "}
            {stalls.tlb.toLocaleString()} cyc ({((stalls.tlb / totalStalls) * 100).toFixed(1)}%)
          </span>
          <span>
            <strong style={{ color: "#d97706" }}>● Branch Mispredict:</strong>{" "}
            {stalls.branch.toLocaleString()} cyc ({((stalls.branch / totalStalls) * 100).toFixed(1)}%)
          </span>
        </div>
      </div>
    </>
  );
}
