import React, { useState } from "react";
import { Play, Pause } from "lucide-react";
import TraceBoard from "./TraceBoard";

export default function Example() {
  const [deep, setDeep] = useState(true);
  const [playing, play] = useState(false);
  const [pass, replay] = useState(0);
  const event = {
    kind: "READ",
    l1_hit: !deep,
    l2_hit: false,
    l3_hit: false,
    tlb_hit: true,
    stall_cycles: deep ? 200 : 0,
  };
  return (
    <div className="example">
      <div className="example-actions">
        <div className="mode-switch">
          {["L1 hit", "RAM access"].map((name, i) => (
            <button
              key={name}
              aria-pressed={deep === !!i}
              onClick={() => {
                setDeep(!!i);
                replay(pass + 1);
                play(true);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <button className="example-play" onClick={() => play(!playing)}>
          {playing ? <Pause size={16} /> : <Play size={16} />}
          {playing ? "Pause example" : "Play example"}
        </button>
      </div>
      <TraceBoard
        sample
        key={pass}
        event={event}
        source="int value = data[i];"
        playing={playing}
        onPause={() => play(false)}
        onFinish={() => {
          play(false);
          replay(pass + 1);
        }}
      />
    </div>
  );
}
