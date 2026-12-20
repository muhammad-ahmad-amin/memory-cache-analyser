import test from "node:test";
import assert from "node:assert/strict";
import { cacheAt, nextMiss, findBranch } from "../src/playback.js";

const page = {offset:512, first_miss:0, next_miss:1025, previous_branch:380, next_branch:1240};
const events = [
  {kind:"WRITE", addr:"0xffffffffffffffc0", set:0, way:0, l1_hit:false},
  {kind:"READ", addr:"0xffffffffffffffc4", set:0, way:0, l1_hit:true},
  {kind:"BRANCH", bp_ok:false},
  {kind:"READ", addr:"0x80", set:0, way:0, l1_hit:false},
];

test("seek in both directions without mutating checkpoint", () => {
  const original = [[{v:0, d:0}]];
  const read = i => cacheAt(original, [1], events, i, 64);
  assert.equal(read(3).sets[0][0].t, "0x2");
  assert.equal(read(3).misses[0], 3);
  assert.equal(read(2).sets[0][0].t, "0x3ffffffffffffff");
  assert.equal(read(2).sets[0][0].d, true);
  assert.equal(original[0][0].v, 0);
});

test("branch, miss and wrap navigation across pages", () => {
  assert.equal(nextMiss(events, page, 0), 514);
  assert.equal(nextMiss(events, page, 3), 1025);
  assert.equal(nextMiss(events, {...page, next_miss:-1}, 3), 0);
  assert.equal(findBranch(events, page, 2, -1), 380);
  assert.equal(findBranch(events, page, 2, 1), 1240);
  assert.equal(findBranch(events, page, 3, -1), 514);
});

import { eventRoute, walk } from "../src/route.js";

test("request stops at the first cache hit", () => {
  for (const [event, last] of [
    [{l1_hit:true, l2_hit:true}, "L1D"],
    [{l2_hit:true, l3_hit:true}, "L2"],
    [{l3_hit:true}, "L3"],
    [{}, "DRAM"],
  ]) {
    const path = eventRoute({kind:"READ", ...event});
    assert.equal(path.at(-1).name, last);
    assert.ok(path.slice(1, -1).every(n => n.status === "Miss"));
  }
});

test("branch path uses recorded prediction, outcome and update", () => {
  const path = eventRoute({kind:"BRANCH", before:1, after:2, taken:true, bp_ok:false});
  assert.deepEqual(path.map(n => n.status), ["Fetch", "not taken", "taken", "1 → 2", "Flush"]);
});

test("guided walk follows the cache hierarchy back to the CPU", () => {
  const steps = walk({kind:"READ", tlb_hit:false});
  assert.deepEqual(steps.map(s=>s.at), [0,1,2,3,3,5,6,7,8,7,6,5,3,4]);
  assert.deepEqual(walk({kind:"WRITE", l1_hit:true}).map(s=>s.at), [0,1,2,3,5,3,4]);
  assert.deepEqual(walk({kind:"READ", l2_hit:true}).map(s=>s.at), [0,1,2,3,5,6,5,3,4]);
});
test("branch events stay inside the CPU", () => {
  const steps=walk({kind:"BRANCH", before:2, after:1, taken:false, bp_ok:false});
  assert.deepEqual(steps.map(s=>s.at), [0,1,2,3,4]);
  assert.equal(steps.at(-1).title,"Change direction");
});
