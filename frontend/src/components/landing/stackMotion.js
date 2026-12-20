// Three independent seams open from the top down. Center the whole assembly
// after each movement so the lower boards never run off the stage.
export function stackPose(progress) {
  const clamp = (n) => Math.min(1, Math.max(0, n));
  const ease = (x) => x * x * x * (10 + x * (6 * x - 15));
  const gaps = [0, 1, 2].map((i) => ease(clamp(progress * 3.18 - i * 1.06)));
  const open = gaps.reduce((a, b) => a + b, 0) / 3;
  const scale = 1 - gaps[0] * 0.17 - open * 0.12;
  const offsets = [0];
  for (const gap of gaps) offsets.push(offsets.at(-1) + 25 * scale + gap * 109);
  const y = offsets.map((offset) => 257 + offset - offsets[3] / 2);
  return {
    y,
    gaps,
    scale,
    open,
    angle: 0.57 + 0.21 * open,
    tilt: 0.53 - 0.26 * gaps[0] - 0.025 * open,
  };
}
