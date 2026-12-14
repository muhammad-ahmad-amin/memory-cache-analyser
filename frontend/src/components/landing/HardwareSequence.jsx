import "./HardwareSequence.css";
import React from "react";
const sheets = [0, 1, 2].map(
  (index) => import.meta.env.BASE_URL + "hardware/hardware-" + index + ".webp",
);
const poster = import.meta.env.BASE_URL + "hardware/frame-0.png";
export default function HardwareSequence({ reduce, track }) {
  const canvasRef = React.useRef(null);
  React.useEffect(() => {
    const canvas = canvasRef.current,
      section = track.current;
    if (!canvas || !section) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (reduce) return;
    let target = 0,
      current = 0,
      drawn = -1,
      raf = 0,
      disposed = false;
    const images = sheets.map(() => new Image());
    function draw(frame) {
      if (frame === drawn) return;
      const image = images[Math.floor(frame / 30)];
      if (!image.complete || !image.naturalWidth) return;
      const cell = frame % 30,
        w = image.naturalWidth / 5,
        h = image.naturalHeight / 6;
      ctx.drawImage(
        image,
        (cell % 5) * w,
        Math.floor(cell / 5) * h,
        w,
        h,
        0,
        0,
        768,
        432,
      );
      drawn = frame;
    }
    function tick() {
      raf = 0;
      const distance = target - current;
      current = Math.abs(distance) > 0.04 ? current + distance * 0.09 : target;
      draw(Math.round(current));
      if (current !== target) raf = requestAnimationFrame(tick);
    }
    function onScroll() {
      const rect = section.getBoundingClientRect(),
        scroll = window.scrollY;
      const wide = window.matchMedia("(min-width: 1025px)").matches;
      const travel = wide
        ? Math.max(1, rect.top + scroll + rect.height - window.innerHeight)
        : Math.max(1, rect.height * 0.75);
      const position = wide ? scroll : -rect.top;
      target = 89 * Math.max(0, Math.min(1, position / travel));
      if (!raf) raf = requestAnimationFrame(tick);
    }
    images.forEach((image, i) => {
      image.onload = () => {
        if (!disposed) draw(Math.round(current));
      };
      image.src = sheets[i];
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      images.forEach((image) => (image.onload = null));
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [reduce, track]);
  return (
    <canvas
      ref={canvasRef}
      width={768}
      height={432}
      role="img"
      aria-label="Hardware animation showing memory access through the cache hierarchy"
      className="hardware-sequence"
      style={{ backgroundImage: "url(" + poster + ")" }}
    />
  );
}
