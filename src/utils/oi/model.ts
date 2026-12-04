export type Kind = "solutions" | "templates";

export interface Item {
  path: string;
  title: string;
  problemId?: string;
  tags: string[];
  date: string | null;
}

export interface Entry extends Item {
  kind: Kind;
  category: string;
  filename: string;
  source: string;
  file: string;
}

// Match judge-style identifiers as tokens, so an algorithm name like "log2" stays a title.
function problemIdInName(name: string): string | undefined {
  const match = name.match(/(?:^|[^a-z0-9])((?:CF[ _-]*)?\d{1,5}[a-z]\d?|(?:P|B|U|T|SP)\d+|(?:ABC|ARC|AGC)\d{3}[ _-]?[a-z]|(?:CCC|CCO)\d{2}[jsp]\d+|(?:LC|LeetCode|BOJ|UVA)[ _-]*\d+)(?=$|[^a-z0-9])/i);
  if (match) {
    const id = match[1].toUpperCase();
    if (/^(ABC|ARC|AGC)/.test(id)) return id.replace(/[ _-]?([A-Z])$/, "_$1");
    return id.replace(/^LEETCODE/, "LC").replace(/[ _-]/g, "");
  }
  // Common numeric archive names include "743.cpp" and "743. Network Delay.cpp".
  return name.trim().match(/^(\d+)(?:$|[. _-]+(?=[^\d. _-]))/)?.[1];
}

function problemIdInLink(comment: string): string | undefined {
  const cf = comment.match(/codeforces\.com\/(?:problemset\/problem\/(\d+)\/|(?:contest|gym)\/(\d+)\/problem\/)([a-z]\d?)\b/i);
  if (cf) return "CF" + (cf[1] ?? cf[2]) + cf[3].toUpperCase();
  const task = comment.match(/(?:luogu\.com\.cn\/problem|atcoder\.jp\/contests\/[\w-]+\/tasks)\/([\w-]+)/i);
  return task ? problemIdInName(task[1]) : undefined;
}

// Directives are valid only in the opening run of blank lines and // comments.
export function parseSource(file: string, raw: string) {
  const filename = file.split("/").at(-1)!;
  let title = filename.slice(0, -4);
  let date: string | null = null;
  const tags = new Set<string>();
  let explicitId: string | undefined;
  let linkedId: string | undefined;
  const retained: string[] = [];
  let header = true;
  for (const line of raw.replace(/^\uFEFF/, "").split(/(?<=\n)/)) {
    if (line.trim() && !line.trimStart().startsWith("//")) header = false;
    if (header && !linkedId) linkedId = problemIdInLink(line);
    const match = header && line.trim().match(/^\/\/\s*@(title|tags|date|id)\s+(.+)$/);
    if (!match) {
      retained.push(line);
      continue;
    }
    const [, key, value] = match;
    if (key === "id") explicitId = value.trim();
    if (key === "title") title = value.trim();
    if (key === "tags") {
      for (const tag of value.split(/[,，]/).map(tag => tag.trim()).filter(Boolean)) tags.add(tag);
    }
    if (key === "date") {
      const parsed = new Date(value);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(+parsed) || !parsed.toISOString().startsWith(value)) {
        throw new Error(file + " — invalid @date " + value + " (use YYYY-MM-DD)");
      }
      date = parsed.toISOString();
    }
  }
  const problemId = explicitId ?? problemIdInName(filename.slice(0, -4)) ?? problemIdInName(title) ?? linkedId;
  return { filename, title, problemId, date, tags: [...tags], source: retained.join("") };
}

export function newestFirst(a: Item, b: Item) {
  if (a.date === null && b.date !== null) return -1;
  if (b.date === null && a.date !== null) return 1;
  return (b.date ?? "").localeCompare(a.date ?? "") || a.path.localeCompare(b.path, "en");
}

export function related(item: Item, candidates: Item[]) {
  const tags = new Set(item.tags);
  return candidates.filter(candidate => candidate.path !== item.path)
    .map(candidate => ({ item: candidate, shared: candidate.tags.filter(tag => tags.has(tag)) }))
    .filter(match => match.shared.length)
    .sort((a, b) => b.shared.length - a.shared.length || newestFirst(a.item, b.item));
}

export function itemURL(base: string, path: string) {
  return base + path.split("/").map(encodeURIComponent).join("/") + "/";
}
