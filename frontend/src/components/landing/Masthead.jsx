import "./Masthead.css";
import React from "react";
export default function Masthead({ onHome, onWorkspace, overview = false }) {
  return (
    <header className={overview ? "mast" : "mast mast-work"}>
      <button className="identity" aria-label="memprof home" onClick={onHome}>
        <span className="memory-mark" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        memprof
      </button>
      {overview && (
        <nav className="mast-links" aria-label="On this page">
          {[
            ["method", "Method"],
            ["locality", "Access patterns"],
            ["benchmarks", "Benchmarks"],
          ].map(([id, name]) => (
            <a key={id} href={"#" + id}>
              {name}
            </a>
          ))}
        </nav>
      )}
      <button className="worklink" onClick={overview ? onWorkspace : onHome}>
        {overview ? "Trace workspace" : "Overview"}
      </button>
    </header>
  );
}
