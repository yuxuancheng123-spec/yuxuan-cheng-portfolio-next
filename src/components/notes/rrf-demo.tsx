"use client";

import { useMemo, useState } from "react";

const DOCS = ["A", "B", "C", "D"] as const;
type Doc = (typeof DOCS)[number];
type Ranks = Record<Doc, number | null>;

// Starting ranks: A, B, C follow the worked example in the notes; D is only found by BM25.
const START_BM25: Ranks = { A: 1, B: 3, C: 8, D: 2 };
const START_DENSE: Ranks = { A: 8, B: 2, C: 5, D: null };
const OPTIONS = [null, 1, 2, 3, 4, 5, 6, 8, 10, 20, 50];

function RankSelect({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <select
      className="yc-rank-select"
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
    >
      {OPTIONS.map((o) => (
        <option key={o ?? "none"} value={o ?? ""}>
          {o ?? "未检出"}
        </option>
      ))}
    </select>
  );
}

export function RrfDemo() {
  const [bm25, setBm25] = useState<Ranks>(START_BM25);
  const [dense, setDense] = useState<Ranks>(START_DENSE);
  const [c, setC] = useState(60);

  const rows = useMemo(() => {
    const score = (r: number | null) => (r == null ? 0 : 1 / (c + r));
    const list = DOCS.map((d) => ({ doc: d, value: score(bm25[d]) + score(dense[d]) }));
    const max = Math.max(...list.map((r) => r.value), 1e-9);
    return list.sort((a, b) => b.value - a.value).map((r) => ({ ...r, share: r.value / max }));
  }, [bm25, dense, c]);

  return (
    <div className="yc-widget" data-reveal>
      <div className="yc-widget-head">
        <span className="yc-widget-tag">Try it</span>
        <span>两个检索器的排名 → RRF 融合后的顺序</span>
      </div>

      <div className="yc-rrf">
        <div className="yc-rrf-grid">
          <span />
          <span className="yc-rrf-col">BM25 排名</span>
          <span className="yc-rrf-col">Dense 排名</span>
          {DOCS.map((d) => (
            <div key={d} className="yc-rrf-row">
              <span className="yc-rrf-doc">文档 {d}</span>
              <RankSelect value={bm25[d]} onChange={(v) => setBm25({ ...bm25, [d]: v })} />
              <RankSelect value={dense[d]} onChange={(v) => setDense({ ...dense, [d]: v })} />
            </div>
          ))}
        </div>

        <div className="yc-bars">
          {rows.map((row, i) => (
            <div key={row.doc} className={`yc-bar-row ${i === 0 ? "is-picked" : ""}`}>
              <span className="yc-bar-label">
                #{i + 1} {row.doc}
              </span>
              <span className="yc-bar-track">
                <span className="yc-bar-fill" style={{ width: `${Math.max(row.share * 100, row.value ? 2 : 0)}%` }} />
              </span>
              <span className="yc-bar-value">{row.value.toFixed(4)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="yc-controls">
        <label>
          <span>
            平滑常数 c <b>{c}</b>
          </span>
          <input type="range" min={1} max={100} step={1} value={c} onChange={(e) => setC(Number(e.target.value))} />
        </label>
      </div>

      <div className="yc-widget-foot">
        <span>c 越小，排在第一的文档优势越大；c 越大，两个通道都靠前的文档越占便宜</span>
        <button
          type="button"
          className="yc-widget-button"
          onClick={() => {
            setBm25(START_BM25);
            setDense(START_DENSE);
            setC(60);
          }}
        >
          重置
        </button>
      </div>
    </div>
  );
}
