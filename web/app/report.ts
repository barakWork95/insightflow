import guided from "./guided.json";
export const endpoint = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/,"");
let warming:Promise<void>|undefined;
export function wake(){
  if(!endpoint)return Promise.resolve();
  return warming??=fetch(endpoint+"/health",{signal:AbortSignal.timeout(75000),cache:"no-store"})
   .then(r=>{if(!r.ok)throw Error("API unavailable")})
   .catch(()=>{}).finally(()=>{warming=undefined});
}
import { aggregate, type Dataset } from "./local";
export const questions = [
  "Compare Q2 vs Q1 revenue by region",
  "Break down EMEA revenue by product",
  "Compare order counts by region",
  "Compare Pro orders in EMEA",
];
export const fmt = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 4 });
const pct = (n: number) =>
  (n < 0 ? "−" : "+") + Math.abs(n * 100).toFixed(2) + "%";
export type Report = {
  question?: string;
  plan?: Plan;
  period?: string;
  single?: boolean;
  title: string;
  summary: string;
  detail: string;
  calculation: string;
  chart: string;
  stats: string[][];
  bars: [string, number, number][];
  table: string[][];
  local: boolean;
};
export function localReport(
  d: Dataset,
  dim: number,
  m: number,
  i: number,
): Report {
  const count = m < 0 || i === 1;
  const { total, sorted } = aggregate(d, dim, count ? -1 : m);
  const top = sorted.slice(0, i === 2 ? 1 : 10),
    metric = count ? "Rows" : d.columns[m],
    label = d.columns[dim];
  return {
    local: true,
    title: "CSV overview",
    summary: top[0][0] + " ranks first.",
    detail:
      fmt(top[0][1]) +
      " " +
      metric.toLowerCase() +
      " in this group. Showing " +
      top.length +
      " of " +
      sorted.length +
      " groups.",
    calculation:
      (count ? "Count rows" : "Sum " + metric) +
      " by " +
      label +
      ". Sorted from highest to lowest. Negative values extend left of zero. Values are displayed to four decimal places.",
    stats: [
      [metric, fmt(total)],
      ["Groups", fmt(sorted.length)],
      ["Source rows", fmt(d.rows.length)],
    ],
    chart: metric + " by " + label,
    bars: top.map(([k, v]) => [k, 0, v]),
    table: [[label, metric], ...top.map(([k, v]) => [k, fmt(v)])],
  };
}
export async function demoReport(
  i: number,
  signal: AbortSignal,
): Promise<Report> {
  signal.throwIfAborted();
  const data = guided[i],
    money = data.unit === "USD cents",
    metric = money ? "Revenue" : "Orders",
    label = i === 1 ? "Product" : "Region";
  const rows = data.rows as [string, number, number][];
  const val = (v: number) => (money ? "$" + fmt(v / 100) : fmt(v));
  const a = rows.reduce((s, r) => s + r[1], 0),
    b = rows.reduce((s, r) => s + r[2], 0);
  const change = (v: number) => (v < 0 ? "−" : "+") + val(Math.abs(v));
  const growth = pct((b - a) / a);
  const worst = [...rows].sort((x, y) => x[2] - x[1] - (y[2] - y[1]))[0];
  return {
    plan: {
      status: "ok",
      metric: money ? "revenue" : "orders",
      period: "compare",
      group: i === 1 ? "product" : "region",
      region: i === 1 || i === 3 ? "EMEA" : "all",
      product: i === 3 ? "Pro" : "all",
    },
    local: false,
    title: [
      "Revenue overview",
      "EMEA revenue",
      "Order overview",
      "EMEA · Pro orders",
    ][i],
    summary: metric + " " + (b < a ? "fell " : "rose ") + growth.slice(1) + ".",
    detail:
      rows.length === 1
        ? "Pro orders in EMEA went from " + fmt(a) + " to " + fmt(b) + "."
        : worst[0] +
          " saw the largest drop, from " +
          val(worst[1]) +
          " to " +
          val(worst[2]) +
          ".",
    calculation:
      data.sql +
      "\nParameters: " +
      JSON.stringify(data.params) +
      "\n" +
      (money ? "USD = net cents / 100. " : "") +
      "Growth = (Q2 − Q1) / Q1 × 100.",
    stats: [
      ["Q2 " + metric.toLowerCase(), val(b)],
      ["Q1 " + metric.toLowerCase(), val(a)],
      ["Change", change(b - a)],
      ["Growth", growth],
    ],
    chart: metric + " by " + label.toLowerCase(),
    bars: rows,
    table: [
      [label, "Q1 2025", "Q2 2025", "Change", "Growth"],
      ...rows.map(([n, v, w]) => [
        n,
        val(v),
        val(w),
        change(w - v),
        pct((w - v) / v),
      ]),
    ],
  };
}

export type Plan = {
  status: string;
  metric: string;
  period: string;
  group: string;
  region: string;
  product: string;
};
export class Clarification extends Error {
  constructor(public draft: Plan) {
    super("Choose a metric and review the filters.");
  }
}
export async function aiReport(
  question: string,
  signal: AbortSignal,
  context?: Plan,
  confirmed?: Plan,
): Promise<Report> {
  await wake();
  signal.throwIfAborted();
  const res = await fetch(endpoint+(confirmed ? "/api/confirm" : "/api/plan"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(confirmed || { question, context }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(endpoint?90000:16000)]),
  });
  const data = await res.json();
  if (!res.ok)
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : "Check the question or selected filters.",
    );
  if (data.status === "clarify") throw new Clarification(data.draft);
  if (data.status !== "ok")
    throw Error(
      data.status === "empty"
        ? "No data for that range. Try Q1 or Q2 2025."
        : "This dataset supports revenue, order counts and average order value by product, month or region for Q1 and Q2 2025.",
    );
  const p: Plan = data.plan,
    compare = p.period === "compare";
  const metric =
    p.metric === "orders"
      ? "Orders"
      : p.metric === "revenue"
        ? "Revenue"
        : "Average order value";
  const period = compare
    ? "Q2 vs Q1 2025"
    : p.period === "all"
      ? "Jan – Jun 2025"
      : p.period + " 2025";
  const val = (n: number) =>
    p.metric === "orders" ? fmt(n) : "$" + fmt(Math.round(n) / 100);
  const [a, b] = data.totals,
    change = (v: number) => (v < 0 ? "−" : "+") + val(Math.abs(v));
  const growth = (x: number, y: number) => (x ? pct((y - x) / x) : "N/A");
  const rows = data.rows as [string, number, number][];
  const label =
    p.group === "total" ? "Scope" : p.group[0].toUpperCase() + p.group.slice(1);
  const filters =
    [p.region, p.product].filter((v) => v !== "all").join(" · ") ||
    "All regions and products";
  const top = rows[0];
  const delta = compare
    ? [...rows].sort((x, y) => Math.abs(y[2] - y[1]) - Math.abs(x[2] - x[1]))[0]
    : null;
  const insight =
    delta && rows.length > 1
      ? delta[0] +
        " had the largest change (" +
        change(delta[2] - delta[1]) +
        ")."
      : p.group === "month"
        ? "Peak in " + [...rows].sort((x, y) => y[1] - x[1])[0][0] + "."
        : rows.length > 1
          ? "Highest " + metric.toLowerCase() + ": " + top[0] + "."
          : "";

  return {
    question,
    plan: p,
    period,
    single: !compare,
    local: false,
    title: metric,
    summary: compare ? val(a) + " → " + val(b) : val(a) + " overall",
    detail: filters + " · " + period + ". " + insight,
    calculation:
      data.sql +
      "\nParameters: " +
      JSON.stringify(data.params) +
      "\n" +
      (confirmed
        ? "User-confirmed filters"
        : data.usage.model +
          " · " +
          data.usage.input_tokens +
          " input / " +
          data.usage.output_tokens +
          " output tokens"),
    chart: metric + (p.group === "total" ? "" : " by " + p.group),
    stats: compare
      ? [
          ["Q2", val(b)],
          ["Q1", val(a)],
          ["Change", change(b - a)],
          ["Growth", growth(a, b)],
        ]
      : [
          [metric, val(a)],
          ["Groups", fmt(rows.length)],
        ],
    bars: rows.map(([n, x, y]) => [n, compare ? x : 0, compare ? y : x]),
    table: [
      compare ? [label, "Q1", "Q2", "Change", "Growth"] : [label, metric],
      ...rows.map(([n, x, y]) =>
        compare
          ? [n, val(x), val(y), change(y - x), growth(x, y)]
          : [n, val(x)],
      ),
    ],
  };
}
