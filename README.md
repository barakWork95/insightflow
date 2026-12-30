# InsightFlow

Explore sales in plain English or Hebrew, inspect the SQL behind the answer, and follow a change in revenue down to individual product lines. Try the guided analysis without an API key, or group a private CSV entirely in your browser.

![Regional revenue comparison](docs/workspace.png)

## A one-minute walkthrough

1. Choose **Compare Q2 vs Q1 revenue by region**. Revenue fell by $16,762.
2. Open the EMEA product breakdown and select **Compare Pro orders in EMEA**. Order volume fell from 180 to 54.
3. Ask **Which product was best in EMEA in Q2?** Choose a metric and check the filters before running the query.
4. Use **History** to branch from a previous answer. Open **AI Benchmarks** to inspect all 600 model calls.

## How it works

- **Next.js, React and TypeScript** render the workspace, interactive charts and conversation history. The static build includes four snapshots computed by DuckDB. Each is checked against the live calculation in tests.
- **FastAPI and Pydantic** validate structured plans from the OpenAI Responses API. Only approved dimensions, filters and aggregates can reach the SQL compiler. DuckDB executes parameterized queries on 3,024 synthetic orders.
- **Privacy**. Demo questions and the previous structured plan can go to OpenAI. Uploaded CSVs and their results stay in memory in the browser. Local CSV mode supports grouping, counting and summation with a 2 MB / 20,000 row cap. Use data/stores.csv as a sample. Demo history uses tab session storage and clears on a dataset switch.
- **Scope**. The dataset covers January through June 2025. Supported periods are Q1, Q2, their comparison and the first half. A clarification step lets users choose the metric when the question is ambiguous.

## Choosing a model

| Model | Correct plans | Perfect questions | Median latency | Estimated cost per 1,000 |
|---|---:|---:|---:|---:|
| GPT-5.4 mini | 269/300 | 87/100 | 901 ms | $0.4332 |
| GPT-5.4 nano | 240/300 | 74/100 | 683.5 ms | $0.1172 |

Mini is the default because its accuracy gain outweighed the extra cost. Each model saw the same 100 synthetic questions three times. Follow-ups used fixed reference context. Scores predate the clarification UI and measure planning on this suite. See [all calls](web/public/benchmark.csv) and [scoring](evals/publish.py). Regenerate the report locally with `python -m evals.publish`.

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
