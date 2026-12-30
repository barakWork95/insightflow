import { useState } from "react";
import { X, ArrowRight } from "lucide-react";
import { type Plan, type Report } from "./report";

export type Turn = {
  question: string;
  parent: number;
  template: number;
  result?: Report;
  draft?: Plan;
  message?: string;
  choice?: Plan;
};
export function lastResult(turns: Turn[], cursor: number) {
  while (turns[cursor]) {
    const t = turns[cursor];
    if (t.result) return t.result;
    if (t.parent >= cursor) break;
    cursor = t.parent;
  }
}
export const metrics = {
  revenue: "Revenue",
  orders: "Order count",
  average_order_value: "Average order value",
};
export function Clarify({
  question,
  draft,
  submit,
  cancel,
}: {
  question: string;
  draft: Plan;
  submit: (p: Plan) => void;
  cancel: () => void;
}) {
  const [p, update] = useState({ ...draft, metric: "" });
  const field = (
    k: keyof Plan,
    label: string,
    options: Record<string, string>,
  ) => (
    <label>
      {label}
      <select
        value={p[k]}
        onChange={(e) => {
          const v = e.target.value;
          const next = { ...p, [k]: v };
          if (k === "period" && v === "compare" && p.group === "month")
            next.group = "total";
          if (k === "group" && v === "month" && p.period === "compare")
            next.period = "all";
          update(next);
        }}
      >
        {Object.entries(options).map(([key, value]) => (
          <option key={key} value={key}>
            {value}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="clarify">
      <div className="r">
        <strong>Which metric should I use?</strong>
        <button
          type="button"
          aria-label="Dismiss clarification"
          className="end"
          onClick={cancel}
        >
          <X />
        </button>
      </div>
      <p dir="auto">{question}</p>
      <div className="metrics">
        {Object.entries(metrics).map(([id, n]) => (
          <button
            type="button"
            aria-pressed={p.metric === id}
            key={id}
            onClick={() => update({ ...p, metric: id })}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="filters">
        {field("period", "Period", {
          all: "Jan – Jun 2025",
          Q1: "Q1 2025",
          Q2: "Q2 2025",
          compare: "Q2 vs Q1",
        })}
        {field("group", "Group by", {
          total: "Total",
          region: "Region",
          product: "Product",
          month: "Month",
        })}
        {field("region", "Region", {
          all: "All regions",
          EMEA: "EMEA",
          APAC: "APAC",
          "North America": "North America",
        })}
        {field("product", "Product", {
          all: "All products",
          Core: "Core",
          Pro: "Pro",
          Enterprise: "Enterprise",
        })}
      </div>
      <button
        type="button"
        className="btn primary"
        disabled={!p.metric}
        onClick={() => submit(p)}
      >
        Run analysis <ArrowRight />
      </button>
    </div>
  );
}
export function Past({
  turns,
  cursor,
  go,
  clear,
  privateData,
}: {
  turns: Turn[];
  cursor: number;
  go: (i: number) => void;
  clear: () => void;
  privateData: boolean;
}) {
  const [confirm, ask] = useState(false);
  return (
    <>
      <p className="mut">
        {privateData
          ? "Private CSV · Cleared on refresh or dataset change."
          : "Saved in this tab until you close it or switch datasets."}{" "}
        Select any step to resume from there.
      </p>
      <div className="past">
        {turns
          .map((t, i) => (
            <button key={i} aria-current={cursor === i} onClick={() => go(i)}>
              <small>
                #{i + 1}　
                {t.parent === -1
                  ? "New conversation"
                  : "From #" + (t.parent + 1)}
                　{cursor === i ? "· Selected" : ""}
              </small>
              <bdi>{t.question}</bdi>
              {t.choice && (
                <small>
                  {metrics[t.choice.metric as keyof typeof metrics]} ·{" "}
                  {t.choice.group} · {t.choice.period}
                </small>
              )}
              <span>{t.result?.summary || t.message || "Choose a metric"}</span>
              {t.result && <small>{t.result.detail}</small>}
            </button>
          ))
          .reverse()}
      </div>
      {!turns.length ? (
        <p>No questions yet.</p>
      ) : confirm ? (
        <div className="r">
          <button
            className="down"
            onClick={() => {
              ask(false);
              clear();
            }}
          >
            Delete all turns
          </button>
          <button onClick={() => ask(false)}>Cancel</button>
        </div>
      ) : (
        <button className="mut" onClick={() => ask(true)}>
          Clear history
        </button>
      )}
    </>
  );
}
