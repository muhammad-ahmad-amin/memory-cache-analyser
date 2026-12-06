import React from "react";
import { motion } from "framer-motion";

export default function AddressDecoder({ current, config, step }) {
  const blockSize = config?.l1d_block || 64;
  const l1dSize = config?.l1d_size || 32768;
  const assoc = config?.l1d_assoc || 8;

  const numSets = Math.max(1, Math.floor(l1dSize / (assoc * blockSize)));
  const offsetBits = Math.max(1, Math.round(Math.log2(blockSize)));
  const indexBits = Math.max(0, Math.round(Math.log2(numSets)));
  const tagBits = Math.max(1, 64 - indexBits - offsetBits);

  let tagHex = "—";
  let indexVal = current?.set ?? "—";
  let indexBin = "—";
  let offsetVal = "—";
  let offsetBin = "—";

  if (current?.addr) {
    try {
      const addr = BigInt(current.addr);
      const offsetMask = (1n << BigInt(offsetBits)) - 1n;
      const indexMask = indexBits > 0 ? (1n << BigInt(indexBits)) - 1n : 0n;

      const offsetNum = addr & offsetMask;
      const indexNum = indexBits > 0 ? (addr >> BigInt(offsetBits)) & indexMask : 0n;
      const tagNum = addr >> BigInt(offsetBits + indexBits);

      tagHex = "0x" + tagNum.toString(16);
      indexVal = Number(indexNum);
      indexBin = indexBits > 0 ? indexNum.toString(2).padStart(indexBits, "0") : "0";
      offsetVal = Number(offsetNum);
      offsetBin = offsetNum.toString(2).padStart(offsetBits, "0");
    } catch {
      // keep fallback
    }
  }

  const outcome = !current
    ? null
    : current.l1_hit
    ? { label: "TAG MATCH → L1D HIT", color: "#16a34a", bg: "#f0fdf4" }
    : current.evicted
    ? { label: "TAG MISMATCH → MISS + LRU EVICTION", color: "#d97706", bg: "#fffbeb" }
    : { label: "TAG MISMATCH → L1D MISS", color: "#dc2626", bg: "#fef2f2" };

  return (
    <div className="card">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div>
          <h3 style={{ margin: 0 }}>Address Decoder (Tag | Index | Block Offset)</h3>
          <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
            {numSets} sets × {assoc} ways × {blockSize} B line = {tagBits}b Tag + {indexBits}b Index + {offsetBits}b Offset
          </span>
        </div>

        {outcome && (
          <motion.span
            key={`outcome-${step}`}
            initial={{ scale: 0.92, opacity: 0.5 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="pill"
            style={{
              background: outcome.bg,
              color: outcome.color,
              border: `1px solid ${outcome.color}`,
              fontWeight: 700,
            }}
          >
            {outcome.label}
          </motion.span>
        )}
      </div>

      {/* Textbook 64-bit Address Register Bar */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "3fr 1.4fr 1.2fr",
          gap: 6,
          fontFamily: "JetBrains Mono, monospace",
        }}
      >
        {/* TAG */}
        <motion.div
          key={`tag-${step}`}
          initial={{ y: -3, opacity: 0.7 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.18 }}
          style={{
            border: "1.5px solid #0369a1",
            borderRadius: 6,
            background: "#f0f9ff",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              background: "#0369a1",
              color: "#ffffff",
              fontSize: "0.72rem",
              fontWeight: 700,
              padding: "4px 10px",
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <span>TAG</span>
            <span>{tagBits} bits (63..{indexBits + offsetBits})</span>
          </div>
          <div style={{ padding: "8px 10px", fontSize: "0.85rem", fontWeight: 700, color: "#0f172a" }}>
            {tagHex}
          </div>
          <div style={{ padding: "0 10px 8px", fontSize: "0.7rem", color: "#475569" }}>
            Compared against {assoc} ways in Set {indexVal}
          </div>
        </motion.div>

        {/* INDEX */}
        <motion.div
          key={`idx-${step}`}
          initial={{ y: -3, opacity: 0.7 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.18, delay: 0.05 }}
          style={{
            border: "1.5px solid #7c3aed",
            borderRadius: 6,
            background: "#f5f3ff",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              background: "#7c3aed",
              color: "#ffffff",
              fontSize: "0.72rem",
              fontWeight: 700,
              padding: "4px 10px",
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <span>SET INDEX</span>
            <span>{indexBits}b</span>
          </div>
          <div style={{ padding: "8px 10px", fontSize: "0.85rem", fontWeight: 700, color: "#0f172a" }}>
            Set {indexVal}
          </div>
          <div style={{ padding: "0 10px 8px", fontSize: "0.7rem", color: "#5b21b6" }}>
            0b{indexBin}
          </div>
        </motion.div>

        {/* OFFSET */}
        <motion.div
          key={`off-${step}`}
          initial={{ y: -3, opacity: 0.7 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.18, delay: 0.1 }}
          style={{
            border: "1.5px solid #475569",
            borderRadius: 6,
            background: "#f8fafc",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              background: "#475569",
              color: "#ffffff",
              fontSize: "0.72rem",
              fontWeight: 700,
              padding: "4px 10px",
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <span>OFFSET</span>
            <span>{offsetBits}b</span>
          </div>
          <div style={{ padding: "8px 10px", fontSize: "0.85rem", fontWeight: 700, color: "#0f172a" }}>
            +{offsetVal} B
          </div>
          <div style={{ padding: "0 10px 8px", fontSize: "0.7rem", color: "#475569" }}>
            0b{offsetBin}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
