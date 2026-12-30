# InsightFlow · What explains a $16,762 drop in sales?

Barak Vadei · Full-stack development

[Try the demo](https://insightflow-bv95.onrender.com/) · [Download the one-page PDF](InsightFlow-Case-Study.pdf) · [Explore the benchmarks](https://insightflow-bv95.onrender.com/benchmarks/)

I built InsightFlow so a sales analyst could follow a change in revenue from a chart down to the calculation behind it. The demo uses 3,024 synthetic orders from the first half of 2025.

## Follow the numbers

Start with **Compare Q2 vs Q1 revenue by region**. Open EMEA, then compare orders for the Pro product. Pro orders fell from 180 to 54 while revenue per order stayed at $149.

| Net revenue | Q1 | Q2 | Change |
|:--|--:|--:|--:|
| Pro in EMEA | $26,820 | $8,046 | −$18,774 |
| All other sales | $250,149 | $252,161 | +$2,012 |
| **Total** | **$276,969** | **$260,207** | **−$16,762** |

The decline in one segment exceeded the company-wide drop because other sales grew. The orders show where the decline happened. To understand why Pro orders fell, I’d need evidence such as lost-deal notes.

## Make the calculation inspectable

I used Next.js and TypeScript for the workspace and FastAPI for the [query planner](../api/planner.py). The model proposes a structured plan. Pydantic validates the fields, the server builds parameterized SQL from approved operations, and DuckDB runs it. Users can inspect the filters and SQL before asking a follow-up.

## Choose the model and handle ambiguity

I ran 100 English and Hebrew test questions three times per model, scoring the plan fields or the expected response type. GPT-5.4 mini passed **269/300 (89.7%)** against **240/300 (80.0%)** for nano. I chose mini because 29 extra passes justified roughly $0.32 more per 1,000 calls and 218 ms more in median latency for this demo.

Mini passed only 17 of 30 ambiguous trials. That led me to add a [clarification step](../api/clarify.py). Ask **“Which product was best in EMEA in Q2?”** and choose revenue, order count or average order value. The scores measure the planner before that UI change. Follow-ups used fixed context.

[Review the raw results](../web/public/benchmark.csv) · [Check the scoring code](../evals/publish.py)
