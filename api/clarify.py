"""Ask before guessing a metric. Drafts are editable; only validated plans run."""
import re
from .planner import Plan, Question


def matches(pattern, text):
    return bool(re.search(pattern, text, re.I))


def ambiguous(req: Question):
    q = req.question
    if matches(r"\b(revenue|sales|orders?|aov|income|profit|cost|spend|margin|customers?|volume|churn|refunds?|median|forecast|top \d+|delete|replace|remove|create|update)\b|הכנס|הזמנ|מכיר|רווח|מחיק", q):
        return False
    if matches(r"\b(best|better|strongest|worst|successful|performance|perform|performed|doing|results?|numbers?|winning|winner|leading|weakest|things going|how are we|how did|rank|most popular)\b|ביצועים|הכי טוב|מוביל|הצליח|מצטיין|חזק", q):
        return True
    return not req.context and matches(r"\b(compare|break down|by region|by product|monthly|quarterly|show me|how much)\b|השוו|לפי אזור|לפי מוצר", q)


def draft(req: Question):
    q = req.question
    base = req.context or Plan(status='ok', metric='revenue', period='all', group='total',
                              region='all', product='all')
    plan = base.model_copy(update={'status':'ok'})
    for label, pattern in [('EMEA',r'\bemea\b'),('APAC',r'\bapac\b'),('North America',r'north america|צפון אמריקה'),('all',r'all regions')]:
        if matches(pattern,q):
            plan.region=label
            break
    for label in ['Core','Pro','Enterprise']:
        if matches(r'\b'+label+r'\b',q):
            plan.product=label
            break
    first = matches(r'q1|first quarter|רבעון הראשון',q)
    second = matches(r'q2|second quarter|last quarter|רבעון השני',q)
    if first or second:
        plan.period='compare' if first and second else 'Q1' if first else 'Q2'
    if matches(r'month|חודש',q):
        plan.group='month'
        if plan.period=='compare':plan.period='all'
    elif matches(r'product|מוצר',q):
        plan.group='product'
        plan.product='all'
    elif matches(r'region|אזור',q):
        plan.group='region'
        plan.region='all'
    elif matches(r'quarter|quarterly|רבעו',q) and not (first or second):
        plan.period='compare'
        plan.group='total'
    elif not req.context or matches(r'overall|total',q):
        plan.group='total'
    return dict(status='clarify', draft=plan)


def unavailable(q):
    # Never silently substitute H1 for an explicitly unavailable period.
    if matches(r"\b(?:q[34]|(?:19|20)(?!25)\d\d)\b", q):
        return "empty"
    if matches(r"\b(?:median|refunds?|churn|profit|inventory|forecast|salesperson|delete|drop table|replace|top \d+)\b", q):
        return "unsupported"
    months = re.findall(r"\b(jan|feb|mar|apr|may|jun)(?:uary|ruary|ch|il|e)?\b",q.lower())
    if months and not (months == ["may"] and matches(r"^may (i|we|you) ", q)) and months not in (['jan','mar'],['apr','jun'],['jan','jun'],['jan','feb','mar'],['apr','may','jun']):
        return "unsupported"
    return None
