import React from "react";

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
        <h3>Estimated Stall Cycles Breakdown ({totalStalls.toLocaleString()} cycles)</h3>
        <div
          style={{
            display: "flex",
            height: 14,
            borderRadius: 8,
            overflow: "hidden",
            background: "#e2e8f0",
          }}
        >
          <div
            style={{
              width: `${(stalls.cache / totalStalls) * 100}%`,
              background: "#38bdf8",
            }}
            title={`Cache Stalls: ${stalls.cache}`}
          />
          <div
            style={{
              width: `${(stalls.tlb / totalStalls) * 100}%`,
              background: "#a78bfa",
            }}
            title={`TLB Stalls: ${stalls.tlb}`}
          />
          <div
            style={{
              width: `${(stalls.branch / totalStalls) * 100}%`,
              background: "#f59e0b",
            }}
            title={`Branch Stalls: ${stalls.branch}`}
          />
        </div>
        <div
          style={{
            display: "flex",
            gap: 18,
            fontSize: "0.78rem",
            color: "#94a3b8",
            marginTop: 8,
            flexWrap: "wrap",
          }}
        >
          <span>
            <strong style={{ color: "#38bdf8" }}>● Cache:</strong>{" "}
            {stalls.cache.toLocaleString()} cyc
          </span>
          <span>
            <strong style={{ color: "#a78bfa" }}>● TLB:</strong>{" "}
            {stalls.tlb.toLocaleString()} cyc
          </span>
          <span>
            <strong style={{ color: "#f59e0b" }}>● Branch Mispredict:</strong>{" "}
            {stalls.branch.toLocaleString()} cyc
          </span>
        </div>
      </div>
    </>
  );
}
