"use client";
import { useRef, useState, useEffect } from "react";
import {
  History,
  Gauge,
  ArrowUp,
  ArrowUpRight,
  ArrowRight,
  ChartNoAxesCombined as Brand,
  ChevronDown,
  CircleCheck,
  CodeXml,
  CornerDownRight,
  Database,
  Layers,
  Plus,
  ShoppingBag,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import {wake,endpoint} from "./report";
import { readCSV, type Dataset } from "./local";
import {
  fmt,
  questions,
  localReport,
  aiReport,
  demoReport,
  type Report,
  type Plan,
  Clarification,
} from "./report";

import Chart from "./Chart";
import { Past, Clarify, lastResult, type Turn } from "./Conversation";
const cache = "insightflow.tab.v1";
function Table({ rows }: { rows: string[][] }) {
  return (
    <div className="tablebox">
      <table>
        <thead>
          <tr>
            {rows[0].map((v, i) => (
              <th key={i}>{v}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(1).map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td
                  key={j}
                  data-col={rows[0][j]}
                  className={j === 4 ? (v.startsWith("−") ? "down" : "up") : ""}
                >
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Dashboard({ r, explain }: { r: Report; explain: () => void }) {
  return (
    <main>
      <div className="r">
        <h2>{r.title}</h2>
        <small className="end">
          {r.local ? "On device" : r.period || "Q2 2025 vs Q1 2025"}
        </small>
      </div>
      <div id="stats" className="r">
        {r.stats.map(([k, v], i) => (
          <div key={i}>
            <small>{k}</small>
            <div
              className={
                "num " + (i === 3 ? (v.startsWith("−") ? "down" : "up") : "")
              }
            >
              {v}
            </div>
          </div>
        ))}
      </div>
      <Chart r={r} />
      <div className="r" style={{ marginTop: 30 }}>
        <b>Breakdown</b>
        <button className="mut end" onClick={explain}>
          <CodeXml /> Calculation
        </button>
      </div>
      <Table rows={r.table} />
    </main>
  );
}
const icons = [Brand, Layers, ShoppingBag];
type Source = { data: Dataset | null; dim: number; metric: number };
const demo = { data: null, dim: 0, metric: -1 };
export default function Workspace() {
  useEffect(()=>{void wake()},[]);
  const [source, setSource] = useState<Source>(demo),
    [draft, setDraft] = useState<Source>(demo);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [cursor, setCursor] = useState(-1);
  const [ready, loaded] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [pending, setPending] = useState("");
  const [volatile, setVolatile] = useState(false);
  const historyDialog = useRef<HTMLDialogElement>(null);
  const controller = useRef<AbortController | null>(null);
  const current = turns[cursor];
  const report = lastResult(turns, cursor);
  const selected = current?.template ?? -1;
  const branch: number[] = [];
  for (
    let at = current?.parent;
    at >= 0 && turns[at] && turns[at].parent < at;
    at = turns[at].parent
  ) {
    if (turns[at].result && turns[at].result !== report) branch.unshift(at);
  }
  const clarification = current?.draft;
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(cache) || "null");
      if (saved && Array.isArray(saved.turns)) {
        setTurns(saved.turns);
        setCursor(saved.cursor);
      }
    } catch {
      setVolatile(true);
    }
    loaded(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      if (source.data || !turns.length) sessionStorage.removeItem(cache);
      else sessionStorage.setItem(cache, JSON.stringify({ turns, cursor }));
    } catch {
      setVolatile(true);
    }
  }, [turns, cursor, source.data, ready]);
  const [error, warn] = useState(""),
    [notice, say] = useState(""),
    [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    sql = useRef<HTMLDialogElement>(null),
    file = useRef<HTMLInputElement>(null);
  const serial = useRef(0),
    upload = useRef(0);
  const { data, dim, metric } = source,
    group = data?.columns[dim],
    measure = data?.columns[metric];
  const choices = data
    ? [
        measure ? "Sum " + measure + " by " + group : "Count rows by " + group,
        "Count rows by " + group,
        "Show the top " +
          group +
          (measure ? " by " + measure : " by row count"),
      ]
    : questions;
  function stop() {
    controller.current?.abort();
    controller.current = null;
    setPending("");
    setBusy(false);
    serial.current++;
  }
  function go(i: number) {
    stop();
    setPrompt("");
    setCursor(i);
    say("");
    historyDialog.current?.close();
    window.scrollTo(0, 0);
  }
  function reset() {
    go(-1);
  }
  function open(pick = false) {
    setDraft(source);
    warn("");
    dialog.current?.showModal();
    if (pick) file.current?.click();
  }
  async function load(f?: File) {
    if (!f) return;
    const id = ++upload.current;
    try {
      warn("Reading file…");
      if (f.size > 2000000) throw Error("Choose a file up to 2 MB.");
      const d = readCSV(f.name, await f.arrayBuffer());
      if (id === upload.current) {
        setDraft({ data: d, dim: 0, metric: -1 });
        warn("");
      }
    } catch (e) {
      if (id === upload.current) warn((e as Error).message);
    }
  }
  async function run(i: number, question?: string, choice?: Plan) {
    if (busy) return;
    const id = ++serial.current;
    const ctrl = new AbortController();
    controller.current = ctrl;
    const title = question || choices[i];
    const turn: Turn = { question: title, parent: cursor, template: i, choice };
    setBusy(true);
    setPending(title);
    say("");
    function save(t: Turn) {
      if (id !== serial.current) return;
      setTurns([...turns, t]);
      setCursor(turns.length);
      setPrompt("");
      window.scrollTo(0, 0);
    }
    try {
      const r = data
        ? localReport(data, dim, metric, i)
        : question
          ? await aiReport(question, ctrl.signal, report?.plan, choice)
          : await demoReport(i, ctrl.signal);
      save({ ...turn, result: r });
    } catch (err) {
      if (err instanceof Clarification) save({ ...turn, draft: err.draft });
      else
        save({
          ...turn,
          message:
            err instanceof Error && question && err.name === "Error"
              ? err.message
              : "Analysis unavailable. Check your connection and retry.",
        });
    } finally {
      if (id === serial.current) {
        setBusy(false);
        setPending("");
        controller.current = null;
      }
    }
  }
  const options = (
    report
      ? data
        ? [0, 1, 2]
        : selected === 1
          ? [3, 0, 2]
          : [1, 0, 2, 3]
      : [0, 1, 2]
  ).filter((i) => i !== selected && (!data || i !== 1 || measure));
  const shortcuts = (
    <div className={report ? "suggest" : "examples"}>
      {report && (
        <small>
          {report.question ? "Other guided analyses" : "Explore further"}
        </small>
      )}
      {options.map((i) => {
        const Icon = icons[i] || Brand;
        return (
          <button key={i} onClick={() => run(i)} disabled={busy}>
            {report ? (
              <CornerDownRight />
            ) : (
              <span className="r a">
                <Icon />
                <span className="end">
                  <ArrowUpRight />
                </span>
              </span>
            )}
            {choices[i]}
          </button>
        );
      })}
    </div>
  );
  const composer = (
    <form
      className={"composer " + (report ? "bottom" : "")}
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || clarification) return;
        const input = e.currentTarget.querySelector("input")!,
          s = input.value.trim().toLowerCase();
        let i = choices.findIndex((c) => c.toLowerCase() === s);
        if (!s) i = options[0];
        if (busy) return;
        if (i < 0 && !data) {
          run(-1, input.value.trim());

          return;
        }
        if (!Number.isInteger(i) || i < 0) {
          say("Guided mode · Select a suggested question to run it.");
          return;
        }

        run(i);
      }}
    >
      {busy ? (
        <div role="status" className="working">
          <span>Analyzing “{pending}”{endpoint&&<small style={{display:"block"}}>The AI server can take about a minute to start. Guided examples work instantly.</small>}</span>
          <button type="button" onClick={stop}>
            Cancel
          </button>
        </div>
      ) : clarification ? (
        <Clarify
          key={cursor}
          question={current.question}
          draft={clarification}
          cancel={() => go(current.parent)}
          submit={(p) => run(-1, current.question, p)}
        />
      ) : (
        <>
          {current?.message && (
            <div className="problem" role="alert">
              <bdi>{current.question}</bdi>
              <p>{current.message}</p>
              <button type="button" onClick={() => setPrompt(current.question)}>
                Edit question
              </button>
            </div>
          )}
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            dir="auto"
            aria-label="Question"
            maxLength={500}
            autoComplete="off"
            placeholder={
              report ? "Ask a follow-up…" : "Ask a question about your data…"
            }
          />
          {notice && (
            <div className="hint" role="alert">
              {notice}
            </div>
          )}
          <div className="tools r">
            <button type="button" className="source" onClick={() => open()}>
              <Database />
              {data ? "My CSV" : "Sales demo"}
              <ChevronDown />
            </button>
            {!report && (
              <button type="button" className="mut" onClick={() => open(true)}>
                <Upload />
                Upload CSV
              </button>
            )}
            <button
              className="send end"
              aria-label="Run analysis"
              disabled={busy}
            >
              {busy ? "…" : <ArrowUp />}
            </button>
          </div>
        </>
      )}
    </form>
  );
  const explain = () => sql.current?.showModal(),
    d = draft.data;
  return (
    <>
      <header>
        <button className="logo" onClick={reset}>
          <Brand /> InsightFlow
        </button>
        <a
          className="end mut r benchLink"
          href="/benchmarks"
          target="_blank"
          rel="noopener"
          aria-label="AI Benchmarks"
        >
          <Gauge size={18} />
          <span>AI Benchmarks</span>
        </a>
        <button
          className="mut navItem"
          aria-label="History"
          onClick={() => historyDialog.current?.showModal()}
        >
          <History />
          <span>History</span>
        </button>
        <button
          className="mut navItem"
          aria-label="Dataset"
          onClick={() => open()}
        >
          <Database />
          <span>Dataset</span>
        </button>
        <button className="btn" aria-label="New analysis" onClick={reset}>
          <Plus />
          New analysis
        </button>
        <div className="ava">BV</div>
      </header>
      <dialog ref={historyDialog} aria-label="Conversation history">
        <div className="r">
          <h2>Conversation history</h2>
          <button
            className="end"
            aria-label="Close history"
            onClick={() => historyDialog.current?.close()}
          >
            <X />
          </button>
        </div>
        {volatile && (
          <small>Storage unavailable. History may not survive a refresh.</small>
        )}
        <Past
          turns={turns}
          cursor={cursor}
          privateData={!!data}
          go={go}
          clear={() => {
            setTurns([]);
            reset();
          }}
        />
      </dialog>
      {!report ? (
        <section className="intro">
          <svg id="waves" viewBox="0 0 1440 700" preserveAspectRatio="none">
            {Array.from({ length: 42 }, (_, i) => (
              <path
                key={i}
                d={`M-20 ${195 + i * 7} C170 ${510 - i * 6} 310 ${24 + i * 13} 680 370 S1130 ${675 - i * 12} 1460 ${183 + i * 7}`}
                fill="none"
                stroke="#55d7b3"
                strokeWidth=".85"
                opacity={(0.12 + 0.17 * Math.sin((i / 42) * Math.PI)).toFixed(
                  4,
                )}
              />
            ))}
          </svg>
          <div className="center">
            <div className="middle">
              <span className="mark">
                <Brand />
              </span>
              <h1>
                What would you like to <em>know?</em>
              </h1>
              <p className="mut lead">
                {data
                  ? "Private CSV · Choose a local analysis below."
                  : "Ask about sales with AI or try an instant example below."}
              </p>
            </div>
            {composer}
            <div className="r under mut">
              <span className="r a">
                <CircleCheck />
              </span>
              {data
                ? data.name +
                  " · " +
                  fmt(data.rows.length) +
                  " rows · Local only"
                : "3,024 orders　·　Jan – Jun 2025　·　Synthetic data"}
            </div>
            {!busy && !clarification && shortcuts}
          </div>
        </section>
      ) : (
        <section id="desk">
          <aside className="col" key={"conversation-"+cursor}>
            <div className="r">
              <Sparkles className="a" />
              Analyst ·{" "}
              {current.choice
                ? "Confirmed"
                : report.question
                  ? "AI planner"
                  : "Guided mode"}
            </div>
            {branch.length > 0 && (
              <details className="branch">
                <summary>
                  Earlier in this conversation ({branch.length})
                </summary>
                {branch.map((i) => (
                  <button key={i} onClick={() => go(i)}>
                    <bdi>{turns[i].question}</bdi>
                    <small>{turns[i].result?.summary}</small>
                  </button>
                ))}
              </details>
            )}
            <div className="bubble" dir="auto">
              {report.question ||
                turns.find((t) => t.result === report)?.question}
            </div>
            <div>
              <div className="r">
                <Brand className="a" />
                InsightFlow
              </div>
              <h2>{report.summary}</h2>
              <p>{report.detail}</p>
            </div>
            <button
              className="mut"
              style={{ alignSelf: "start" }}
              onClick={explain}
            >
              <CodeXml /> How was this calculated?
            </button>
            {current.choice && turns[current.parent]?.draft && (
              <button className="previous" onClick={() => go(current.parent)}>
                Edit metric and filters
              </button>
            )}
            {!clarification && !busy && shortcuts}
            {composer}
          </aside>
          <Dashboard key={cursor} r={report} explain={explain} />
        </section>
      )}
      <dialog ref={sql}>
        <div className="r">
          <h2>Calculation</h2>
          <button
            className="end"
            aria-label="Close"
            onClick={() => sql.current?.close()}
          >
            <X />
          </button>
        </div>
        <pre>{report?.calculation}</pre>
      </dialog>
      <dialog
        ref={dialog}
        onClose={() => {
          upload.current++;
          setDraft(demo);
          warn("");
        }}
      >
        <div className="r">
          <h2>Choose your data</h2>
          <button
            className="end"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <p className="mut">
          Your CSV stays in this browser tab. Switching datasets clears the
          analysis.
        </p>
        <input
          type="file"
          hidden
          accept=".csv,text/csv"
          ref={file}
          onChange={(e) => {
            load(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          id="drop"
          onClick={() => file.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            load(e.dataTransfer.files[0]);
          }}
        >
          <Upload />
          Drop a CSV here or choose a file
        </button>
        <div className="r choices">
          <small>UTF-8 · commas · 2 MB · 20,000 rows</small>
          <button
            className="end a"
            onClick={() => {
              upload.current++;
              setDraft(demo);
              warn("");
            }}
          >
            Use sales demo
          </button>
        </div>
        {error ? (
          <p role="alert" className="down">
            {error}
          </p>
        ) : d ? (
          <>
            <b id="fileName">
              {d.name} · {fmt(d.rows.length)} rows
            </b>
            <div id="preview">
              <Table rows={[d.columns, ...d.rows.slice(0, 4)]} />
            </div>
            <div className="r choices" style={{ flexWrap: "wrap" }}>
              <label>
                Group by{" "}
                <select
                  value={draft.dim}
                  onChange={(e) => setDraft({ ...draft, dim: +e.target.value })}
                >
                  {d.columns.map((c, i) => (
                    <option key={i} value={i}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Measure{" "}
                <select
                  value={draft.metric}
                  onChange={(e) =>
                    setDraft({ ...draft, metric: +e.target.value })
                  }
                >
                  <option value={-1}>Count rows</option>
                  {d.numeric.map((i) => (
                    <option key={i} value={i}>
                      Sum {d.columns[i]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </>
        ) : (
          <p>Sales demo · 3,024 orders · January – June 2025</p>
        )}
        <div className="r">
          <button onClick={() => dialog.current?.close()}>Cancel</button>
          <button
            disabled={!!error}
            className="btn primary end"
            onClick={() => {
              if (
                draft.data !== source.data ||
                draft.dim !== dim ||
                draft.metric !== metric
              )
                setTurns([]);
              setSource(draft);
              reset();
              dialog.current?.close();
            }}
          >
            Use dataset <ArrowRight />
          </button>
        </div>
      </dialog>
    </>
  );
}
