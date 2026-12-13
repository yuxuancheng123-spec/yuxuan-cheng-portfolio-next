"use client";

import { useState } from "react";
import matrix from "./scope-matrix.json";

const options = [
  { label: "Commercial use", values: ["yes", "no"] },
  { label: "Voice", values: ["verified", "expired"] },
  { label: "Motion capture", values: ["verified", "unknown"] },
];

const labels: Record<string, string> = {
  approve: "Approve",
  manual_review: "Manual review",
  reject: "Reject",
};

const descriptions: Record<string, string> = {
  "consent.commercial_use_authorized is not yes": "The agreement excludes advertising. R-01 blocks this request regardless of score.",
  "consent.voice_scope is not verified": "Voice permission has expired. R-06 flags the missing permission.",
  "consent.motion_scope is not verified": "Motion permission is unknown. A verified performance agreement cannot cover that gap.",
};

// Snapshot from python -m scripts.scope_matrix. Do not duplicate the policy in the UI.
export function ScopeLab() {
  const [values, setValues] = useState(["no", "verified", "verified"]);
  const row = matrix.rows.find((entry) => entry.id === "AD-" + values.join("-"));

  return (
    <section aria-labelledby="scope-title" className="mt-10 rounded-xl border border-line p-5 sm:p-6">
      <p className="text-xs uppercase tracking-wider text-accent">Interactive example · 8 recorded cases</p>
      <h2 id="scope-title" className="mt-2 font-serif text-xl text-ink">Can this ad go ahead?</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        A brand wants to use a person’s voice and motion capture in an ad. The agreement is verified.
        Change one permission at a time and compare the decisions.
      </p>
      <div className="my-5 grid gap-3 sm:grid-cols-3">
        {options.map(({ label, values: choices }, index) => (
          <label key={label} className="text-sm text-muted">
            {label}
            <select
              className="mt-1 block w-full rounded-md border border-line bg-background px-2 py-2 text-ink focus-visible:outline-accent"
              value={values[index]}
              onChange={(event) => {
                const next = event.target.value;
                setValues((previous) => previous.map((v, i) => i === index ? next : v));
              }}
            >
              {choices.map((value) => (
                <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true" className="rounded-lg bg-accent-soft p-4">
        {row ? (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <strong className="font-serif text-lg text-accent">{labels[row.decision]}</strong>
              <span className="text-xs text-muted">Score {row.score} · {row.rules.join(" + ") || "No rules triggered"}</span>
            </div>
            <ul className="mt-2 space-y-1 text-sm leading-relaxed text-muted">
              {row.gaps.length === 0 && <li>All three permissions are in place. The case moves to standard release review.</li>}
              {row.gaps.map((gap) => <li key={gap}>{descriptions[gap] ?? gap}</li>)}
            </ul>
            <details className="mt-3 text-xs text-muted">
              <summary className="cursor-pointer">Inspect this record</summary>
              <pre className="mt-2 whitespace-pre-wrap break-all">{JSON.stringify(row, null, 2)}</pre>
            </details>
          </>
        ) : <p>There is no recorded result for this combination.</p>}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-subtle">
        Synthetic inputs · {matrix.version} ·{" "}
        <a className="yc-underline" href="https://github.com/yuxuancheng123-spec/ai-generated-actor-compliance/blob/2ac998fb119726118d3671aea9e40496f68d950d/scripts/scope_matrix.py">
          Reproduce these cases
        </a>
      </p>
    </section>
  );
}
