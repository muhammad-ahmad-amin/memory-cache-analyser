const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/api/health`);
  if (!res.ok) throw new Error("Backend unreachable");
  return res.json();
}

export async function fetchBenchmarks() {
  const res = await fetch(`${API_BASE}/api/benchmarks`);
  if (!res.ok) throw new Error("Failed to load benchmarks");
  return res.json();
}

export async function runAnalysis(code, config) {
  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, config }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error((Array.isArray(data.detail) ? data.detail.map(e => e.msg).join(", ") : data.detail) || "Analysis failed");
  return data;
}

export async function runWhatIf(traceId, config, offset = 0) {
  const res = await fetch(`${API_BASE}/api/what-if`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ trace_id: traceId, config, offset }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error((Array.isArray(data.detail) ? data.detail.map(e => e.msg).join(", ") : data.detail) || "What-if simulation failed");
  return data;
}
