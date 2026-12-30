from fastapi.testclient import TestClient
from api.main import app

client = TestClient(app)

def test_dataset():
    assert client.get('/health').json()==dict(rows=3024,unique=3024,net_cents=53717600)

def test_regional_totals():
    rows = client.post('/api/analyze',json={'template_id':'regions'}).json()['rows']
    assert [sum(r[i] for r in rows) for i in (1,2)] == [27696900,26020700]
    assert rows[1]==['EMEA',9306100,7589000]

def test_follow_up():
    for kind, expected in [('products',['Pro',2682000,804600]),('pro_orders',['EMEA',180,54])]:
        assert expected in client.post('/api/analyze',json={'template_id':kind}).json()['rows']

def test_unknown_plan():
    assert client.post('/api/analyze',json={'template_id':'other'}).status_code==422


def test_offline_examples_match_duckdb():
    import json
    from pathlib import Path
    from api.snapshots import snapshots
    saved = json.loads((Path(__file__).parents[1]/"web/app/guided.json").read_text())
    assert saved == json.loads(json.dumps(snapshots()))
