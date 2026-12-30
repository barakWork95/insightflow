# InsightFlow

**[Try the live demo](https://insightflow-bv95.onrender.com/) · [Read the case study](docs/case-study.md) · [Explore 600 benchmark runs](https://insightflow-bv95.onrender.com/benchmarks/)**

Sales fell by $16,762 in Q2. Can you find the product and region that account for the drop? Start with a guided comparison, drill into the chart and inspect the SQL behind each result.

InsightFlow answers sales questions in English and Hebrew. The demo uses synthetic data and opens without a sign-in or API key. You can also explore a CSV locally in your browser.

[![InsightFlow workspace showing Q2 and Q1 revenue by region](docs/workspace.png)](https://insightflow-bv95.onrender.com/)

## A one-minute walkthrough

1. Choose **Compare Q2 vs Q1 revenue by region**. Revenue fell by $16,762.
2. Open the EMEA product breakdown and select **Compare Pro orders in EMEA**. Order volume fell from 180 to 54.
3. Ask **Which product was best in EMEA in Q2?** Choose a metric and check the filters before running the query.
4. Use **History** to branch from a previous answer. Open **AI Benchmarks** to inspect all 600 model calls.

## How it works

- **Next.js, React and TypeScript** render the workspace, interactive charts and conversation history. The static build includes four snapshots computed by DuckDB. Each is checked against the live calculation in tests.
- **FastAPI and Pydantic** validate structured plans from the OpenAI Responses API. Only approved dimensions, filters and aggregates can reach the SQL compiler. DuckDB executes parameterized queries on 3,024 synthetic orders.
- **Privacy**. Demo questions and the previous structured plan can go to OpenAI. Uploaded CSVs and their results stay in memory in the browser. Local CSV mode supports grouping, counting and summation with a 2 MB / 20,000 row cap. Use [data/stores.csv](data/stores.csv) as a sample. Demo history uses tab session storage and clears on a dataset switch.
- **Scope**. The dataset covers January through June 2025. Supported periods are Q1, Q2, their comparison and the first half. A clarification step lets users choose the metric when the question is ambiguous.

## Choosing a model

| Model | Correct responses | Perfect questions | Median latency | Estimated cost per 1,000 |
|---|---:|---:|---:|---:|
| GPT-5.4 mini | 269/300 | 87/100 | 901 ms | $0.4332 |
| GPT-5.4 nano | 240/300 | 74/100 | 683.5 ms | $0.1172 |

I chose mini for 29 more correct responses across 300 trials, at an estimated extra $0.32 per 1,000 calls. A perfect question passed all three runs. Each model saw the same 100 synthetic questions three times. Follow-ups used fixed reference context. Scores predate the clarification UI and measure planning on this suite. See [all calls](web/public/benchmark.csv) and [scoring](evals/publish.py). Regenerate the report locally with `python -m evals.publish`.

## Local development

Use Python 3.13 and Node 24. From the repository root run

```sh
python3.13 -m venv .venv
.venv/bin/python -m pip install -r api/requirements.txt
(cd web && npm ci && npm run build)
./start.sh
```

Open http://127.0.0.1:3000. For free-text questions supply OPENAI_API_KEY to the backend only. Guided examples, CSV and benchmarks work without it. The frontend uses Next.js rewrites for local development.

```sh
.venv/bin/python -m pytest -q api evals
(cd web && npm test)
```

Browser checks in tests/ use Playwright with Chromium against the local application. To regenerate guided examples after changing the synthetic dataset run `.venv/bin/python -m api.snapshots`.

## Render

The [Blueprint](render.yaml) declares a static site and one free Python service. The server takes OPENAI_API_KEY as a secret. PUBLIC_ORIGIN must match the deployed static site origin. NEXT_PUBLIC_API_URL is the public API origin. Use a provider spending limit for paid calls. The demo also limits model requests to 10 per ten minutes and 200 per day per process, shared across visitors. Counters reset on service restart. A cold API can take about a minute to start. Guided examples remain available during startup.
