import { useCallback, useMemo, useRef, useState } from "preact/hooks";
import { GraphScene, type GraphProps } from "./GraphScene";
import { itemURL, related } from "../../utils/oi/model";
import { copy } from "./copy";

export default function SolutionGraph({ graph, items, lang, base }: GraphProps) {
  const t = copy[lang];
  const root = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState({ id: "", revision: 0 });
  const [search, setSearch] = useState("");
  const onFocus = useCallback(
    (id: string) => setFocus((previous) => ({ id, revision: previous.revision + 1 })),
    [],
  );
  const indexed = useMemo(
    () =>
      new Map(
        items.map((item) => [
          item.path,
          [item.title, item.problemId, item.filename, ...item.tags].join(" ").toLowerCase(),
        ]),
      ),
    [items],
  );
  const node = useMemo(() => graph.nodes.find((n) => n.id === focus.id), [graph, focus.id]);
  const scope = useMemo(() => {
    if (!node) return items;
    if (node.tag) return items.filter((item) => item.tags.includes(node.label));
    const selected = items.find((item) => item.path === node.id)!;
    return [selected, ...related(selected, items).map((match) => match.item)];
  }, [node, items]);
  const query = search.trim().toLowerCase();
  const rows = useMemo(
    () => (query ? scope.filter((item) => indexed.get(item.path)!.includes(query)) : scope),
    [scope, query, indexed],
  );
  const matches = useMemo(() => (query ? new Set(rows.map((item) => item.path)) : null), [rows, query]);
  function locate(id: string) {
    onFocus(id);
    const graph = root.current!.querySelector<SVGSVGElement>(".oi-graph")!;
    graph.focus({ preventScroll: true });
    graph.scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
  return (
    <div ref={root} class="oi-solutions">
      <GraphScene graph={graph} lang={lang} focus={focus} onFocus={onFocus} matches={matches} />
      <section class="oi-section" data-oi-search>
        <div class="oi-section-head">
          <h2 aria-live="polite">
            {node?.tag ? node.label : node ? t.related : t.list} <small>{rows.length}</small>
          </h2>
          <input
            type="search"
            value={search}
            placeholder={t.search}
            aria-label={t.search}
            onInput={(e) => setSearch(e.currentTarget.value)}
          />
        </div>
        {rows.length ? (
          <ul class="oi-list">
            {rows.map((item) => (
              <li key={item.path} data-oi-row={item.path} data-selected={item.path === focus.id}>
                <div class="oi-row-title">
                  <a class="oi-entry" href={itemURL(base, item.path)}>
                    {item.problemId && item.problemId !== item.title && (
                      <span class="oi-id">{item.problemId}</span>
                    )}
                    {item.title}
                  </a>
                  {item.tags.length > 0 && (
                    <div class="oi-row-tags">
                      {item.tags.map((tag) => (
                        <span key={tag} class="oi-tag">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <small>{item.date?.slice(0, 10) ?? t.pending}</small>
                <button
                  class="oi-locate"
                  type="button"
                  aria-label={t.locateProblem + " · " + item.title}
                  title={t.locateProblem}
                  onClick={() => locate(item.path)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="12" r="6.5" />
                    <circle cx="12" cy="12" r="2" />
                    <path d="M12 2v3.5M22 12h-3.5M12 22v-3.5M2 12h3.5" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p class="oi-no-matches">{t.noMatches}</p>
        )}
      </section>
    </div>
  );
}
