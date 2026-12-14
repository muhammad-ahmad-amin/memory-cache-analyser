import React from "react";
import { Sliders, Play, RefreshCw } from "lucide-react";

export default function ConfigPanel({
  config,
  onChange,
  onRun,
  onWhatIf,
  loading,
  hasTrace,
}) {
  const set = (key, val) => onChange({ ...config, [key]: val });

  return (
    <div className="card">
      <h2>
        <Sliders size={16} /> Hardware Configuration
      </h2>
      <div className="controls-grid">
        <div className="field">
          <label htmlFor="config-l1d_size">L1D Cache Size</label>
          <select
            id="config-l1d_size"
            value={config.l1d_size}
            onChange={(e) => set("l1d_size", Number(e.target.value))}
          >
            <option value={1024}>1 KB (stress test)</option>
            <option value={4096}>4 KB</option>
            <option value={16384}>16 KB</option>
            <option value={32768}>32 KB (default)</option>
            <option value={65536}>64 KB</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="config-l1d_assoc">L1D Associativity</label>
          <select
            id="config-l1d_assoc"
            value={config.l1d_assoc}
            onChange={(e) => set("l1d_assoc", Number(e.target.value))}
          >
            <option value={1}>1-way (Direct)</option>
            <option value={2}>2-way</option>
            <option value={4}>4-way</option>
            <option value={8}>8-way</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="config-l2_size">L2 Cache Size</label>
          <select
            id="config-l2_size"
            value={config.l2_size}
            onChange={(e) => set("l2_size", Number(e.target.value))}
          >
            <option value={32768}>32 KB</option>
            <option value={131072}>128 KB</option>
            <option value={262144}>256 KB</option>
            <option value={524288}>512 KB</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="config-policy">Replacement Policy</label>
          <select
            id="config-policy"
            value={config.policy}
            onChange={(e) => set("policy", e.target.value)}
          >
            <option value="lru">LRU (Least Recently Used)</option>
            <option value="fifo">FIFO (First-In First-Out)</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="config-dtlb_entries">DTLB Entries</label>
          <select
            id="config-dtlb_entries"
            value={config.dtlb_entries}
            onChange={(e) => set("dtlb_entries", Number(e.target.value))}
          >
            <option value={16}>16 entries</option>
            <option value={32}>32 entries</option>
            <option value={64}>64 entries</option>
            <option value={128}>128 entries</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="config-bp">Branch Predictor</label>
          <select
            id="config-bp"
            value={config.bp}
            onChange={(e) => set("bp", e.target.value)}
          >
            <option value="gshare">Gshare (Global History)</option>
            <option value="bimodal">Bimodal (2-bit Counter)</option>
          </select>
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
        <button
          className="btn primary"
          style={{ flex: 1 }}
          onClick={onRun}
          disabled={loading}
        >
          <Play size={15} /> {loading ? "Analyzing..." : "Compile & Analyze"}
        </button>

        {hasTrace && (
          <button
            className="btn"
            onClick={onWhatIf}
            disabled={loading}
            title="Re-simulate existing trace with new cache/branch settings"
          >
            <RefreshCw size={15} /> What-If
          </button>
        )}
      </div>
    </div>
  );
}
