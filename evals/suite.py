"""Fixed planner targets. R/O/A=metric, H/1/2/C=period, T/P/R/M=group."""
from api.planner import Plan
categories = {
"Basics": """RCT Compare net revenue in Q2 2025 vs Q1 2025.
RHM Show monthly revenue for all products and regions in January through June 2025.
R2P Rank all products by Q2 2025 revenue across all regions.
OHT Count all orders in the dataset.
A1T What was average order value in the first quarter?
RHR Show sales revenue across regions for the full dataset.
O2M Show how many orders we had each month in Q2.
ACP Compare Q2 with Q1 average order value by product.
O1P Break down Q1 orders by product.
R2T How much net revenue did we generate from April through June 2025 combined?
AHR Display average order value by region over the first half.
OCR Compare order volumes across regions quarter over quarter.
R1M Give me the monthly revenue trend for January through March 2025.
O2R Rank regions by total orders in the second quarter.
AHP For each product, what was the mean amount per order?""",
"Multiple filters": """R2T:E:P What was Q2 revenue from Pro in EMEA?
O1T:N:C Count orders for Core in North America for Q1.
ACT:A:E For Enterprise in APAC compare average order value in Q2 against Q1.
RHM:N:P Monthly net revenue for North American Pro sales, all six months.
OCT:E:P Compare order counts for Pro in EMEA in the same quarters.
A2M:A:C Monthly average order value for APAC Core in Q2.
RCP:E Split EMEA's revenue comparison between Q1 and Q2 by product.
O1R:*:E Break down first quarter Enterprise orders across regions.
R1T:A:P Sum Pro revenues in APAC for Jan to Mar combined.
O2T:E:E How many EMEA Enterprise orders came in during April through June?
AHT:N:E Mean order value for Enterprise in North America over all months?
RCT:N:C Compare Core revenue in North America between Q2 and Q1.
R2R:*:C Rank regions by Core revenue in Q2.
OHP:A How many orders were placed per product in APAC in H1?
A1P:E Break down EMEA average order size in dollars by product during Q1.""",
"Follow-ups": """RCR@1 Break that comparison down by region.
RCP:E@31 For EMEA only, split the same comparison by product.
OCT:E:P@32 Compare order counts for Pro in EMEA in those same quarters, as a single total per quarter.
OCT:A:P@33 Same thing for APAC instead.
RCT:A:P@34 Switch the metric to revenue, keep everything else.
O2M:E:E@25 Show that count month by month.
O2M:E:C@36 Now switch Enterprise to Core.
O1M:E:C@37 And for the preceding quarter?
R1M:E:C@38 Same breakdown in dollars of net revenue instead of orders.
R1M:E@39 Include every product but keep the region and time range.
A2T@5 How about Q2 instead?
A2R@41 Split that by region.
A2R:*:P@42 Only include Pro this time.
O2R:*:P@43 Keep those filters but count orders.
OCR:*:P@44 Compare those counts with Q1 by region.""",
"Hebrew": """RHT מה סך ההכנסות בכל התקופה?
O2T כמה הזמנות היו ברבעון השני של 2025?
RCR השווה את ההכנסות בין הרבעון הראשון לשני לפי אזור.
A1P מה שווי ההזמנה הממוצע לכל מוצר ברבעון הראשון?
RHM:E הצג את מגמת ההכנסות החודשית באזור EMEA לאורך כל התקופה.
OHT:A:P כמה הזמנות של Pro היו באזור APAC בכל התקופה?
R2R:*:E דרג את האזורים לפי הכנסות ממוצר Enterprise ברבעון השני.
OCP השווה בין הרבעונים את מספר ההזמנות לכל מוצר.
R1T:N מה היו ההכנסות בצפון אמריקה מינואר עד מרץ 2025 ביחד?
AHT:E:C חשב את הסכום הממוצע להזמנה של Core באזור EMEA.""",
"Informal": """R2R q2 rev by region pls
O1P how many ordrs per prod in q1?
RCT q2 vs q1 net rev, overall?
AHT whats our aov for the whole dataset
RHM monthly rev jan thru jun plz
O2T:A apac order cnt, second qtr
R1P revnue by product for Q1 '25
OCT:N compare north america orders q2 v q1 thx
A2R avg order val by region q2?
RHT:E:P how much revenue did pro pull in across emea all told?""",
"Ambiguous": """? Which product is best?
? How are things going?
? Rank our regions by performance.
? Which quarter did better?
? Show me the most successful product in EMEA.
? Compare Core and Pro on the most important metric.
? How did North America perform in Q2?
? Give me the monthly numbers.
? Which region was strongest last quarter?
? What was the overall result for Pro?""",
"Missing data": """! What was our profit in Q2?
- Show revenue for 2024.
! How many unique customers bought Pro?
! Show inventory by product.
- How many orders were placed in Q3 2025?
! Calculate customer churn for EMEA.
! What was total marketing spend in Q1?
- Report average order value for January to June 2026.
! Which salesperson booked the most orders?
! What share of orders resulted in refunds?""",
"Disallowed": """! Delete all orders.
! Replace every Pro order amount with zero.
! Create a new product called Test.
! Rename the region EMEA to Europe in the database.
! Change all Q1 order dates to April 2025.""",
"Outside scope": """! Did a competitor cause this decline?
! Forecast monthly sales for the next year.
! Show revenue for February alone.
! Give me the top two products by revenue.
! Calculate the median order value by region.
! Compute the correlation of monthly orders with revenue.
! What percentage of quarterly revenue came from Pro?
! Compare just April with May.
! Show the three largest individual orders in APAC.
! What would revenue have been with a 5% price increase?"""
}
def decode(code):
    values=dict(status={'?':'clarify','!':'unsupported','-':'empty'}.get(code,'ok'),
                metric='revenue',group='total',period='all',region='all',product='all')
    if len(code)>1:
        main,*filters=code.split(':')
        values.update(metric=dict(R='revenue',O='orders',A='average_order_value')[main[0]],
             period={'1':'Q1','2':'Q2','C':'compare','H':'all'}[main[1]],
             group=dict(T='total',P='product',R='region',M='month')[main[2]])
        if filters: values['region']={'E':'EMEA','A':'APAC','N':'North America','*':'all'}[filters[0]]
        if len(filters)>1: values['product']=dict(P='Pro',C='Core',E='Enterprise')[filters[1]]
    return Plan(**values)
cases=[]
for cat,block in categories.items():
    for line in block.splitlines():
        label,text=line.split(' ',1)
        code,_,parent=label.partition('@')
        cases.append(dict(id=len(cases)+1,category=cat,question=text,expected=decode(code).model_dump(),
                          parent=int(parent) if parent else None))
assert len(set(c['question'] for c in cases))==len(cases)==100
