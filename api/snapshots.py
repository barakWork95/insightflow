"""Regenerate guided results from the synthetic data with python -m api.snapshots."""
from pathlib import Path
import json
from .main import Request, analyze

def snapshots():
    return [analyze(Request(template_id=k)) for k in ('regions','products','orders','pro_orders')]

if __name__ == '__main__':
    target = Path(__file__).parents[1] / 'web/app/guided.json'
    target.write_text(json.dumps(snapshots(), indent=2)+'\n')
