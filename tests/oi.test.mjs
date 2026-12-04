import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { firstCommit } from "../src/utils/oi/history.ts";
import { newestFirst, parseSource, related, itemURL } from "../src/utils/oi/model.ts";
import { buildLinkPaths, fitGraph, labelsAtScale } from "../src/utils/oi/graphGeometry.mjs";
import { layoutGraph } from "../src/utils/oi/layout.mjs";

test("collection dates survive edits and renames, including brackets in filenames", t => {
  const cwd = mkdtempSync(join(tmpdir(), "oi-history-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (args, date) => execFileSync("git", [
    "-c", "user.name=OI Test", "-c", "user.email=test@example.invalid",
    "-c", "commit.gpgsign=false", ...args,
  ], { cwd, env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } });
  git(["init", "-q"]);
  const file = "[ABC] A.cpp", renamed = "[ABC] B.cpp";
  writeFileSync(join(cwd, file), "int a;\nint b;\n");
  git(["commit", "-q", "--allow-empty", "-m", "Initialize"], "2024-01-01T00:00:00Z");
  assert.equal(firstCommit(file, cwd), null);
  git(["--literal-pathspecs", "add", "--", file]);
  git(["commit", "-qm", "Collect"], "2024-02-01T00:00:00Z");
  git(["mv", file, renamed]);
  git(["commit", "-qm", "Rename"], "2025-02-01T00:00:00Z");
  writeFileSync(join(cwd, renamed), "int a;\nint b;\nint c;\n");
  git(["commit", "-qam", "Edit"], "2026-02-01T00:00:00Z");
  assert.equal(firstCommit(renamed, cwd), "2024-02-01T00:00:00.000Z");
});

test("a plain CPP needs no metadata; ordinary comments, tabs and line endings survive", () => {
  const original = "// intro\r\n\tint main() {}\r\n// @tags in the program\r\n";
  assert.deepEqual(parseSource("P4779.cpp", original), {
    title: "P4779", problemId: "P4779", filename: "P4779.cpp", date: null, tags: [], source: original,
  });
  const header = "// @tags 堆，最短路, 堆\r\n// @date 2024-02-29\r\n// @title 最短路\r\n";
  const entry = parseSource("P4779.cpp", header + original);
  assert.deepEqual(entry.tags, ["堆", "最短路"]);
  assert.equal(entry.date, "2024-02-29T00:00:00.000Z");
  assert.equal(entry.title, "最短路");
  assert.equal(entry.source, original);
  assert.throws(() => parseSource("invalid.cpp", "// @date 2025-02-29"), /invalid.cpp/);
});

const item = (path, tags, date = null) => ({ path, title: path, tags, date });

// Generate memberships in memory so the layout can be tested at archive scale.
function denseItems(size) {
  return Array.from({ length: size }, (_, i) => {
    const primary = i % 5 === 0 ? 0 : 1 + i % 31;
    const tags = new Set([primary]);
    if (i % 3 === 0) tags.add((primary + 1) % 32);
    if (i % 43 === 0) tags.add((primary + 7) % 32);
    if (i % 37 === 0) tags.clear();
    return item("p" + i, Array.from(tags, n => "专题" + n));
  });
}

test("related items retain shared labels and prioritize the strongest overlap", () => {
  const a = item("a", ["堆", "最短路"]);
  const b = item("b", ["堆"]), c = item("c", ["最短路", "堆"]), d = item("d", []);
  assert.deepEqual(related(a, [a, b, d, c]), [
    { item: c, shared: ["最短路", "堆"] }, { item: b, shared: ["堆"] },
  ]);
});

test("graph covers untagged items and marks just the newest five in stable order", () => {
  const items = Array.from({ length: 7 }, (_, i) => item("p" + i, i ? ["图"] : [], i ? "2025-01-0" + i : null)).sort(newestFirst);
  assert.equal(items[0].path, "p0");
  const { nodes, edges } = layoutGraph(items);
  assert.equal(nodes.length, 8);
  assert.equal(edges.length, 6);
  assert.deepEqual(nodes.filter(n => n.recent).map(n => n.id), ["p0", "p6", "p5", "p4", "p3"]);
  assert.ok(nodes.every(n => Number.isFinite(n.x) && Number.isFinite(n.y)));
  assert.deepEqual(layoutGraph(items), { nodes, edges });
});

test("entry URLs encode Unicode folders and punctuation", () => {
  assert.equal(itemURL("/en/oi/", "templates/数据结构/C++"), "/en/oi/templates/%E6%95%B0%E6%8D%AE%E7%BB%93%E6%9E%84/C%2B%2B/");
});

test("dense graph retains every membership and stable in-bounds coordinates", () => {
  const items = denseItems(1000);
  const tags = [...new Set(items.flatMap(i => i.tags))];
  assert.equal(tags.length, 32);
  assert.ok(items.filter(i => i.tags.length === 1 || i.tags.length === 2).length > 900);
  assert.ok(items.filter(i => i.tags.includes("专题0")).length > 150);
  const { nodes, edges } = layoutGraph(items);
  assert.equal(nodes.length, items.length + tags.length);
  assert.equal(edges.length, items.reduce((n, item) => n + item.tags.length, 0));
  const width = 766, height = 515;
  const scene = fitGraph({nodes,edges},width,height);
  for (const [axis, extent] of [["x", width], ["y", height]]) {
    const coordinates = scene.nodes.map(n => n[axis]);
    const center = coordinates.reduce((sum, v) => sum + v, 0) / nodes.length;
    assert.ok(Math.abs(center / extent - 0.5) < 0.07);
    assert.ok((Math.max(...coordinates) - Math.min(...coordinates)) / extent > 0.85);
  }
  const expected = new Set(items.flatMap(i => i.tags.map(tag => i.path + "/tag:" + tag)));
  for (const edge of edges) {
    assert.ok(expected.delete(edge.source + "/" + edge.target));
  }
  assert.equal(expected.size, 0);
  const byId = new Map(scene.nodes.map(n => [n.id,n]));
  const paths = buildLinkPaths({edges},byId);
  assert.equal(paths.length, tags.length);
  for (const {id,d} of paths) {
    const tag = byId.get(id);
    const segments = edges.filter(edge=>edge.target===id).map(({source}) => {
      const n = byId.get(source);
      return 'M'+n.x.toFixed(2)+' '+n.y.toFixed(2)+'L'+tag.x.toFixed(2)+' '+tag.y.toFixed(2);
    });
    assert.equal(d,segments.join(' '));
  }
  for (const n of scene.nodes) {
    assert.ok(Number.isFinite(n.x) && n.x >= 0 && n.x <= width);
    assert.ok(Number.isFinite(n.y) && n.y >= 0 && n.y <= height);
  }
});

test("changing recent order preserves the positions of the same topic graph", () => {
  const items = [item("x", ["b", "a"]), item("y", ["a"]), item("z", []), item("w", ["b"])];
  const positions = rows => new Map(layoutGraph(rows).nodes.map(n => [n.id, [n.x, n.y]]));
  assert.deepEqual(positions(items), positions(items.toReversed()));
});

test("problem IDs use the file, title or a judge link, with an optional explicit override", () => {
  const read = (file, header = "") => parseSource(file, header + "\nint main() {}\n");
  assert.equal(read("P4779-最短路.cpp").problemId, "P4779");
  assert.equal(read("CF1705C.cpp").problemId, "CF1705C");
  assert.equal(read("abc380_d.cpp").problemId, "ABC380_D");
  assert.equal(read("743.cpp").problemId, "743");
  assert.equal(read("743. Network Delay.cpp").problemId, "743");
  assert.equal(read("ccc24s1.cpp").problemId, "CCC24S1");
  assert.equal(read("2025-01-02.cpp").problemId, undefined);
  assert.equal(read("network-delay.cpp", "// @title LC 743 · Network Delay").problemId, "LC743");
  assert.equal(read("solution.cpp", "// https://codeforces.com/problemset/problem/1705/C").problemId, "CF1705C");
  assert.equal(read("solution.cpp", "// https://www.luogu.com.cn/problem/P4779").problemId, "P4779");
  assert.equal(read("solution.cpp", "// https://atcoder.jp/contests/abc380/tasks/abc380_d").problemId, "ABC380_D");
  assert.equal(read("log2.cpp").problemId, undefined);
  const override = read("P4779.cpp", "// @id Training-04");
  assert.equal(override.problemId, "Training-04");
  assert.ok(!override.source.includes("@id"));
});

test("overview captions reserve ink space before placing problems; zoom reveals IDs in place", () => {
  const items = denseItems(500);
  const graph = layoutGraph(items);
  const measure = (text,tag) => Array.from(text).length*(tag ? 13 : 7);
  const selected = "tag:专题0";
  const neighbors = new Set(graph.edges.filter(e => e.target===selected).map(e => e.source));
  assert.equal(neighbors.size,items.filter(entry => entry.tags.includes("专题0")).length);
  assert.equal(graph.edges.length,items.reduce((count, entry) => count + entry.tags.length, 0));
  for (const width of [766,358]) {
    const scene = fitGraph(graph,width,515,measure);
    const overview = labelsAtScale(scene,1,"",new Set());
    assert.ok(overview.every(n => n.tag));
    if (width === 766) assert.equal(overview.length,32);
    const boxes = [];
    for (const label of overview) {
      const width = Math.max(...label.lines.map(line => measure(line,true)));
      const box = {l:label.x-width/2,r:label.x+width/2,t:label.y-label.lineHeight/2,b:label.y+(label.lines.length-0.5)*label.lineHeight};
      for (const previous of boxes) {
        assert.ok(box.r<=previous.l || box.l>=previous.r || box.b<=previous.t || box.t>=previous.b);
      }
      boxes.push(box);
      for (const n of scene.nodes) {
        const dx=Math.max(box.l-n.x,0,n.x-box.r), dy=Math.max(box.t-n.y,0,n.y-box.b);
        assert.ok(Math.hypot(dx,dy)>=n.r);
      }
    }
    const focus = labelsAtScale(scene,2.5,selected,neighbors);
    assert.ok(focus.some(n => neighbors.has(n.id)));
    assert.ok(focus.some(n => n.id===selected));
    assert.equal(scene.nodes.length,532);
  }
});

test("server and browser locales produce identical SVG label ordering and anchors", () => {
  const graph = layoutGraph([item("first", ["最短路", "堆"]), item("second", ["z", "ä"])]);
  const geometry = new URL("../src/utils/oi/graphGeometry.mjs", import.meta.url);
  const script = `
    import { fitGraph, labelsAtScale } from ${JSON.stringify(geometry.href)};
    const scene = fitGraph(${JSON.stringify(graph)}, 766, 360);
    console.log(JSON.stringify(labelsAtScale(scene, 1, "", new Set())));
  `;
  const render = lang => execFileSync(process.execPath, ["--input-type=module", "-e", script], {
    encoding: "utf8", env: { ...process.env, LANG: lang, LC_ALL: lang },
  });
  assert.equal(render("zh_CN.UTF-8"), render("en_US.UTF-8"));
});

test("wrapped captions, isolates and disconnected groups survive a resize", () => {
  const label = "树上最长路径与动态规划".repeat(3);
  const graph = layoutGraph([item("a",[label]),item("b",["B"]),item("isolated",[])]);
  const scene = fitGraph(graph,358,390);
  assert.equal(new Set(scene.nodes.map(n=>n.component)).size,3);
  assert.ok(scene.nodes.find(n=>n.label===label).text.lines.length>1);
  assert.deepEqual(scene,fitGraph(graph,358,390));
  assert.deepEqual(fitGraph(layoutGraph([]),358,390).nodes,[]);
});

test("co-occurring tags cluster and a bridge problem follows its memberships", () => {
  const rows = [item("bridge", ["B", "C"]), item("probe", ["A"]), item("unconnected", ["E"])];
  for (let i = 0; i < 12; i++) rows.push(item("left-" + i, ["A", "B"]), item("right-" + i, ["C", "D"]));
  const positions = rows => new Map(fitGraph(layoutGraph(rows),766,515).nodes.map(n => [n.id, n]));
  const original = positions(rows);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const a = original.get("tag:A"), b = original.get("tag:B"), c = original.get("tag:C"), d = original.get("tag:D");
  assert.ok(distance(a, b) < distance(b, c) && distance(c, d) < distance(b, c));
  const bridge = original.get("bridge");
  assert.ok(distance(bridge, b) + distance(bridge, c) < 1.15 * distance(b, c));
  assert.ok(Math.max(distance(bridge, b), distance(bridge, c)) < 0.7 * distance(b, c));
  assert.ok(distance(original.get("probe"), a) < distance(original.get("probe"), d));
  const changed = positions(rows.map(p => p.path === "probe" ? item("probe", ["D"]) : p));
  assert.ok(distance(changed.get("probe"), changed.get("tag:D")) < distance(changed.get("probe"), changed.get("tag:A")));
  const left = original.get("tag:E");
  assert.ok(distance(left, original.get("unconnected")) < distance(left, a));
});

test("a hub with many distinct spoke tags yields finite, repeatable coordinates", () => {
  const rows = Array.from({ length: 90 }, (_, i) => item("p" + i, ["hub", "spoke" + i]));
  const graph = layoutGraph(rows);
  assert.ok(graph.nodes.every(n => Number.isFinite(n.x) && Number.isFinite(n.y)));
  assert.deepEqual(graph, layoutGraph(rows));
});
