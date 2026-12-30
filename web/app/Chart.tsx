import { useState } from "react";
import { ChartColumn, ChartSpline, ArrowDownWideNarrow } from "lucide-react";
import { type Report } from "./report";

export default function Chart({ r }: { r: Report }) {
  const dual = !r.single && !r.local,
    monthly = r.plan?.group === "month" && r.bars.length > 1;
  const [line, setLine] = useState(monthly),
    [index, focus] = useState(monthly ? r.bars.length - 1 : 0),
    [sort, setSort] = useState(false);
  const labels = r.bars.map(([k]) =>
    monthly && /^\d{4}-\d\d$/.test(k)
      ? new Date(k + "-01T00:00:00Z").toLocaleDateString("en-US", {
          month: "short",
          timeZone: "UTC",
        })
      : k,
  );
  const ordered = r.bars.map((_, i) => i);
  if (sort) ordered.sort((a, b) => r.bars[a][2] - r.bars[b][2]);
  const values = r.bars.flatMap(([, a, b]) => [a, b]);
  const min = Math.min(0, ...values),
    max = Math.max(0, ...values),
    range = max - min || 1;
  const pos = (v: number) => (100 * (v - min)) / range;
  const selected = r.table[index + 1];
  const path = r.bars.map(([, , v], i) => [
    (i * 600) / Math.max(r.bars.length - 1, 1),
    180 - pos(v) * 1.65,
  ]);
  const points = path.map(([x, y]) => x + "," + y).join(" ");
  const readout = (i: number) =>
    [labels[i], ...r.table[i + 1].slice(1)].join(" · ");
  const money = r.table[1][1].includes("$");
  const axis = (v: number) =>
    (money ? "$" : "") +
    Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(money ? v / 100 : v);
  return (
    <section className="card chart">
      <div className="r chartHead">
        <h3>{r.chart}</h3>
        {dual && (
          <small className="r end">
            <i className="dot" style={{ background: "#899baa" }} />
            Q1 2025 <i className="dot" />
            Q2 2025
          </small>
        )}
        {monthly ? (
          <button className="end btn" onClick={() => setLine(!line)}>
            {line ? <ChartColumn /> : <ChartSpline />}
            {line ? "Bars" : "Trend"}
          </button>
        ) : (
          r.bars.length > 1 && (
            <button
              className={dual ? "icon" : "icon end"}
              title="Sort by latest value"
              aria-label="Sort by latest value"
              aria-pressed={sort}
              onClick={() => setSort(!sort)}
            >
              <ArrowDownWideNarrow />
            </button>
          )
        )}
      </div>
      {line ? (
        <div className="trend">
          <div className="plot">
            <svg
              viewBox="0 0 600 200"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="shade" x2="0" y2="1">
                  <stop stopColor="#68e3c0" stopOpacity=".24" />
                  <stop offset="1" stopColor="#68e3c0" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                <path
                  key={t}
                  d={"M0 " + (180 - 165 * t) + "h600"}
                  stroke="#344344"
                  strokeDasharray="4 4"
                />
              ))}
              <polygon
                points={"0,180 " + points + " 600,180"}
                fill="url(#shade)"
              />
              <polyline
                points={points}
                stroke="var(--a)"
                strokeWidth="3"
                fill="none"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <small
                key={t}
                className="tickY"
                style={{ top: (180 - 165 * t) / 2 + "%" }}
              >
                {axis(t * max)}
              </small>
            ))}
            {path.map(([x, y], i) => (
              <button
                key={i}
                aria-label={readout(i)}
                aria-pressed={index === i}
                className="point"
                onMouseEnter={() => focus(i)}
                onFocus={() => focus(i)}
                onClick={() => focus(i)}
                style={{ left: x / 6 + "%" }}
              >
                <i style={{ top: y / 2 + "%" }} />
                <span>{labels[i]}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="barlist">
          {ordered.map((i) => {
            const [, a, b] = r.bars[i];
            return (
              <button
                key={i}
                className="series"
                aria-label={readout(i)}
                aria-pressed={index === i}
                onMouseEnter={() => focus(i)}
                onClick={() => focus(i)}
                onFocus={() => focus(i)}
              >
                <span>{labels[i]}</span>
                <span className="tracks">
                  {(dual ? [a, b] : [b]).map((v, j) => (
                    <span className="lane" key={j}>
                      <i
                        style={{
                          left: pos(Math.min(0, v)) + "%",
                          width: (100 * Math.abs(v)) / range + "%",
                          background:
                            v < 0
                              ? "var(--red)"
                              : dual && j === 0
                                ? "#899baa"
                                : "var(--a)",
                        }}
                      />
                    </span>
                  ))}
                  <i className="baseline" style={{ left: pos(0) + "%" }} />
                </span>
                <b>{r.table[i + 1][dual ? 2 : 1]}</b>
              </button>
            );
          })}
        </div>
      )}
      <div className="readout">
        <strong>{labels[index]}</strong>
        {selected.slice(1).map((v, i) => (
          <span key={i}>
            <small>{r.table[0][i + 1]}</small> {v}
          </span>
        ))}
      </div>
    </section>
  );
}
