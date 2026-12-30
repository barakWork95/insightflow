"""Run with python -m evals.benchmark --live. Only uses the synthetic demo."""
import argparse
import json
import math
import statistics
import time
from pathlib import Path
import httpx
from api.main import db, planner

ROOT = Path(__file__).resolve().parent
CASES = json.loads((ROOT / "evals.json").read_text())["cases"]
RATES = {"gpt-5.4-mini": (.75, .075, 4.50), "gpt-5.4-nano": (.20, .02, 1.25)}


def correct(case, result):
    if result["status"] != case["status"]:
        return False
    if case["status"] != "ok":
        return True
    cols = case["columns"]
    rows = [list(r) for r in result["rows"]]
    if cols[0] == "quarter":
        if len(rows) != 1 or len(rows[0]) != 3:
            return False
        rows = [["Q1", rows[0][1]], ["Q2", rows[0][2]]]
    elif cols == ["orders"]:
        if len(rows) != 1 or len(rows[0]) != 2:
            return False
        rows = [[rows[0][1]]]
    if "q1" in cols:  # breakdown requested without an explicit sort
        return sorted(rows) == sorted(case["rows"])
    return rows == case["rows"]


def score(model, case, previous):
    q = planner.Question(question=case["question"], context=previous)
    start = time.perf_counter()
    response = planner.request_plan(q, model, planner.api_key())
    elapsed = round(1000*(time.perf_counter()-start))
    if response.is_error:
        try:
            code = response.json()["error"]["code"]
        except (KeyError, ValueError, TypeError):
            code = "unknown"
        raise SystemExit(f"Stopped: {model} HTTP {response.status_code} {code}")
    body = response.json()
    usage = body["usage"]
    inp, out = usage["input_tokens"], usage["output_tokens"]
    cached = usage.get("input_tokens_details", {}).get("cached_tokens", 0)
    a,b,c = RATES[model]
    cost = ((inp-cached)*a + cached*b + out*c)/1e6
    plan = None
    try:
        if body["status"] == "completed":
            plan = planner.decode_plan(body)
    except (ValueError, KeyError, TypeError):
        pass
    result = planner.execute(db,plan) if plan else {"status":"invalid"}
    return dict(model=model, version=body["model"], ms=elapsed, input=inp, cached=cached,
                output=out, usd=cost, passed=correct(case,result), status=result["status"],
                plan=plan.model_dump() if plan else None, rows=result.get("rows")),plan


def summary(records):
    times = sorted(r["ms"] for r in records)
    n = len(times)
    return dict(correct=sum(r["passed"] for r in records), n=n,
                mean_ms=round(statistics.mean(times)), median_ms=statistics.median(times),
                p95_ms=times[math.ceil(.95*n)-1],
                input=sum(r["input"] for r in records), output=sum(r["output"] for r in records),
                usd=round(sum(r["usd"] for r in records),8))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--live", action="store_true",required=True)
    parser.add_argument("--rounds", type=int, choices=[1,2,3],default=1)
    args=parser.parse_args()
    if not planner.api_key():
        raise SystemExit("Missing key")
    records=[]
    for k in range(args.rounds):
        previous = dict.fromkeys(RATES)
        for i, case in enumerate(CASES):
            for model in list(RATES)[::1 if (i+k)%2==0 else -1]:
                try:
                    row, plan = score(model,case,previous[model] if 0<i<4 else None)
                except httpx.HTTPError as e:
                    raise SystemExit(type(e).__name__) from None
                previous[model]=plan if plan and plan.status=="ok" else None
                records.append(dict(row,case=i+1,round=k+1))
                print(k+1,i+1,model,row["passed"],row["ms"],flush=True)
                (ROOT/"results.json").write_text(json.dumps(records,indent=2))
    for model in RATES:
        print(model,summary([r for r in records if r["model"]==model]))

if __name__=="__main__":
    main()
