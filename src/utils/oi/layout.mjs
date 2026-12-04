import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from "d3-force";

const goldenAngle = Math.PI * (3 - Math.sqrt(5));
const byId = (a, b) => a.id.localeCompare(b.id, "en");
const topicColors = ["#488f89", "#bb806b", "#638eaf", "#9a84b5", "#b87994", "#aa8a53", "#77976b", "#7e89b4"];

function topicColor(label) {
  let hash = 0;
  for (const char of label) hash = (Math.imul(hash, 31) + char.codePointAt(0)) >>> 0;
  return topicColors[hash % topicColors.length];
}

// This module runs at build time. Each component keeps its own coordinates so
// the browser can pack the same drawing into either a portrait or landscape frame.
export function layoutGraph(items) {
  const tags = new Map(
    [...new Set(items.flatMap((item) => item.tags))]
      .sort()
      .map((label) => [label, { id: "tag:" + label, label, color: topicColor(label), tag: true, degree: 0, links: new Map() }]),
  );
  const recent = new Set(items.slice(0, 5).map((item) => item.path));
  const problems = items.map((item) => ({
    id: item.path,
    label: item.problemId || item.title,
    tag: false,
    recent: recent.has(item.path),
    tags: [...new Set(item.tags)].sort().map((name) => tags.get(name)),
  }));
  const edges = [];
  for (const problem of [...problems].sort(byId)) {
    for (const tag of problem.tags) {
      tag.degree++;
      edges.push({ source: problem.id, target: tag.id });
      for (const other of problem.tags)
        if (tag !== other) {
          tag.links.set(other, (tag.links.get(other) ?? 0) + 1 / (problem.tags.length - 1));
        }
    }
  }

  const components = [];
  for (const tag of tags.values()) {
    if (tag.component !== undefined) continue;
    const component = components.length;
    const group = { tags: [tag], problems: [] };
    components.push(group);
    tag.component = component;
    for (const hub of group.tags)
      for (const neighbor of hub.links.keys()) {
        if (neighbor.component !== undefined) continue;
        neighbor.component = component;
        group.tags.push(neighbor);
      }
  }
  const orphans = [];
  for (const problem of [...problems].sort(byId)) {
    problem.component = problem.tags[0]?.component ?? components.length;
    if (problem.tags.length) components[problem.component].problems.push(problem);
    else orphans.push(problem);
  }
  if (orphans.length) components.push({ tags: [], problems: orphans });
  for (const group of components) placeComponent(group);
  const nodes = [...tags.values(), ...problems].map((n) => ({
    id: n.id,
    label: n.label,
    tag: n.tag,
    color: n.tag ? n.color : n.tags.length === 1 ? n.tags[0].color : "#9394a5",
    recent: n.recent ?? false,
    degree: n.degree ?? n.tags.length,
    component: n.component,
    x: +n.x.toFixed(3),
    y: +n.y.toFixed(3),
  }));
  return { nodes, edges };
}

function placeComponent({ tags, problems }) {
  const links = [];
  for (const t of tags) {
    t.space = 20 + 7 * Math.sqrt(t.degree);
    for (const [other, weight] of t.links)
      if (t.id < other.id) {
        links.push({ source: t, target: other, affinity: weight / Math.sqrt(t.degree * other.degree) });
      }
  }
  arrangeHubs(tags, links);

  const counts = new Map();
  for (const p of problems) {
    // A single-topic cloud surrounds its hub. Shared problems start between
    // their own tags, even if the most popular topic is elsewhere.
    const count = p.tags.length || 1;
    p.ax = p.tags.reduce((s, t) => s + t.x, 0) / count;
    p.ay = p.tags.reduce((s, t) => s + t.y, 0) / count;
    const key = JSON.stringify(p.tags.map((t) => t.id));
    const i = counts.get(key) ?? 0;
    counts.set(key, i + 1);
    const angle = (i + 1) * goldenAngle;
    const radius = (p.tags.length === 1 ? 22 : 0) + 9 * Math.sqrt(i + 0.25);
    p.x = p.ax + radius * Math.cos(angle);
    p.y = p.ay + radius * Math.sin(angle);
  }
  for (const t of tags) {
    t.fx = t.x;
    t.fy = t.y;
  }
  forceSimulation([...tags, ...problems])
    .force("x", forceX((n) => (n.tag ? n.x : n.ax)).strength(0.11))
    .force("y", forceY((n) => (n.tag ? n.y : n.ay)).strength(0.11))
    .force("clearance", forceCollide((n) => (n.tag ? 16 : 7)).iterations(3))
    .stop()
    .tick(100);
}

function side(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function arrangeHubs(tags, links) {
  const strongest = links.reduce((max, link) => Math.max(max, link.affinity), 0.01);
  for (const link of links) {
    link.length =
      (link.source.space + link.target.space + 22) * (1 + 0.55 * Math.log(strongest / link.affinity));
  }
  // A spring drawing can settle with two topic branches folded over each
  // other. Compare a few deterministic starts before fixing the topic anchors.
  const starts = tags.length > 2 && links.length <= 140 ? 6 : 1;
  let bestScore = Infinity,
    best = [];
  for (let seed = 0; seed < starts; seed++) {
    for (const [i, tag] of tags.entries()) {
      const a = i * goldenAngle * (1 + seed * 0.19);
      tag.x = 18 * Math.sqrt(i + 1) * Math.cos(a);
      tag.y = 18 * Math.sqrt(i + 1) * Math.sin(a);
      tag.vx = tag.vy = 0;
    }
    forceSimulation(tags)
      .force(
        "membership",
        forceLink(links)
          .distance((l) => l.length)
          .strength((l) => 0.2 + (0.65 * l.affinity) / strongest),
      )
      .force(
        "separation",
        forceManyBody().strength((n) => -9 * n.space),
      )
      .force("room", forceCollide((n) => n.space).iterations(2))
      .stop()
      .tick(200);
    if (starts === 1) return;
    let score = 0;
    for (const [i, { source: a, target: b, length }] of links.entries()) {
      score += Math.abs(Math.log(Math.hypot(a.x - b.x, a.y - b.y) / length));
      for (let j = 0; j < i; j++) {
        const { source: c, target: d } = links[j];
        if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) score += 3;
      }
    }
    if (score < bestScore) {
      bestScore = score;
      best = tags.map((t) => [t.x, t.y]);
    }
  }
  tags.forEach((tag, i) => {
    [tag.x, tag.y] = best[i];
  });
}
