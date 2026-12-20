import test from "node:test";
import assert from "node:assert/strict";
import { stackPose } from "../src/components/landing/stackMotion.js";

test("the assembled stack opens one seam at a time", () => {
  assert.deepEqual(stackPose(0).gaps, [0, 0, 0]);
  assert.deepEqual(stackPose(0.32).gaps, [1, 0, 0]);
  assert.deepEqual(stackPose(0.65).gaps, [1, 1, 0]);
  assert.deepEqual(stackPose(1).gaps, [1, 1, 1]);
  const { y } = stackPose(0);
  assert.deepEqual(
    y.slice(1).map((v, i) => v - y[i]),
    [25, 25, 25],
  );
});

test("reversing scroll closes the same seams in reverse order", () => {
  let last = stackPose(1);
  for (let n = 999; n >= 0; n--) {
    const pose = stackPose(n / 1000);
    assert.ok(pose.gaps.every((gap, i) => gap <= last.gaps[i]));
    assert.ok(pose.gaps.filter((g) => g > 0 && g < 1).length <= 1);
    assert.ok(pose.y.every((y, i) => Math.abs(y - last.y[i]) < 1));
    last = pose;
  }
  assert.deepEqual(last, stackPose(0));
});
