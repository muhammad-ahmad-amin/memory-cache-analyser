import { useEffect, useRef } from "react";
export default function useViewNavigation(view) {
  const previous = useRef(view);
  useEffect(() => {
    if (previous.current === view) return;
    previous.current = view;
    window.scrollTo({ top: 0, behavior: "instant" });
    document.querySelector("#root main h1")?.focus({ preventScroll: true });
  }, [view]);
}
