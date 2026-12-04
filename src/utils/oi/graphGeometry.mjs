// All geometry below uses the SVG's overview coordinates (one CSS pixel at 1×).
const gap = 3;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));
export const tagFont = "600 13px system-ui, sans-serif";
export const idFont = "500 11px ui-monospace, SFMono-Regular, Consolas, monospace";

// The server and the hydrating browser must emit the same sequence of SVG labels.
function byId(a, b) {
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

function overlaps(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

class Occupancy {
  cells = new Map();
  visit(rect, action) {
    for (let x = Math.floor(rect.x / 24); x <= Math.floor((rect.x + rect.w) / 24); x++)
      for (let y = Math.floor(rect.y / 24); y <= Math.floor((rect.y + rect.h) / 24); y++) {
        if (action(x + "," + y)) return true;
      }
    return false;
  }
  add(rect) {
    this.visit(rect, (key) => {
      if (!this.cells.has(key)) this.cells.set(key, []);
      this.cells.get(key).push(rect);
    });
  }
  hits(rect) {
    return this.visit(rect, (key) => this.cells.get(key)?.some((other) => overlaps(rect, other)));
  }
}

function markBox(x, y, r) {
  return { x: x - r, y: y - r, w: 2 * r, h: 2 * r };
}
function inside(b, w, h) {
  return b.x >= gap && b.y >= gap && b.x + b.w <= w - gap && b.y + b.h <= h - gap;
}

function pack(nodes, width, height) {
  const components = new Map();
  for (const n of nodes) {
    if (!components.has(n.component)) components.set(n.component, []);
    components.get(n.component).push(n);
  }
  const boxes = [...components.values()]
    .map((group) => {
      // Align each cloud's principal axis with the long side of the viewport.
      const cx = group.reduce((sum, n) => sum + n.x, 0) / group.length;
      const cy = group.reduce((sum, n) => sum + n.y, 0) / group.length;
      let xx = 0,
        xy = 0;
      for (const n of group) {
        const x = n.x - cx,
          y = n.y - cy;
        xx += x * x - y * y;
        xy += 2 * x * y;
      }
      const angle = Math.atan2(xy, xx) / 2 - (height > width ? Math.PI / 2 : 0);
      const c = Math.cos(angle),
        s = Math.sin(angle);
      for (const n of group) {
        const x = n.x - cx,
          y = n.y - cy;
        n.x = c * x + s * y;
        n.y = c * y - s * x;
      }
      const left = Math.min(...group.map((n) => n.x)),
        right = Math.max(...group.map((n) => n.x));
      const top = Math.min(...group.map((n) => n.y)),
        bottom = Math.max(...group.map((n) => n.y));
      return { group, left, top, w: right - left + 28, h: bottom - top + 28 };
    })
    .sort((a, b) => b.h - a.h);

  const target = Math.sqrt((boxes.reduce((sum, b) => sum + b.w * b.h, 0) * width) / height);
  let best;
  for (const factor of [0.7, 0.9, 1.1, 1.35, 1.7, 2.2]) {
    const rows = [];
    for (const b of boxes) {
      let row = rows.at(-1);
      if (!row || row.w + b.w > target * factor) {
        row = { boxes: [], w: 0, h: b.h };
        rows.push(row);
      }
      row.boxes.push(b);
      row.w += b.w;
    }
    const w = Math.max(...rows.map((r) => r.w)),
      h = rows.reduce((sum, r) => sum + r.h, 0);
    const scale = Math.min((width - 30) / w, (height - 30) / h);
    if (!best || scale > best.scale) best = { rows, w, h, scale };
  }
  if (!best) return;
  const sx = Math.min((width - 30) / best.w, best.scale * 1.35);
  const sy = Math.min((height - 30) / best.h, best.scale * 1.35);
  let y = (height - best.h * sy) / 2;
  for (const row of best.rows) {
    let x = (width - row.w * sx) / 2;
    for (const b of row.boxes) {
      for (const n of b.group) {
        n.x = x + (n.x - b.left + 14) * sx;
        n.y = y + (n.y - b.top + 14 + (row.h - b.h) / 2) * sy;
      }
      x += b.w * sx;
    }
    y += row.h * sy;
  }
}

// Spread crowded regions continuously. Blending a smoothed cumulative density
// with the original coordinate keeps related nodes together and preserves order.
function distribute(nodes, axis, extent) {
  if (nodes.length < 80) return;
  const bins = 12,
    step = extent / bins;
  const counts = Array(bins).fill(0);
  for (const n of nodes) counts[Math.min(bins - 1, Math.floor(n[axis] / step))]++;
  const weights = counts.map((count, i) => count * 2 + (counts[i - 1] ?? count) + (counts[i + 1] ?? count));
  const total = weights.reduce((sum, w) => sum + w, 0);
  const borders = [0];
  for (const weight of weights) borders.push(borders.at(-1) + weight / total);
  for (const n of nodes) {
    const i = Math.min(bins - 1, Math.floor(n[axis] / step));
    const fraction = n[axis] / step - i;
    const quantile = borders[i] + fraction * (borders[i + 1] - borders[i]);
    n[axis] = 0.36 * n[axis] + 0.64 * (12 + quantile * (extent - 24));
  }
}

function guessWidth(text, tag) {
  return Array.from(text).reduce((s, c) => s + (c.charCodeAt(0) > 255 ? 13 : tag ? 8 : 7), 0);
}

function textMetrics(text, tag, maxWidth, measure) {
  const lines = [];
  let line = "";
  if (measure(text, tag) <= maxWidth) lines.push(text);
  else {
    for (const char of text) {
      if (line && measure(line + char, tag) > maxWidth) {
        lines.push(line);
        line = "";
      }
      line += char;
    }
    if (line) lines.push(line);
  }
  const lineHeight = tag ? 17 : 14;
  return {
    lines,
    w: Math.max(...lines.map((l) => measure(l, tag))) + 4,
    h: lines.length * lineHeight + 2,
    lineHeight,
  };
}

// The four positions touch their own node's hit box. A caption never drifts away
// from its owner. The returned rectangle includes the SVG text halo.
function captions(x, y, r, w, h) {
  const d = r + gap;
  return [
    { x: x - w / 2, y: y - d - h, w, h },
    { x: x - w / 2, y: y + d, w, h },
    { x: x + d, y: y - h / 2, w, h },
    { x: x - d - w, y: y - h / 2, w, h },
  ];
}

function nearby(x, y, step, attempt) {
  const r = step * Math.sqrt(attempt),
    a = attempt * goldenAngle;
  return { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r };
}

function reservePosition(n, ink, width, height, wantText) {
  const step = n.tag ? 2.6 : Math.max(2, n.clearance * 0.8);
  function probe(p, withText) {
    const mark = markBox(p.x, p.y, n.clearance);
    if (!inside(mark, width, height) || ink.hits(mark)) return;
    const options = captions(p.x, p.y, n.clearance, n.text.w, n.text.h);
    const dir = withText ? options.findIndex((b) => inside(b, width, height) && !ink.hits(b)) : -1;
    if (withText && dir < 0) return;
    return { ...p, dir };
  }
  for (const withText of wantText ? [true, false] : [false]) {
    let found;
    for (let i = 0; i < (n.tag ? 650 : 1800) && !found; i++)
      found = probe(nearby(n.x, n.y, step, i), withText);
    // A very crowded hub can exhaust the local spiral. Find the nearest free
    // part of the remaining frame before considering omission of its caption.
    if (!found) {
      let best = Infinity;
      for (let y = gap + n.clearance; y < height; y += step)
        for (let x = gap + n.clearance; x < width; x += step) {
          const distance = (x - n.x) ** 2 + (y - n.y) ** 2;
          if (distance >= best) continue;
          const candidate = probe({ x, y }, withText);
          if (candidate) {
            found = candidate;
            best = distance;
          }
        }
    }
    if (found) {
      ink.add(markBox(found.x, found.y, n.clearance));
      if (found.dir >= 0) ink.add(captions(found.x, found.y, n.clearance, n.text.w, n.text.h)[found.dir]);
      return found;
    }
  }
  return { x: n.x, y: n.y, dir: -1 };
}

export function fitGraph(graph, width, height, measure = guessWidth) {
  const nodes = graph.nodes.map((n) => ({ ...n }));
  if (!nodes.length) return { nodes, width, height };
  pack(nodes, width, height);
  distribute(nodes, "x", width);
  distribute(nodes, "y", height);
  const ink = new Occupancy();
  const unit = Math.min(1, Math.sqrt((width * height) / (nodes.length * 850)));
  const tags = nodes.filter((n) => n.tag).sort((a, b) => b.degree - a.degree || byId(a, b));
  const problems = nodes.filter((n) => !n.tag).sort(byId);
  let labelArea = 0;
  for (const n of [...tags, ...problems]) {
    n.r = n.tag ? (4.2 + Math.min(3, Math.log2(n.degree + 1) * 0.45)) * unit + 1 : 1 + 2.6 * unit;
    n.clearance = n.r + (n.recent ? 2.3 : 0) + 1;
    n.text = textMetrics(n.label, n.tag, Math.min(width * 0.55, 200), measure);
    const textBudget = width * height * (width >= 620 ? 0.42 : 0.12);
    const wantText = n.tag && labelArea + n.text.w * n.text.h <= textBudget;
    // Fix hubs and their text first, then give each problem its closest free spot.
    const position = reservePosition(n, ink, width, height, wantText);
    if (position.dir >= 0) labelArea += n.text.w * n.text.h;
    Object.assign(n, position);
  }
  // Center the ink, including protruding captions, after collision resolution.
  const bounds = nodes.flatMap((n) => {
    const mark = markBox(n.x, n.y, n.clearance);
    return n.dir >= 0 ? [mark, captions(n.x, n.y, n.clearance, n.text.w, n.text.h)[n.dir]] : [mark];
  });
  const dx = (width - Math.max(...bounds.map((b) => b.x + b.w)) - Math.min(...bounds.map((b) => b.x))) / 2;
  const dy = (height - Math.max(...bounds.map((b) => b.y + b.h)) - Math.min(...bounds.map((b) => b.y))) / 2;
  for (const n of nodes) {
    n.x += dx;
    n.y += dy;
  }
  return { nodes, width, height };
}

export function labelsAtScale(scene, scale, selected, neighbors) {
  const ink = new Occupancy(),
    labels = [];
  const priority = (n) =>
    n.id === selected ? 0 : n.tag && n.dir >= 0 ? 1 : neighbors.has(n.id) ? 2 : n.tag ? 3 : 4;
  const candidates = scene.nodes.filter((n) => (scale > 1 ? n.tag || scale >= 1.5 : n.tag && n.dir >= 0));
  candidates.sort((a, b) => priority(a) - priority(b) || b.degree - a.degree || byId(a, b));
  for (const n of scene.nodes) ink.add(markBox(n.x * scale, n.y * scale, n.clearance * Math.sqrt(scale)));
  for (const n of candidates) {
    const x = n.x * scale,
      y = n.y * scale;
    const { w, h, lines, lineHeight } = n.text;
    const options = captions(x, y, n.clearance * Math.sqrt(scale), w, h);
    const order = n.dir >= 0 ? [n.dir, ...[0, 1, 2, 3].filter((i) => i !== n.dir)] : [0, 1, 2, 3];
    const rect = order
      .map((i) => options[i])
      .find((b) => !ink.hits(b) && (scale > 1 || inside(b, scene.width, scene.height)));
    if (!rect && n.id !== selected) continue;
    const b = rect ?? options[0];
    ink.add(b);
    labels.push({
      id: n.id,
      tag: n.tag,
      lines,
      lineHeight,
      x: (b.x + b.w / 2) / scale,
      y: (b.y + 1 + lineHeight / 2) / scale,
    });
  }
  return labels;
}

export function buildLinkPaths(graph, nodes) {
  const segments = new Map();
  for (const { source, target } of graph.edges) {
    const a = nodes.get(source),
      b = nodes.get(target);
    if (!segments.has(target)) segments.set(target, []);
    segments
      .get(target)
      .push("M" + a.x.toFixed(2) + " " + a.y.toFixed(2) + "L" + b.x.toFixed(2) + " " + b.y.toFixed(2));
  }
  return Array.from(segments, ([id, parts]) => ({ id, d: parts.join(" ") }));
}
