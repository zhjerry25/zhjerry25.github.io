import type { RefObject } from "preact";
import { memo } from "preact/compat";
import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Lang } from "../../i18n/utils";
import type { Item } from "../../utils/oi/model";
import { buildLinkPaths, fitGraph, idFont, labelsAtScale, tagFont } from "../../utils/oi/graphGeometry.mjs";
import { useGraphCamera } from "./useGraphCamera";
import { copy } from "./copy";

interface GraphNode {
  id: string;
  label: string;
  color: string;
  tag: boolean;
  recent: boolean;
  degree: number;
  component: number;
  x: number;
  y: number;
}
type Edge = { source: string; target: string };
export interface GraphProps {
  graph: { nodes: GraphNode[]; edges: Edge[] };
  items: (Item & { filename: string })[];
  lang: Lang;
  base: string;
}
interface SceneProps extends Pick<GraphProps, "graph" | "lang"> {
  focus: { id: string; revision: number };
  onFocus: (id: string) => void;
  matches: Set<string> | null;
}
type Scene = ReturnType<typeof fitGraph>;
type Mark = GraphNode & { r: number };
const empty = new Set<string>();

const Marks = memo(function Marks({
  nodes,
  band,
  active,
  matches,
  selected,
  lang,
}: {
  nodes: Mark[];
  band: number;
  active: Set<string>;
  matches: Set<string> | null;
  selected: string;
  lang: Lang;
}) {
  return (
    <g class="oi-marks">
      {nodes.map((n) => {
        const r = n.r / Math.sqrt(band);
        const lit = active.has(n.id) || matches?.has(n.id);
        return (
          <g
            key={n.id}
            data-node={n.id}
            class={"oi-node " + (n.tag ? "oi-hub" : "oi-problem")}
            style={{ color: n.color }}
            role="button"
            tabIndex={-1}
            aria-pressed={n.id === selected}
            aria-label={(n.tag ? copy[lang].topics : copy[lang].problem) + " · " + n.label}
            data-lit={!!lit}
            data-match={!!matches?.has(n.id)}
            data-muted={
              matches && !n.tag ? !matches.has(n.id) && n.id !== selected : !!(active.size || matches) && !lit
            }
          >
            <circle class="oi-dot" cx={n.x} cy={n.y} r={r} />
            {n.recent && <circle class="oi-recent-ring" cx={n.x} cy={n.y} r={r + 2 / Math.sqrt(band)} />}
            {n.id === selected && (
              <circle class="oi-selection" cx={n.x} cy={n.y} r={r + 4 / Math.sqrt(band)} />
            )}
          </g>
        );
      })}
    </g>
  );
});

function useScene(graph: GraphProps["graph"], svg: RefObject<SVGSVGElement>) {
  const [scene, setScene] = useState<Scene>(() => fitGraph(graph, 766, graph.nodes.length <= 24 ? 360 : 515));
  useLayoutEffect(() => {
    const element = svg.current!;
    const ctx = document.createElement("canvas").getContext("2d")!;
    const measure = (text: string, tag: boolean) => {
      ctx.font = tag ? tagFont : idFont;
      return ctx.measureText(text).width;
    };
    let size = "",
      alive = true;
    function fit(force = false) {
      if (!alive) return;
      const w = element.clientWidth,
        h = element.clientHeight;
      if (w < 20 || h < 20 || (!force && size === w + "x" + h)) return;
      size = w + "x" + h;
      setScene(fitGraph(graph, w, h, measure));
    }
    fit();
    const observer = new ResizeObserver(() => fit());
    observer.observe(element);
    if (document.fonts.status === "loading") document.fonts.ready.then(() => fit(true));
    return () => {
      alive = false;
      observer.disconnect();
    };
  }, [graph]);
  return scene;
}

export function GraphScene({ graph, lang, focus, onFocus, matches }: SceneProps) {
  const t = copy[lang],
    svg = useRef<SVGSVGElement>(null);
  const scene = useScene(graph, svg);
  const { width, height, nodes } = scene;
  const byId = useMemo(() => new Map<string, Mark>(nodes.map((n: Mark) => [n.id, n])), [scene]);
  const adjacent = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const n of nodes) map.set(n.id, new Set([n.id]));
    for (const { source, target } of graph.edges) {
      map.get(source)!.add(target);
      map.get(target)!.add(source);
    }
    return map;
  }, [graph]);
  const basePaths = useMemo(() => buildLinkPaths(graph, byId), [graph, byId]);
  const [hover, setHover] = useState("");
  const highlighted = hover || focus.id;
  const active = adjacent.get(highlighted) ?? empty;
  const selectedNeighbors = adjacent.get(focus.id) ?? empty;
  const hotPaths = useMemo(() => {
    if (!highlighted) return [];
    const hub = basePaths.find((p) => p.id === highlighted);
    if (hub) return [hub];
    const from = byId.get(highlighted)!;
    return [...active]
      .filter((id) => id !== highlighted)
      .map((id) => {
        const to = byId.get(id)!;
        return { id, d: "M" + from.x + " " + from.y + "L" + to.x + " " + to.y };
      });
  }, [highlighted, basePaths, byId, active]);
  const camera = useGraphCamera(
    svg,
    width,
    height,
    (id) => {
      setHover("");
      onFocus(id);
    },
    (p, tolerance) => {
      let nearest = "",
        best = Infinity;
      for (const n of nodes) {
        const d = Math.hypot(n.x - p.x, n.y - p.y);
        if (d <= n.r + tolerance && d < best) {
          nearest = n.id;
          best = d;
        }
      }
      return nearest;
    },
  );
  useLayoutEffect(() => {
    const n = byId.get(focus.id);
    setHover("");
    if (!n) {
      camera.go(camera.overview, focus.revision > 0);
      return;
    }
    const distances = [...selectedNeighbors]
      .filter((id) => id !== n.id)
      .map((id) => {
        const to = byId.get(id)!;
        return Math.max(Math.abs(to.x - n.x) / (width * 0.42), Math.abs(to.y - n.y) / (height * 0.42));
      })
      .sort((a, b) => a - b);
    // Fit the typical neighborhood. A distant bridge must not undo the zoom.
    const typical = distances[Math.floor(distances.length * 0.75)] || 0.3;
    const k = Math.max(1.8, Math.min(n.tag ? 3.5 : 4, 1 / typical));
    camera.go({ x: n.x, y: n.y, k }, true);
  }, [focus, scene]);
  const labels = useMemo(
    () => labelsAtScale(scene, camera.band, focus.id, selectedNeighbors),
    [scene, camera.band, focus.id, selectedNeighbors],
  );
  const tags = useMemo(() => graph.nodes.filter((n) => n.tag), [graph]);
  useLayoutEffect(() => {
    const reset = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const target = e.target;
      if (target instanceof Element && target !== document.body && !target.closest(".oi-solutions")) return;
      e.preventDefault();
      onFocus("");
    };
    document.addEventListener("keydown", reset);
    return () => document.removeEventListener("keydown", reset);
  }, [onFocus]);
  return (
    <section class="oi-explorer" aria-label={t.graph}>
      <header class="oi-graph-head">
        <h2>{t.graph}</h2>
        <div class="oi-tools">
          {tags.length > 0 && (
            <select
              aria-label={t.locateTag}
              value={byId.get(focus.id)?.tag ? focus.id : ""}
              onChange={(e) => onFocus(e.currentTarget.value)}
            >
              <option value="">{t.locateTag}</option>
              {tags.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
          )}
          <div class="oi-controls">
            <button
              type="button"
              aria-label={t.zoomOut}
              disabled={camera.limit === "min"}
              onClick={() => camera.zoom(1 / 1.5, undefined, true)}
            >
              −
            </button>
            <output ref={camera.output} aria-live="off" aria-label={t.scale}>
              100%
            </output>
            <button
              type="button"
              aria-label={t.zoomIn}
              disabled={camera.limit === "max"}
              onClick={() => camera.zoom(1.5, undefined, true)}
            >
              +
            </button>
            <button type="button" class="oi-reset" onClick={() => onFocus("")}>
              {t.overview}
            </button>
          </div>
        </div>
      </header>
      <svg
        ref={svg}
        class="oi-graph"
        data-compact={graph.nodes.length <= 24}
        viewBox={"0 0 " + width + " " + height}
        role="group"
        tabIndex={0}
        aria-label={t.graph}
        onPointerOver={(e) => {
          if (e.pointerType !== "touch" && !e.buttons)
            setHover((e.target as Element).closest("[data-node]")?.getAttribute("data-node") ?? "");
        }}
        onPointerLeave={() => setHover("")}
        onClick={(e) => {
          if (e.detail === 0)
            onFocus((e.target as Element).closest("[data-node]")?.getAttribute("data-node") ?? "");
        }}
      >
        <g class="oi-links" data-muted={!!highlighted}>
          {basePaths.map((p) => (
            <path key={p.id} d={p.d} style={{ color: byId.get(p.id)!.color }} />
          ))}
        </g>
        {hotPaths.map((p) => (
          <path key={p.id} class="oi-hot-links" d={p.d} style={{ color: byId.get(p.id)!.color }} />
        ))}
        <Marks
          nodes={nodes}
          band={camera.band}
          active={active}
          matches={matches}
          selected={focus.id}
          lang={lang}
        />
        <g class="oi-svg-labels">
          {labels.map((n) => (
            <text
              key={n.id}
              data-node={n.id}
              class={n.tag ? "oi-topic-label" : "oi-problem-id"}
              style={{ color: byId.get(n.id)!.color }}
              data-muted={
                matches && !n.tag
                  ? !matches.has(n.id) && n.id !== focus.id
                  : !!(active.size || matches) && !active.has(n.id) && !matches?.has(n.id)
              }
              data-lit={active.has(n.id) || !!matches?.has(n.id)}
              x={n.x}
              y={n.y}
              font-size={(n.tag ? 13 : 11) / camera.band}
              stroke-width={3 / camera.band}
              aria-hidden="true"
            >
              {n.lines.map((line: string, i: number) => (
                <tspan key={i} x={n.x} dy={i ? n.lineHeight / camera.band : 0}>
                  {line}
                </tspan>
              ))}
            </text>
          ))}
        </g>
      </svg>
      <footer class="oi-legend">
        <span>
          <i class="oi-key-tag" />
          {t.topics}
        </span>
        <span>
          <i class="oi-key-problem" />
          {t.problem}
        </span>
        <span>
          <i class="oi-key-recent" />
          {t.recentKey}
        </span>
        <small>{t.wheelHint}</small>
      </footer>
    </section>
  );
}
