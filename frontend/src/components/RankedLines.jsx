import React, { useState } from "react";
import { downloadReport } from "../api";

const columns = {
  line: "Line", function: "Function", l1d_misses: "L1D misses",
  l2_misses: "L2 misses", l3_misses: "L3 misses", dtlb_misses: "DTLB",
  itlb_misses: "ITLB", branch_mispredicts: "Wrong branches", stalls: "Stall cycles",
};

export default function RankedLines({ result }) {
  const [metric, setMetric] = useState("stalls");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rows = Object.values(result.line_stats || {})
    .sort((a,b) => b[metric] - a[metric] || a.line - b.line).slice(0,10);
  async function save() {
    setBusy(true);
    setError("");
    try { await downloadReport(result); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <div className="line-ranking">
    <button type="button" disabled={busy} onClick={save}>
      {busy ? "Preparing report…" : "Download HTML report"}
    </button>
    {error && <p role="alert">{error}</p>}
    <details>
      <summary>Top source lines</summary>
      <label>Rank by{" "}
        <select value={metric} onChange={e=>setMetric(e.target.value)}>
          {Object.entries(columns).slice(2).map(([key,name])=>
            <option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      {!rows.length ? <p>No mapped lines in this trace.</p> :
        <div style={{overflowX:"auto"}}>
          <table className="annotated-table">
            <thead><tr>{Object.values(columns).map(name=><th key={name}>{name}</th>)}<th>Change to test</th></tr></thead>
            <tbody>{rows.map(row=><tr key={row.line}>
              {Object.keys(columns).map(key=><td key={key}>{row[key]?.toLocaleString() ?? "—"}</td>)}
              <td style={{minWidth:230,whiteSpace:"normal"}}>{row.hint || "—"}</td>
            </tr>)}</tbody>
          </table>
        </div>}
    </details>
  </div>;
}
