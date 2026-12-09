import type { ReactNode } from "react";
import { ChunkingDemo } from "@/components/notes/chunking-demo";
import { DataPipeline } from "@/components/notes/data-pipeline";
import { RrfDemo } from "@/components/notes/rrf-demo";
import { SamplingDemo } from "@/components/notes/sampling-demo";
import { SpeculativeDemo } from "@/components/notes/speculative-demo";

/** Interactive pieces a note can drop in with a line like [[sampling-demo]]. */
const WIDGETS: Record<string, () => ReactNode> = {
  "sampling-demo": () => <SamplingDemo />,
  "speculative-demo": () => <SpeculativeDemo />,
  "data-pipeline": () => <DataPipeline />,
  "chunking-demo": () => <ChunkingDemo />,
  "rrf-demo": () => <RrfDemo />,
};

/*
 * Small Markdown renderer for lecture notes. No dependencies, no raw HTML.
 * Note extras: [[widget-name]] on its own line; ":::cards" blocks with "- Title | text" items;
 * ":::tip Title" / ":::note Title" callout blocks. All blocks close with ":::".
 * Supports: headings, paragraphs, bullet/numbered lists, blockquotes, fenced code,
 * tables, horizontal rules, images (a paragraph holding only an image becomes a captioned
 * figure), and inline code / bold / italic / links.
 */

const INLINE =
  /(`[^`]+`)|(!\[([^\]]*)\]\(([^)\s]+)\))|(\[([^\]]+)\]\(([^)\s]+)\))|(\*\*([^*]+)\*\*)|(\*([^*\s][^*]*)\*)|(_([^_\s][^_]*)_)/;

function renderInline(text: string, key = "i"): ReactNode[] {
  const nodes: ReactNode[] = [];
  let rest = text;
  let index = 0;
  while (rest.length) {
    const match = INLINE.exec(rest);
    if (!match) {
      nodes.push(rest);
      break;
    }
    if (match.index > 0) nodes.push(rest.slice(0, match.index));
    const k = `${key}-${index++}`;
    if (match[1]) {
      nodes.push(<code key={k}>{match[1].slice(1, -1)}</code>);
    } else if (match[2]) {
      // eslint-disable-next-line @next/next/no-img-element
      nodes.push(<img key={k} src={match[4]} alt={match[3]} loading="lazy" />);
    } else if (match[5]) {
      const href = match[7];
      const external = /^https?:\/\//.test(href);
      nodes.push(
        <a key={k} href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
          {renderInline(match[6], k)}
        </a>,
      );
    } else if (match[8]) {
      nodes.push(<strong key={k}>{renderInline(match[9], k)}</strong>);
    } else if (match[10]) {
      nodes.push(<em key={k}>{renderInline(match[11], k)}</em>);
    } else if (match[12]) {
      nodes.push(<em key={k}>{renderInline(match[13], k)}</em>);
    }
    rest = rest.slice(match.index + match[0].length);
  }
  return nodes;
}

const isFence = (line: string) => /^\s*```/.test(line);
const isWidget = (line: string) => /^\s*\[\[[a-z-]+\]\]\s*$/.test(line);
const isDirective = (line: string) => /^\s*:::[a-z]/.test(line);
const isHeading = (line: string) => /^#{1,4}\s+/.test(line);
const isRule = (line: string) => /^\s*([-*_])(\s*\1){2,}\s*$/.test(line);
const isQuote = (line: string) => /^\s*>/.test(line);
const isBullet = (line: string) => /^\s*[-*+]\s+/.test(line);
const isNumbered = (line: string) => /^\s*\d+[.)]\s+/.test(line);
const isTableRow = (line: string) => /^\s*\|.*\|\s*$/.test(line);
const isTableDivider = (line: string) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line);

function splitRow(line: string) {
  return line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
}

function startsBlock(lines: string[], i: number) {
  const line = lines[i];
  return (
    isFence(line) ||
    isWidget(line) ||
    isDirective(line) ||
    isHeading(line) ||
    isRule(line) ||
    isQuote(line) ||
    isBullet(line) ||
    isNumbered(line) ||
    (isTableRow(line) && i + 1 < lines.length && isTableDivider(lines[i + 1]))
  );
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/[`*_[\]()]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

type OutlineNode = { ordered: boolean; text: string; children: OutlineNode[] };

function parseOutline(rows: string[]): OutlineNode[] {
  const root: OutlineNode[] = [];
  const stack: { indent: number; list: OutlineNode[] }[] = [{ indent: -1, list: root }];
  for (const row of rows) {
    const m = /^(\s*)(\d+[.)]|[-*+])\s+(.*)$/.exec(row);
    if (!m) {
      const top = stack[stack.length - 1].list;
      if (row.trim() && top.length) top[top.length - 1].text += " " + row.trim();
      continue;
    }
    const indent = m[1].length;
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
    const node: OutlineNode = { ordered: /\d/.test(m[2]), text: m[3], children: [] };
    stack[stack.length - 1].list.push(node);
    stack.push({ indent, list: node.children });
  }
  return root;
}

function renderOutline(nodes: OutlineNode[], key: string, depth: number): ReactNode[] {
  const groups: OutlineNode[][] = [];
  for (const node of nodes) {
    const last = groups[groups.length - 1];
    if (last && last[0].ordered === node.ordered) last.push(node);
    else groups.push([node]);
  }
  return groups.map((group, g) => {
    const items = group.map((node, n) => (
      <li key={n}>
        {renderInline(node.text, `${key}-${g}-${n}`)}
        {node.children.length ? renderOutline(node.children, `${key}-${g}-${n}`, depth + 1) : null}
      </li>
    ));
    return group[0].ordered ? (
      <ol key={g} data-depth={depth}>{items}</ol>
    ) : (
      <ul key={g}>{items}</ul>
    );
  });
}

export function renderMarkdown(source: string): ReactNode[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const key = `b${blocks.length}`;

    if (!line.trim()) {
      i++;
      continue;
    }

    if (isWidget(line)) {
      const name = line.trim().slice(2, -2);
      const widget = WIDGETS[name];
      if (widget) blocks.push(<div key={key}>{widget()}</div>);
      i++;
      continue;
    }

    const directive = /^\s*:::([a-z]+)\s*(.*)$/.exec(line);
    if (directive) {
      const [, kind, title] = directive;
      const inner: string[] = [];
      i++;
      while (i < lines.length && !/^\s*:::\s*$/.test(lines[i])) inner.push(lines[i++]);
      i++; // closing :::
      if (kind === "outline") {
        blocks.push(
          <div key={key} className="yc-outline">
            {renderOutline(parseOutline(inner), key, 1)}
          </div>,
        );
      } else if (kind === "cards") {
        const items = inner
          .filter((row) => isBullet(row))
          .map((row) => row.replace(/^\s*[-*+]\s+/, "").split("|").map((part) => part.trim()));
        blocks.push(
          <div key={key} className={`yc-cards ${items.length === 2 || items.length === 4 ? "is-two" : ""}`}>
            {items.map(([cardTitle, ...rest], n) => (
              <div key={n} className="yc-mini-card" data-reveal data-spotlight style={{ transitionDelay: `${n * 70}ms` }}>
                <span className="yc-mini-index">{String(n + 1).padStart(2, "0")}</span>
                <strong>{renderInline(cardTitle, `${key}-t${n}`)}</strong>
                {rest.length ? <span>{renderInline(rest.join(" | "), `${key}-b${n}`)}</span> : null}
              </div>
            ))}
          </div>,
        );
      } else {
        blocks.push(
          <aside key={key} className={`yc-callout is-${kind}`} data-reveal>
            {title ? <p className="yc-callout-title">{renderInline(title, `${key}-ct`)}</p> : null}
            {renderMarkdown(inner.join("\n"))}
          </aside>,
        );
      }
      continue;
    }

    if (isFence(line)) {
      const lang = line.trim().slice(3).trim();
      const code: string[] = [];
      i++;
      while (i < lines.length && !isFence(lines[i])) code.push(lines[i++]);
      i++; // closing fence
      blocks.push(
        <pre key={key} data-lang={lang || undefined} data-reveal>
          <code>{code.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].trim();
      const id = slugify(text);
      const content = renderInline(text, key);
      blocks.push(
        level <= 2 ? (
          <h2 key={key} id={id} data-reveal>
            {content}
          </h2>
        ) : level === 3 ? (
          <h3 key={key} id={id} data-reveal>
            {content}
          </h3>
        ) : (
          <h4 key={key} id={id}>{content}</h4>
        ),
      );
      i++;
      continue;
    }

    if (isRule(line)) {
      blocks.push(<hr key={key} />);
      i++;
      continue;
    }

    if (isQuote(line)) {
      const quote: string[] = [];
      while (i < lines.length && isQuote(lines[i])) quote.push(lines[i++].replace(/^\s*>\s?/, ""));
      blocks.push(<blockquote key={key} data-reveal>{renderMarkdown(quote.join("\n"))}</blockquote>);
      continue;
    }

    if (isBullet(line) || isNumbered(line)) {
      const ordered = isNumbered(line);
      const matches = ordered ? isNumbered : isBullet;
      const items: string[] = [];
      while (i < lines.length) {
        const current = lines[i];
        if (matches(current)) {
          items.push(current.replace(ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*+]\s+/, ""));
          i++;
        } else if (current.trim() && /^\s{2,}/.test(current) && items.length) {
          items[items.length - 1] += " " + current.trim(); // continuation line
          i++;
        } else {
          break;
        }
      }
      const children = items.map((item, n) => <li key={n}>{renderInline(item, `${key}-${n}`)}</li>);
      blocks.push(ordered ? <ol key={key}>{children}</ol> : <ul key={key}>{children}</ul>);
      continue;
    }

    if (isTableRow(line) && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const header = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && isTableRow(lines[i])) rows.push(splitRow(lines[i++]));
      blocks.push(
        <div key={key} className="yc-table-wrap" data-reveal>
          <table>
            <thead>
              <tr>{header.map((cell, n) => <th key={n}>{renderInline(cell, `${key}-h${n}`)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>{row.map((cell, n) => <td key={n}>{renderInline(cell, `${key}-${r}-${n}`)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    const paragraph: string[] = [];
    while (i < lines.length && lines[i].trim() && !(paragraph.length && startsBlock(lines, i))) {
      paragraph.push(lines[i++].trim());
    }
    const text = paragraph.join(" ");
    const figure = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(text);
    if (figure) {
      // A paragraph that is only an image becomes a figure; the alt text doubles as the caption.
      blocks.push(
        <figure key={key} data-reveal>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={figure[2]} alt={figure[1]} loading="lazy" />
          {figure[1] ? <figcaption>{figure[1]}</figcaption> : null}
        </figure>,
      );
      continue;
    }
    blocks.push(<p key={key}>{renderInline(text, key)}</p>);
  }

  return blocks;
}
