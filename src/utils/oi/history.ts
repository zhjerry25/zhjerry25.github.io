import { execFileSync } from "node:child_process";

export function firstCommit(file: string, cwd = process.cwd()): string | null {
  const history = execFileSync("git", [
    "--literal-pathspecs", "log", "--follow", "--diff-filter=A", "--format=%cI", "--", file,
  ], { cwd, encoding: "utf8" }).trim();
  const first = history.split("\n").at(-1);
  return first ? new Date(first).toISOString() : null;
}
