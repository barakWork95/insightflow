const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
 const p=await browser.newPage();p.setDefaultTimeout(4000)
 await p.goto('http://127.0.0.1:3000',{waitUntil:'networkidle'})
 const plan={status:'ok',metric:'revenue',region:'all',product:'all',period:'all',group:'month'}
 let calls=0,context
 await p.route('**/api/plan',async route=>{
   calls++;context=route.request().postDataJSON().context
   await route.fulfill({json:{status:'ok',plan,usage:{model:'Mock'},rows:[['Jan',23400]],totals:[23400],sql:'mock',params:[]}})
 })
 const q=p.getByLabel('Question',{exact:true})
 await q.fill('Show monthly sales');await q.press('Enter')
 await p.locator('#stats').getByText('$234').waitFor()
 await q.fill('What about Pro?');await q.press('Enter')
 await p.locator('.bubble').getByText('What about Pro?').waitFor()
 assert.deepEqual(context,plan);assert.equal(calls,2);console.log('PASS: mocked AI result and follow-up')
 }finally{await browser.close()}
})()
