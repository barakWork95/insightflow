"""One paired run. Resume interrupted jobs from the append-only local log."""
import json,time,sys,httpx
from concurrent.futures import ThreadPoolExecutor,as_completed
from evals.suite import cases
from evals.benchmark import ROOT,RATES,planner
log=ROOT/'run100.jsonl'
def run(job):
    case,model,k=job
    prior=cases[case['parent']-1]['expected'] if case['parent'] else None
    q=planner.Question(question=case['question'],context=prior)
    for attempt in range(3):
        start=time.perf_counter()
        try:
            r=planner.request_plan(q,model,planner.api_key())
        except httpx.HTTPError as e:
            return dict(id=case['id'],model=model,round=k,error=type(e).__name__)
        ms=round((time.perf_counter()-start)*1000)
        if r.status_code!=429:break
        if r.json()['error'].get('code')!='rate_limit_exceeded':break
        time.sleep(4*(attempt+1))
    if r.is_error:return dict(id=case['id'],model=model,round=k,error=r.status_code)
    body=r.json()
    try: plan=planner.decode_plan(body).model_dump()
    except (ValueError,TypeError,KeyError):plan=None
    usage=body['usage']
    inp,out=usage['input_tokens'],usage['output_tokens']
    cached=usage.get('input_tokens_details',{}).get('cached_tokens',0)
    a,b,c=RATES[model]
    return dict(id=case['id'],round=k,model=model,version=body['model'],ms=ms,plan=plan,
                input=inp,output=out,cached=cached,usd=((inp-cached)*a+cached*b+out*c)/1e6)
if __name__=='__main__':
    assert sys.argv[1:]==['--live'] and planner.api_key()
    done={(x['id'],x['model'],x['round']) for x in map(json.loads,log.read_text().splitlines())} if log.exists() else set()
    jobs=[(case,m,k) for k in range(1,4) for case in cases for m in list(RATES)[::(-1)**(case['id']+k)] if (case['id'],m,k) not in done]
    with log.open('a') as f, ThreadPoolExecutor(max_workers=6) as pool:
        for offset in range(0,len(jobs),30):
            batch=jobs[offset:offset+30]
            failures=0
            for future in as_completed([pool.submit(run,j) for j in batch]):
                row=future.result()
                if 'error' in row:
                    print(row,flush=True);failures+=1;continue
                print(json.dumps(row),file=f,flush=True)
            print(offset+len(batch),'processed',flush=True)
            if failures>=3:break
