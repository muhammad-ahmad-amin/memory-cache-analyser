import React from "react";
import { Lightbulb } from "lucide-react";

export default function AnnotatedCodeView({ code, lineStats, activeLine, onSelectLine }) {
  const lines = code.split("\n");
  const maxStalls = Math.max(
    1,
    ...Object.values(lineStats || {}).map((s) => s.stalls || 0)
  );

  return (
    <div className="card" style={{ overflowX: "auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
        <h3 style={{ margin: 0 }}>Exact Source Line Attribution</h3>
        <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
          Click any profiled line to animate it in Visual Cache &amp; Memory
        </span>
      </div>
      <table className="annotated-table">
        <thead>
          <tr>
            <th>Line</th>
            <th>L1D Miss</th>
            <th>L2/L3 Miss</th>
            <th>DTLB Miss</th>
            <th>Br Mispred</th>
            <th>Stalls</th>
            <th>Source Code</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((text, idx) => {
            const lineNo = idx + 1;
            const st = lineStats?.[String(lineNo)];
            const heat = st ? Math.min(0.35, (st.stalls / maxStalls) * 0.35) : 0;
            const isActive = activeLine === lineNo;
            return (
              <React.Fragment key={lineNo}>
                <tr
                  onClick={() => st?.first_event != null && onSelectLine?.(lineNo)}
                  title={st ? `Click to inspect Line ${lineNo} in Visual Cache & Memory` : undefined}
                  style={{
                    cursor: st?.first_event != null ? "pointer" : "default",
                    backgroundColor: isActive
                      ? "rgba(56, 189, 248, 0.18)"
                      : heat > 0.02
                      ? `rgba(239, 68, 68, ${heat.toFixed(2)})`
                      : "transparent",
                  }}
                >
                  <td style={{ color: "#64748b" }}>{lineNo}</td>
                  <td>
                    {st?.l1d_misses ? (
                      <span className="pill miss">{st.l1d_misses}</span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td>
                    {st && st.l2_misses + st.l3_misses > 0 ? (
                      <span className="pill warn">
                        {st.l2_misses}/{st.l3_misses}
                      </span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td>
                    {st?.dtlb_misses ? (
                      <span className="pill warn">{st.dtlb_misses}</span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td>
                    {st?.branch_mispredicts ? (
                      <span className="pill miss">{st.branch_mispredicts}</span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td style={{ color: st?.stalls ? "#dc2626" : "#64748b" }}>
                    {st?.stalls ? st.stalls.toLocaleString() : "-"}
                  </td>
                  <td style={{ color: "#204966" }}>{text || " "}</td>
                </tr>
                {st?.hint && (
                  <tr>
                    <td colSpan={7} style={{ background: "#fffbeb", whiteSpace: "normal", padding: "6px 12px" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#b45309", fontFamily: "Inter, sans-serif", fontSize: "0.78rem" }}>
                        <Lightbulb size={14} /> <strong>Line {lineNo} Optimization Hint:</strong> {st.hint}
                      </span>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
