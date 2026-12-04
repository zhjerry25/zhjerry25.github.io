import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { RefObject } from "preact";

type Camera = { x: number; y: number; k: number };
type Pixel = { x: number; y: number };
type Contact = Pixel & { start: Pixel; moved: boolean; id: string };
const bands = [1, 1.25, 1.5, 2, 2.5, 3.2, 4, 5, 6.4, 8];
const clamp = (k: number) => Math.max(1, Math.min(8, k));
const nodeAt = (target: EventTarget | null) =>
  target instanceof Element ? (target.closest("[data-node]")?.getAttribute("data-node") ?? "") : "";

export function useGraphCamera(
  svg: RefObject<SVGSVGElement>,
  width: number,
  height: number,
  activate: (id: string) => void,
  nearest: (point: Pixel, tolerance: number) => string,
) {
  const overview = { x: width / 2, y: height / 2, k: 1 };
  const current = useRef<Camera>(overview);
  const target = useRef<Camera>(overview);
  const frame = useRef(0);
  const paintFrame = useRef(0);
  const output = useRef<HTMLOutputElement>(null);
  const [band, setBand] = useState(1);
  const [limit, setLimit] = useState<"min" | "max" | null>("min");
  const callbacks = useRef({ activate, nearest });
  callbacks.current = { activate, nearest };

  function paint() {
    const { x, y, k } = current.current;
    const w = width / k,
      h = height / k;
    svg.current?.setAttribute("viewBox", [x - w / 2, y - h / 2, w, h].join(" "));
    if (output.current) output.current.value = Math.round(k * 100) + "%";
    setLimit(k <= 1 ? "min" : k >= 8 ? "max" : null);
    setBand(bands.findLast((b) => k + 1e-8 >= b) ?? 1);
  }
  function go(next: Camera, animate = false) {
    cancelAnimationFrame(frame.current);
    cancelAnimationFrame(paintFrame.current);
    target.current = next;
    if (!animate || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.current = next;
      paintFrame.current = requestAnimationFrame(paint);
      return;
    }
    const from = current.current,
      start = performance.now();
    function tick(now: number) {
      const t = 1 - (1 - Math.min(1, (now - start) / 300)) ** 3;
      current.current = {
        x: from.x + (next.x - from.x) * t,
        y: from.y + (next.y - from.y) * t,
        k: from.k * (next.k / from.k) ** t,
      };
      paint();
      if (t < 1) frame.current = requestAnimationFrame(tick);
    }
    frame.current = requestAnimationFrame(tick);
  }
  function zoom(factor: number, p = { x: width / 2, y: height / 2 }, animate = false) {
    const old = animate ? target.current : current.current,
      k = clamp(old.k * factor);
    go(
      {
        k,
        x: old.x + (p.x - width / 2) * (1 / old.k - 1 / k),
        y: old.y + (p.y - height / 2) * (1 / old.k - 1 / k),
      },
      animate,
    );
  }
  function pan(dx: number, dy: number) {
    const { x, y, k } = current.current;
    go({ x: x - dx / k, y: y - dy / k, k });
  }
  useLayoutEffect(() => {
    const el = svg.current!;
    const contacts = new Map<number, Contact>();
    const pixel = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) * width) / rect.width,
        y: ((e.clientY - rect.top) * height) / rect.height,
      };
    };
    const world = (p: Pixel) => {
      const { x, y, k } = current.current;
      return { x: x + (p.x - width / 2) / k, y: y + (p.y - height / 2) / k };
    };
    function down(e: PointerEvent) {
      if (e.button !== 0) return;
      const p = pixel(e);
      contacts.set(e.pointerId, { ...p, start: p, moved: false, id: nodeAt(e.target) });
      el.setPointerCapture(e.pointerId);
      if (contacts.size > 1) for (const contact of contacts.values()) contact.moved = true;
    }
    function move(e: PointerEvent) {
      const last = contacts.get(e.pointerId);
      if (!last) return;
      const p = pixel(e);
      if (!last.moved && Math.hypot(p.x - last.start.x, p.y - last.start.y) < 4) return;
      const other = [...contacts.entries()].find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        const oldDistance = Math.hypot(last.x - other.x, last.y - other.y);
        if (oldDistance >= 1) {
          const anchor = world({ x: (last.x + other.x) / 2, y: (last.y + other.y) / 2 });
          const k = clamp((current.current.k * Math.hypot(p.x - other.x, p.y - other.y)) / oldDistance);
          go({
            k,
            x: anchor.x - ((p.x + other.x) / 2 - width / 2) / k,
            y: anchor.y - ((p.y + other.y) / 2 - height / 2) / k,
          });
        }
      } else pan(p.x - last.x, p.y - last.y);
      Object.assign(last, p, { moved: true });
    }
    function up(e: PointerEvent) {
      const contact = contacts.get(e.pointerId);
      contacts.delete(e.pointerId);
      if (!contact || contact.moved) return;
      const p = pixel(e);
      const id =
        contact.id ||
        callbacks.current.nearest(world(p), (e.pointerType === "touch" ? 15 : 5) / current.current.k);
      callbacks.current.activate(id);
    }
    function cancel(e: PointerEvent) {
      contacts.delete(e.pointerId);
    }
    function wheel(e: WheelEvent) {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1);
      zoom(Math.exp(-Math.max(-200, Math.min(200, delta)) * 0.005), pixel(e));
    }
    function key(e: KeyboardEvent) {
      const step = e.shiftKey ? 100 : 40;
      switch (e.key) {
        case "+":
        case "=":
          zoom(1.5, undefined, true);
          break;
        case "-":
          zoom(1 / 1.5, undefined, true);
          break;
        case "ArrowLeft":
          pan(step, 0);
          break;
        case "ArrowRight":
          pan(-step, 0);
          break;
        case "ArrowUp":
          pan(0, step);
          break;
        case "ArrowDown":
          pan(0, -step);
          break;
        case "Enter":
        case " ": {
          const id = nodeAt(e.target);
          if (!id) return;
          callbacks.current.activate(id);
          break;
        }
        default:
          return;
      }
      e.preventDefault();
    }
    const controller = new AbortController(),
      options = { signal: controller.signal };
    el.addEventListener("pointerdown", down, options);
    el.addEventListener("pointermove", move, options);
    el.addEventListener("pointerup", up, options);
    el.addEventListener("pointercancel", cancel, options);
    el.addEventListener("lostpointercapture", cancel, options);
    el.addEventListener("wheel", wheel, { ...options, passive: false });
    el.addEventListener("keydown", key, options);
    return () => {
      controller.abort();
      cancelAnimationFrame(frame.current);
      cancelAnimationFrame(paintFrame.current);
    };
  }, [width, height]);
  return { go, zoom, output, band, limit, overview };
}
