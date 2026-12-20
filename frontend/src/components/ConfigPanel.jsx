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
    <>
      <div style={{ display: "flex", gap: 8, marginTop: 0 }}>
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
      <div className="card settings">
        <h2>
          <Sliders size={16} /> Hardware settings
        </h2>
        <fieldset
          disabled={loading}
          style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}
        >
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
          <details>
            <summary>Advanced settings</summary>
            <div className="controls-grid">
              {[
                ["l1d_block", "L1D line bytes", [16, 32, 64]],
                ["l1i_size", "L1I size (KB)", [8, 16, 32, 64, 128], 1024],
                ["l1i_assoc", "L1I ways", [1, 2, 4, 8, 16]],
                ["l2_assoc", "L2 ways", [1, 2, 4, 8, 16]],
                ["l3_size", "L3 size (MB)", [1, 2, 4, 8, 16], 1048576],
                ["l3_assoc", "L3 ways", [1, 2, 4, 8, 16]],
                ["itlb_entries", "ITLB entries", [16, 32, 64, 128]],
                [
                  "bp_size",
                  "Predictor entries",
                  [256, 1024, 4096, 8192, 16384],
                ],
                [
                  "max_ins",
                  "Instruction limit",
                  [10000, 100000, 500000, 1500000, 3000000, 5000000],
                ],
              ].map(([key, label, options, scale = 1]) => (
                <div key={key} className="field">
                  <label htmlFor={key}>{label}</label>
                  <select
                    id={key}
                    value={config[key]}
                    onChange={(e) => set(key, Number(e.target.value))}
                  >
                    {options.map((n) => (
                      <option key={n} value={n * scale}>
                        {n.toLocaleString()}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </details>
        </fieldset>
      </div>
    </>
  );
}
