"use client";
import { useState } from "react";
import { ArrowLeft, Download, ChartNoAxesCombined, ChevronDown } from "lucide-react";
import results from "./results.json";
import "./benchmark.css";

const { stats, questions, winner } = results;
const percent=(n:number,total:number)=>Number((100*n/total).toFixed(1))+'%';
const names=['Mini','Nano'];
const picked=winner.endsWith("mini")?"Mini":"Nano";
export default function Benchmarks(){
 const [group,filter]=useState("All categories");
 const [misses,toggle]=useState(false);
 const rows=questions.filter(q=>(group==='All categories'||q.category===group)&&(!misses||q.answers.some(a=>!a.ok)));
 return <div className="bench">
 <header><a className="logo" href="/"><ChartNoAxesCombined/>InsightFlow</a>
 <a className="end r mut" href="/"><ArrowLeft size={17}/>Workspace</a></header>
 <main>
 <div className="bintro"><div><h1>AI Benchmarks</h1>
 <p className="mut">100 sales questions · 3 attempts per model · 600 live API calls</p></div>
 <a className="btn" href="/benchmark.csv" download><Download size={16}/>Download CSV</a></div>
 <div className="models">{stats.map((s,i)=><section className={'card model model'+i} key={s.model}>
 <div className="r"><i/><h2>GPT-5.4 {names[i]}</h2>{s.model===winner&&<small className="default end">Selected default</small>}</div>
 <div className="score">{percent(s.correct,s.n)} <small>{s.correct} / {s.n} correct</small></div>
 <div className="track"><div style={{width:percent(s.correct,s.n)}}/></div>
 <dl>{[['Passed 3/3',s.perfect+'/100'],['Median',s.median_ms+' ms'],['P95',s.p95_ms+' ms'],['Per 1K calls','$'+s.per1000]].map(([n,v])=><div key={n}><dt>{n}</dt><dd>{v}</dd></div>)}</dl>
 </section>)}</div>
 <section className="card groups"><div className="bintro"><h2>Accuracy by category</h2><small>Choose a category to inspect its questions</small></div>
 {stats[0].groups.map((g,j)=><button className="grow" key={g.name} onClick={()=>{filter(g.name);toggle(false);document.getElementById('drill')?.scrollIntoView()}}>
 <span>{g.name}</span>{stats.map((s,i)=>{const t=s.groups[j];return <span className={'meter model'+i} key={s.model}><small>{names[i]}</small><span className="track"><span style={{width:percent(t.correct,t.n)}}/></span><span>{t.correct}/{t.n}</span></span>})}</button>)}</section>
 <details className="method"><summary>Method and model selection · {picked} <ChevronDown size={15}/></summary>
 <p>Each question ran three times per model with reasoning off, using the same structured schema. Follow-ups used a fixed reference context so earlier mistakes could not carry over. The 100 synthetic questions include 65 supported requests and 35 requests that need clarification, missing data handling or refusal.</p>
 <p>Supported plans must match the metric, period, grouping and both filters. For other requests we check only the status. Scores measure the planner on this suite. They do not measure chart quality or production accuracy.</p>
 <p>A lead above one percentage point wins. Otherwise Nano must pass all 15 disallowed requests, trail by at most two perfect questions and have a median no more than 20% slower than Mini. The 3/3 count requires a correct answer on every attempt.</p>
 <p>Timings cover API round trips with up to six concurrent requests. Costs use reported input and output tokens and published USD rates per million tokens (Mini $0.75 / $4.50, Nano $0.20 / $1.25). This page reads saved results and makes no model calls.</p></details>
 <section id="drill"><div className="bintro"><h2>Question explorer · {rows.length}</h2>
 <div className="r toolsB"><select aria-label="Category" value={group} onChange={e=>filter(e.target.value)}>{['All categories',...stats[0].groups.map(g=>g.name)].map(n=><option key={n}>{n}</option>)}</select>
 <label><input type="checkbox" checked={misses} onChange={e=>toggle(e.target.checked)}/> Misses only</label></div></div>
 <p className="mut">Plan order · Metric / period / grouping / region / product</p>
 {!rows.length&&<p>All attempts passed in this category.</p>}
 {rows.map(q=><details key={q.id}><summary><bdi>{q.text}</bdi>{names.map((n,i)=><small key={n} className={q.answers.slice(i*3,i*3+3).every(a=>a.ok)?'up':'down'}>{n} {q.answers.slice(i*3,i*3+3).filter(a=>a.ok).length}/3</small>)}<ChevronDown size={16}/></summary>
 {q.parent&&<p>Context · {questions[q.parent-1].expected}</p>}
 <p>Expected · {q.expected}</p>
 {q.answers.map((a,i)=><div className="attempt" key={i}><span>{names[Math.floor(i/3)]} #{i%3+1}</span><span className={a.ok?'up':'down'}>{a.plan}</span><small>{a.ms} ms</small></div>)}
 </details>)}</section>
 </main></div>
}
