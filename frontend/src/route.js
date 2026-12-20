export function eventRoute(e) {
  if (e.kind === "BRANCH") {
    const predicted = e.before >= 2 ? "taken" : "not taken";
    return [
      {
        name: "PC",
        status: "Fetch",
        text: "The CPU encounters a conditional branch.",
      },
      {
        name: "Predict",
        status: predicted,
        text: "Counter " + e.before + " predicts " + predicted + ".",
      },
      {
        name: "Resolve",
        status: e.taken ? "taken" : "not taken",
        text:
          "The condition resolves to " + (e.taken ? "taken." : "not taken."),
      },
      {
        name: "Update",
        status: e.before + " → " + e.after,
        text:
          "The predictor updates entry " + e.index + " for future branches.",
      },
      {
        name: "Pipeline",
        status: e.bp_ok ? "Correct" : "Flush",
        text: e.bp_ok
          ? "The CPU keeps the predicted instruction stream."
          : "The CPU discards wrong-path work and redirects the pipeline.",
      },
    ];
  }
  const write = e.kind === "WRITE";
  const route = [
    {
      name: "Core",
      status: write ? "Store" : "Load",
      text: write
        ? "The CPU requests a write to this address."
        : "The CPU requests data at this address.",
    },
  ];
  for (const [name, hit] of [
    ["L1D", e.l1_hit],
    ["L2", e.l2_hit],
    ["L3", e.l3_hit],
    ["DRAM", true],
  ]) {
    route.push({
      name,
      status: name === "DRAM" ? "Memory" : hit ? "Hit" : "Miss",
      text:
        name === "DRAM"
          ? "All three caches missed. Main memory supplies the data."
          : hit
            ? name + " contains the requested data."
            : name + " missed. The request continues to the next level.",
    });
    if (hit) break;
  }
  return route;
}

// 0–4 run across the CPU. 5–8 follow the memory path right to left.
export function walk(e) {
  const route = eventRoute(e);
  if (e.kind === "BRANCH")
    return route.map((r, at) => ({
      ...r,
      at,
      title: [
        "Read the instruction",
        "Make a prediction",
        "Check the condition",
        "Remember the outcome",
        e.bp_ok ? "Prediction correct" : "Change direction",
      ][at],
    }));
  const write = e.kind === "WRITE";
  const result = [
    {
      at: 0,
      title: "Fetch the instruction",
      text:
        e.ifetch_hit === false
          ? "The instruction was missing from the instruction cache. The CPU has to fetch it first."
          : "The CPU reads the next instruction from its instruction cache.",
    },
    {
      at: 1,
      title: write ? "Decode a write" : "Decode a read",
      text: write
        ? "The instruction tells the CPU to store a value in memory."
        : "The instruction tells the CPU to load a value from memory.",
    },
    {
      at: 2,
      title: "Calculate the address",
      text: "The CPU works out where the value lives in memory.",
    },
    {
      at: 3,
      title: "Start with L1",
      text: "The CPU checks its smallest and closest data cache first.",
    },
  ];
  if (e.tlb_hit === false)
    result.splice(3, 0, {
      at: 3,
      title: "Look up the memory page",
      text: "The translation cache has no entry for this address. Finding the page adds 40 cycles in this model.",
    });
  for (let i = 1; i < route.length; i++) {
    const r = route[i],
      name = ["", "L1", "L2", "L3", "RAM"][i],
      next = ["", "L2", "L3", "RAM"][i];
    const miss = r.status === "Miss";
    result.push({
      at: 4 + i,
      status: i === 4 ? "Found" : r.status,
      title:
        i === 4 ? "Read from main memory" : name + (miss ? " miss" : " hit"),
      text: miss
        ? "The data isn’t in " + name + ". Check " + next + " next."
        : i === 4
          ? "All three caches missed. Getting the data from RAM costs 200 extra cycles."
          : "The data is in " +
            name +
            ". " +
            (i === 1
              ? "No other cache needs to be checked."
              : "There’s no need to go to RAM."),
    });
  }
  for (let i = route.length - 2; i >= 1; i--) {
    result.push({
      at: 4 + i,
      back: true,
      title: "Fill L" + i,
      text:
        "A copy goes into L" +
        i +
        " so the next request for this data can be faster.",
    });
  }
  result.push({
    at: 3,
    back: true,
    title: write ? "Update the cache line" : "Return the value",
    text: write
      ? "The CPU changes the cached copy. It will need to be written back later."
      : "The requested value travels from L1 to the CPU.",
  });
  result.push({
    at: 4,
    back: true,
    title: write ? "Write complete" : "Read complete",
    text: write
      ? "The updated value is now in L1."
      : "The CPU puts the value in a register where it can use it.",
  });
  return result;
}
