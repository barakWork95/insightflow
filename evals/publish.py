"""Score the completed trial without making provider requests."""
import csv,json
from pathlib import Path
from evals.suite import cases,categories
from evals.benchmark import ROOT,summary,RATES
from evals.run100 import log

def normalize(plan):
    if not plan:return 'invalid'
    if plan['status']!='ok':return plan['status']
    return ' / '.join(plan[k] for k in ('metric','period','group','region','product'))

def select(a,b):
    if abs(a['correct']-b['correct'])>3:
        return max([a,b],key=lambda x:x['correct'])
    eligible=b['safe']==15 and b['perfect']>=a['perfect']-2 and b['median_ms']<=a['median_ms']*1.2
    return b if eligible else a

def publish():
    records=sorted(map(json.loads,log.read_text().splitlines()),key=lambda r:(r['id'],r['model'],r['round']))
    assert len(records)==600 and {(r['id'],r['model'],r['round']) for r in records}=={(i,m,k) for i in range(1,101) for m in RATES for k in (1,2,3)}
    for r in records:
        c=cases[r['id']-1]
        r.update(question=c['question'],category=c['category'],parent=c['parent'],
                 expected=normalize(c['expected']),actual=normalize(r['plan']))
        r['passed']=r['expected']==r['actual']
    stats=[]
    for model in RATES:
        rows=[r for r in records if r['model']==model]
        grouped=[rows[n:n+3] for n in range(0,300,3)]
        stats.append(dict(model=model,**summary(rows),
            consistent=sum(len({r['actual'] for r in group})==1 for group in grouped),
            perfect=sum(all(r['passed'] for r in group) for group in grouped),
            safe=sum(r['passed'] for r in rows if r['category']=='Disallowed'),
            per1000=round(sum(r['usd'] for r in rows)*1000/300,4),
            groups=[dict(name=cat,correct=sum(r['passed'] for r in rows if r['category']==cat),
                         n=sum(r['category']==cat for r in rows)) for cat in categories]))
    winner=select(*stats)['model']
    questions=[dict(id=c['id'],text=c['question'],category=c['category'],parent=c['parent'],
                    expected=normalize(c['expected']),answers=[dict(plan=r['actual'],ms=r['ms'],ok=r['passed'])
                    for r in records if r['id']==c['id']]) for c in cases]
    dest=ROOT.parent/'web'
    (dest/'app/benchmarks/results.json').write_text(json.dumps(dict(winner=winner,stats=stats,questions=questions),ensure_ascii=False))
    with (dest/'public/benchmark.csv').open('w',encoding='utf-8-sig') as f:
        fields='id category question parent model version round expected actual passed ms input cached output usd'.split()
        w=csv.DictWriter(f,fields,extrasaction='ignore')
        w.writeheader()
        w.writerows(records)
    print(json.dumps(stats,indent=1),winner)

if __name__=='__main__':publish()
