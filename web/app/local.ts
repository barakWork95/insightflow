import { parse } from "csv-parse/browser/esm/sync";
export type Dataset = {
  name: string;
  columns: string[];
  rows: string[][];
  numeric: number[];
};
export function readCSV(name: string, bytes: ArrayBuffer): Dataset {
  if (bytes.byteLength > 2_000_000) throw Error("Choose a file up to 2 MB.");
  let raw: string[][];
  try {
    raw = parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes), {
      skip_empty_lines: true,
      trim: true,
    });
  } catch {
    throw Error(
      "Expected a UTF-8 CSV with consistent columns and balanced quotes.",
    );
  }
  const columns = raw.shift()?.map((s) => s.trim()) || [];
  if (
    columns.length < 2 ||
    columns.length > 100 ||
    columns.includes("") ||
    new Set(columns).size !== columns.length
  )
    throw Error("Use 2–100 columns with unique, non-empty headers.");
  if (!raw.length || raw.length > 20000)
    throw Error("Expected 1–20,000 data rows.");
  const numeric = columns
    .map((_, i) => i)
    .filter((i) =>
      raw.every(
        (r) =>
          /^[+-]?\d+(\.\d+)?$/.test(r[i]) &&
          Math.abs(Number(r[i])) <= Number.MAX_SAFE_INTEGER,
      ),
    );
  return { name, columns, rows: raw, numeric };
}
export function aggregate(data: Dataset, dim: number, metric: number) {
  const groups = new Map<string, number>();
  let total = 0;
  const absent = data.rows.some((r) => !r[dim]);
  let blank = "(missing)";
  if (absent) {
    const names = new Set(data.rows.map((r) => r[dim]));
    while (names.has(blank)) blank += "*";
  }
  for (const r of data.rows) {
    const k = r[dim] || blank,
      v = metric < 0 ? 1 : Number(r[metric]);
    groups.set(k, (groups.get(k) || 0) + v);
    total += v;
  }
  const sorted = [...groups].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );
  return { total, sorted };
}
