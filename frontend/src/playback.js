export function cacheAt(checkpoint, initialMisses, events, step, blockSize) {
  const sets = checkpoint.slice();
  const misses = initialMisses.slice();
  for (let i = 0; i <= step && i < events.length; ++i) {
    const e = events[i];
    if (e.kind === "BRANCH") continue;
    const row = sets[e.set];
    if (row === checkpoint[e.set]) sets[e.set] = row.slice();
    if (!e.l1_hit) misses[e.set]++;
    const tag = BigInt(e.addr) / BigInt(blockSize * sets.length);
    sets[e.set][e.way] = {
      v: 1,
      d: e.kind === "WRITE" || (e.l1_hit && row[e.way].d),
      t: "0x" + tag.toString(16),
    };
  }
  return { sets, misses };
}

export function nextMiss(events, page, step) {
  const i = events.findIndex((e, i) => i > step &&
    (e.kind === "BRANCH" ? !e.bp_ok : !e.l1_hit));
  if (i >= 0) return page.offset + i;
  return page.next_miss >= 0 ? page.next_miss : page.first_miss;
}

export function findBranch(events, page, step, direction) {
  for (let i = step + direction; i >= 0 && i < events.length; i += direction) {
    if (events[i].kind === "BRANCH") return page.offset + i;
  }
  return direction > 0 ? page.next_branch : page.previous_branch;
}
