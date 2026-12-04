import { firstCommit } from "./history";
import type { MarkdownInstance } from "astro";
import { newestFirst, parseSource, type Entry, type Kind } from "./model";

const sources = import.meta.glob<string>("/src/oi/{solutions,templates}/**/*.cpp", {
  eager: true, query: "?raw", import: "default",
});
const markdown = import.meta.glob<MarkdownInstance<Record<string, unknown>>>("/src/oi/{solutions,templates}/**/*.md");

export const entries = Object.entries(sources).map(([file, raw]): Entry => {
  const parts = file.slice("/src/oi/".length).split("/");
  const kind = parts.shift() as Kind;
  const parsed = parseSource(file, raw);
  const path = [kind, ...parts].join("/").slice(0, -4);
  const category = parts.slice(0, -1).join("/");
  return { ...parsed, path, category, kind, file, date: parsed.date ?? firstCommit(file.slice(1)) };
}).sort(newestFirst);

export async function getWriteup(entry: Entry) {
  return (await markdown[entry.file.slice(0, -4) + ".md"]?.())?.Content;
}
