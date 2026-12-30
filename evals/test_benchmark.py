from evals.benchmark import CASES,correct,summary
from api.main import db,planner

def test_grading():
    for case in CASES:
        r={"status":case["status"]}
        if "rows" in case:
            rows=case["rows"]
            if case["columns"][0]=="quarter":
                rows=[["Total",rows[0][1],rows[1][1]]]
            elif case["columns"]==["orders"]:
                rows=[["Total",3024]]
            r["rows"]=rows
            assert not correct(case,dict(r,rows=[["Wrong",0]]))
        assert correct(case,r)
        assert not correct(case,{"status":"invalid"})

def test_metrics():
    data=[dict(passed=i<9,ms=i*100,input=10,output=1,usd=.0001) for i in range(1,13)]
    assert summary(data)==dict(correct=8,n=12,mean_ms=650,median_ms=650,p95_ms=1200,
                               input=120,output=12,usd=.0012)
