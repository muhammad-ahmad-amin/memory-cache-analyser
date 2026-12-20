import React from "react";
import BranchPredictorDiagram from "./BranchPredictorDiagram";

export default function BranchView({ branch, hotspots, lineStats, config, ...navigation }) {
  if (!branch) return null;
  const total = branch.total || 1;
  const takenPct = (branch.taken / total) * 100;
  const notTakenPct = (branch.not_taken / total) * 100;

  const branchLines = Object.values(lineStats || {})
    .filter((l) => l.branches > 0)
    .sort((a, b) => b.branch_mispredicts - a.branch_mispredicts)
    .slice(0, 12);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <BranchPredictorDiagram {...navigation} branch={branch} config={config} />

      <div className="card">
        <h3>Branch Outcome Distribution</h3>
        <div
          style={{
            display: "flex",
            height: 16,
            borderRadius: 8,
            overflow: "hidden",
            background: "#e2e8f0",
          }}
        >
          <div
            style={{ width: `${takenPct}%`, background: "#22c55e" }}
            title={`Taken: ${branch.taken}`}
          />
          <div
            style={{ width: `${notTakenPct}%`, background: "#38bdf8" }}
            title={`Not Taken: ${branch.not_taken}`}
          />
        </div>
        <div
          style={{
            display: "flex",
            gap: 18,
            fontSize: "0.8rem",
            color: "#94a3b8",
            marginTop: 8,
            flexWrap: "wrap",
          }}
        >
          <span>
            <strong style={{ color: "#22c55e" }}>● Taken:</strong>{" "}
            {branch.taken.toLocaleString()} ({takenPct.toFixed(1)}%)
          </span>
          <span>
            <strong style={{ color: "#38bdf8" }}>● Not Taken:</strong>{" "}
            {branch.not_taken.toLocaleString()} ({notTakenPct.toFixed(1)}%)
          </span>
          <span>
            <strong style={{ color: "#ef4444" }}>● Mispredicted:</strong>{" "}
            {branch.mispredicted.toLocaleString()} (Accuracy:{" "}
            {branch.accuracy.toFixed(2)}%)
          </span>
        </div>
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <h3>Top Branching Source Lines</h3>
        <table className="annotated-table">
          <thead>
            <tr>
              <th>Line</th>
              <th>Function</th>
              <th>Branches</th>
              <th>Taken</th>
              <th>Mispredicts</th>
              <th>Mispred Rate</th>
            </tr>
          </thead>
          <tbody>
            {branchLines.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ color: "#64748b", padding: 10 }}>
                  No source-mapped branches recorded.
                </td>
              </tr>
            ) : (
              branchLines.map((l) => {
                const rate = l.branches
                  ? ((l.branch_mispredicts / l.branches) * 100).toFixed(1)
                  : "0.0";
                return (
                  <tr key={l.line}>
                    <td>Line {l.line}</td>
                    <td>{l.function || "-"}</td>
                    <td>{l.branches.toLocaleString()}</td>
                    <td>{l.branch_taken.toLocaleString()}</td>
                    <td>
                      <span className="pill miss">{l.branch_mispredicts}</span>
                    </td>
                    <td>{rate}%</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <h3>Top Function Hotspots (by Stall Cycles)</h3>
        <table className="annotated-table">
          <thead>
            <tr>
              <th>Function</th>
              <th>L1D Misses</th>
              <th>L2 Misses</th>
              <th>L3 Misses</th>
              <th>DTLB Misses</th>
              <th>Br Mispredicts</th>
              <th>Total Stalls</th>
            </tr>
          </thead>
          <tbody>
            {(hotspots || []).map((h, i) => (
              <tr key={i}>
                <td style={{ color: "#0284c7" }}>{h.function}</td>
                <td>{h.l1d_misses.toLocaleString()}</td>
                <td>{h.l2_misses.toLocaleString()}</td>
                <td>{h.l3_misses.toLocaleString()}</td>
                <td>{h.dtlb_misses.toLocaleString()}</td>
                <td>{h.branch_mispredicts.toLocaleString()}</td>
                <td style={{ color: "#dc2626" }}>
                  {h.stalls.toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
