"use client";

import { useState } from "react";

// Course-policy text and the three splits from CS 329Z lecture 3, slide 26.
type Chunk = { text: string; deadline: boolean; exception: boolean };

const SPLITS: { key: string; label: string; note: string; chunks: Chunk[] }[] = [
  {
    key: "fixed",
    label: "固定长度",
    note: "截止时间和例外被切进两块：只取回一块，就只看到一半事实",
    chunks: [
      { text: "… The project milestone is due Week 6, Thursday", deadline: true, exception: false },
      { text: "11:59pm. Late days may not be applied to the milestone …", deadline: false, exception: true },
    ],
  },
  {
    key: "overlap",
    label: "固定长度 + 重叠",
    note: "重叠让第二块同时带上时间和例外，代价是内容重复、索引变大",
    chunks: [
      { text: "… The project milestone is due Week 6, Thursday 11:59pm.", deadline: true, exception: false },
      { text: "… due Week 6, Thursday 11:59pm. Late days may not be applied …", deadline: true, exception: true },
    ],
  },
  {
    key: "structure",
    label: "按标题切",
    note: "整个 Grading 小节是一块，时间、例外和最终报告都在里面",
    chunks: [
      {
        text: "Grading — Milestone: Week 6, Thu 11:59pm. Late days: not allowed on the milestone. Final report: Week 10.",
        deadline: true,
        exception: true,
      },
    ],
  },
];

export function ChunkingDemo() {
  const [active, setActive] = useState(0);
  const split = SPLITS[active];

  return (
    <div className="yc-widget" data-reveal>
      <div className="yc-widget-head">
        <span className="yc-widget-tag">Try it</span>
        <span>问题：milestone 什么时候截止，能用 late days 吗？</span>
      </div>

      <p className="yc-chunk-source">
        Grading. The project milestone is due Week 6, Thursday 11:59pm. Late days may not be applied to the milestone.
        The final report is due Week 10.
      </p>

      <div className="yc-seg" role="tablist">
        {SPLITS.map((s, i) => (
          <button
            key={s.key}
            type="button"
            role="tab"
            aria-selected={i === active}
            className={i === active ? "is-active" : ""}
            onClick={() => setActive(i)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="yc-chunks" key={split.key}>
        {split.chunks.map((chunk, n) => {
          const complete = chunk.deadline && chunk.exception;
          return (
            <div key={n} className={`yc-chunk ${complete ? "is-complete" : ""}`} style={{ animationDelay: `${n * 90}ms` }}>
              <span className="yc-chunk-index">chunk {n + 1}</span>
              <code>{chunk.text}</code>
              <span className="yc-chunk-tags">
                <span className={chunk.deadline ? "is-yes" : "is-no"}>截止时间 {chunk.deadline ? "✓" : "✗"}</span>
                <span className={chunk.exception ? "is-yes" : "is-no"}>例外条款 {chunk.exception ? "✓" : "✗"}</span>
              </span>
            </div>
          );
        })}
      </div>

      <div className="yc-widget-foot">
        <span>{split.note}</span>
      </div>
    </div>
  );
}
