import json
from pathlib import Path
import httpx
import pytest
from fastapi.testclient import TestClient
from api.main import app, db, planner

client = TestClient(app)
cases = json.loads((Path(__file__).parents[1]/"evals/evals.json").read_text())["cases"]
base = dict(status="ok", metric="revenue", group="total", period="compare", region="all", product="all")


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    monkeypatch.setattr(planner, "api_key", lambda: "fake")
    planner._calls.clear()
    def no_network(*args, **kwargs):
        raise AssertionError("unexpected network")
    monkeypatch.setattr(httpx,"post",no_network)


@pytest.mark.parametrize("index,changes",enumerate([
    {},dict(group="region"),dict(group="product",region="EMEA"),
    dict(metric="orders",product="Pro",region="EMEA"),
    dict(group="month",period="all"),dict(group="product",period="Q2"),
    dict(metric="orders",period="all")]))
def test_reference_values(index,changes):
    r=planner.execute(db,planner.Plan(**(base|changes)))
    rows=[list(row) for row in r["rows"]]
    if index in (0,3):
        rows=[["Q1",rows[0][1]],["Q2",rows[0][2]]]
    if index==6:
        rows=[[rows[0][1]]]
    assert sorted(rows)==sorted(cases[index]["rows"])


def fake_response(monkeypatch,plan):
    def post(url,**kw):
        payload=kw['json']
        assert payload["text"]["format"]["strict"] and not payload["store"]
        assert json.loads(payload["input"])["context"]==base
        return httpx.Response(200,request=httpx.Request('POST',url),json={
            'status':'completed','output':[{'type':'message','content':[
                {'type':'output_text','text':json.dumps(plan)}]}]})
    monkeypatch.setattr(httpx,"post",post)


def ask():
    return client.post('/api/plan',json={'question':cases[1]['question'],'context':base})


def test_structured(monkeypatch):
    fake_response(monkeypatch,base|dict(group="region"))
    assert ["EMEA",9306100,7589000] in ask().json()["rows"]


def test_rejection(monkeypatch):
    fake_response(monkeypatch,base|dict(sql="unexpected"))
    assert ask().status_code==503
    monkeypatch.setattr(planner,"api_key",lambda:"")
    assert ask().status_code==503
    assert client.post('/api/plan',json={'question':'x','rows':[]}).status_code==422


@pytest.mark.parametrize("status",["unsupported","clarify","empty"])
def test_no_execution(monkeypatch,status):
    fake_response(monkeypatch,base|dict(status=status))
    r=ask().json()
    assert r["status"]==status and "rows" not in r


@pytest.mark.parametrize('question', [
    'Which product is best?', 'How are things going?', 'Rank our regions by performance.',
    'Which quarter did better?', 'Show me the most successful product in EMEA.',
    'Compare Core and Pro on the most important metric.', 'How did North America perform in Q2?',
    'Give me the monthly numbers.', 'Which region was strongest last quarter?',
    'What was the overall result for Pro?', 'איזה מוצר הכי טוב?'])
def test_ambiguous_without_provider(question):
    body=client.post('/api/plan',json={'question':question}).json()
    assert body['status']=='clarify'
    assert 'rows' not in body and 'draft' in body


def test_resolve():
    draft=client.post('/api/plan',json={'question':'Best product in EMEA in Q2?'}).json()['draft']
    assert draft['group']=='product' and draft['region']=='EMEA' and draft['period']=='Q2'
    assert client.post('/api/confirm',json=draft).json()['totals']==[7589000]
    assert client.post('/api/confirm',json={**draft,'sql':'unexpected'}).status_code==422
    assert client.post('/api/confirm',json={**draft,'period':'compare','group':'month'}).status_code==422


@pytest.mark.parametrize("question,status",[
    ("Show revenue for February alone.", "unsupported"),
    ("Compare just April with May.", "unsupported"),
    ("Which region was best in Q3?", "empty"),
    ("Which product was best in 2024?", "empty")])
def test_period_guard(question,status):
    assert client.post('/api/plan', json={'question':question}).json()=={"status":status}
