import { benchmarks } from "./components/landing/benchmarks";
const sources = import.meta.glob("../../backend/benchmarks/*.cpp", {
  eager: true,
  query: "?raw",
  import: "default",
});
export const bundledPresets = benchmarks.flatMap(({ id, title, file }) => {
  const code = sources["../../backend/benchmarks/" + file];
  return code ? [{ id, name: title, code }] : [];
});
export function mergePresets(serverPresets) {
  const presets = new Map(bundledPresets.map((preset) => [preset.id, preset]));
  for (const preset of serverPresets) presets.set(preset.id, preset);
  return Array.from(presets.values());
}
