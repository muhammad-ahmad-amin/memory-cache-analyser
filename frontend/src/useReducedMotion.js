import { useSyncExternalStore } from "react";
const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeToMotionPreference(notify) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}
export default function useReducedMotion() {
  return useSyncExternalStore(
    subscribeToMotionPreference,
    () => window.matchMedia(motionQuery).matches,
    () => false,
  );
}
