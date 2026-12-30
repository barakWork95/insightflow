import os
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
from typing import Literal
import duckdb
from fastapi import FastAPI
from pydantic import BaseModel, ConfigDict

app = FastAPI(title="InsightFlow", docs_url=None, redoc_url=None, openapi_url=None)
origin = os.getenv("PUBLIC_ORIGIN")
if origin:
    app.add_middleware(CORSMiddleware, allow_origins=[origin.rstrip("/")],
                       allow_methods=["POST","GET"], allow_headers=["Content-Type"])
db = duckdb.connect(config={"threads":2, "memory_limit":"96MB"})
db.execute("CREATE TABLE sales AS SELECT * FROM read_csv_auto(?)",
           [str(Path(__file__).resolve().parents[1] / 'data/sales.csv')])
db.execute("SET enable_external_access = false")


class Request(BaseModel):
    model_config = ConfigDict(extra='forbid')
    template_id: Literal["regions", "products", "orders", "pro_orders"]


@app.get('/health')
def health():
    n, unique, cents = db.cursor().execute(
        "SELECT count(*), count(distinct order_id), sum(net_cents) FROM sales").fetchone()
    return dict(rows=n, unique=unique, net_cents=cents)


@app.post('/api/analyze')
def analyze(req: Request):
    template = req.template_id
    dimension = "product" if template == "products" else "region"
    orders = template in ("orders", "pro_orders")
    metric = "count(*)" if orders else "sum(net_cents)"
    where, params = "", []
    if template in ("products", "pro_orders"):
        where, params = "WHERE region = ?", ["EMEA"]
    if template == "pro_orders":
        where += " AND product = ?"
        params.append("Pro")
    sql = f"""SELECT {dimension},
  {metric} FILTER (WHERE quarter(order_date) = 1) AS q1,
  {metric} FILTER (WHERE quarter(order_date) = 2) AS q2
FROM sales {where}
GROUP BY 1 ORDER BY q2 DESC, 1"""
    rows = db.cursor().execute(sql, params).fetchall()
    return dict(rows=rows, sql=sql, params=params, unit="orders" if orders else "USD cents")


from . import planner, clarify


@app.post('/api/plan')
def query(req: planner.Question):
    if status := clarify.unavailable(req.question):
        return {"status":status}
    if clarify.ambiguous(req):
        return clarify.draft(req)
    plan, usage = planner.plan_question(req)
    if plan.status == "clarify":
        return {**clarify.draft(req), "usage":usage}
    return {**planner.execute(db, plan), "usage": usage}

@app.post('/api/confirm')
def confirm(plan: planner.Plan):
    if plan.status != 'ok':
        from fastapi import HTTPException
        raise HTTPException(422, "Select an executable plan.")
    return {**planner.execute(db, plan), "usage": {"model":"User confirmed"}}
