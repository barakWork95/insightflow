const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined})
 try{
 const p=await b.newPage({viewport:{width:1440,height:970}})
 p.setDefaultTimeout(3500)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('http://127.0.0.1:3000')
 const [q]=await Promise.all([p.waitForEvent('popup'),p.click('.benchLink')])
 q.setDefaultTimeout(4500)
 await q.waitForLoadState('networkidle')
 assert.equal(await q.locator('#drill details').count(),100)
 if(process.env.SHOTS)await q.screenshot({path:process.env.SHOTS+'/benchscreen.png'})
 const [dl]=await Promise.all([q.waitForEvent('download'),q.click('[download]')])
 assert.equal(require('fs').readFileSync(await dl.path(),'utf8').trim().split('\n').length,601)
 await q.locator('.grow').nth(3).click()
 assert.equal(await q.locator('#drill details').count(),10)
 await q.check('input[type=checkbox]')
 assert.equal(await q.locator('#drill details').count(),2)
 await q.locator('#drill summary').first().click()
 assert.equal(await q.locator('details[open] .attempt').count(),6)
 await q.setViewportSize({width:390,height:844})
 console.log('Mobile width',await q.evaluate(()=>document.body.scrollWidth))
 assert.deepEqual(errors,[])
 console.log('PASS')
 }finally{await b.close()}
})()
