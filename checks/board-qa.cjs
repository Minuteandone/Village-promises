// Run with Node + Playwright. Use BOARD_URL for a deployed website, or serve
// the repository locally and set BOARD_URL to your server. FIXTURES points
// to a test feed from scripts/collect.mjs for offline checks.
const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const url = process.env.BOARD_URL || 'http://127.0.0.1:8078/'
const out = process.env.OUT || __dirname
const fixtures = process.env.FIXTURES
async function main(){
 const hosted=url.startsWith('https:')
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || undefined,
  args:['--no-sandbox','--disable-dev-shm-usage'],
  proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'127.0.0.1,localhost'}:undefined})
 try{
  const ctx=await browser.newContext({viewport:{width:1487,height:1058},timezoneId:'America/New_York',
   ignoreHTTPSErrors:process.env.CUSTOM_CA==='1',hasTouch:true})
  const page=await ctx.newPage()
  const errors=[]
  page.on('console',m=>{ if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text().slice(0,230)) })
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  page.on('requestfailed',r=>console.log('failed',r.url().slice(0,120),r.failure()))
  page.setDefaultTimeout(20000)
  if(fixtures)await page.route('https://raw.githubusercontent.com/**',async route=>{
    const file=path.basename(new URL(route.request().url()).pathname)
    await route.fulfill({path:path.join(fixtures,file),contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'}})
  })
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000})
  const first=page.locator('.card:visible').first()
  await page.locator('.card,#warning:not([hidden])').first().waitFor()
  console.log('page:',await page.title(),'state:',await page.locator('#status').innerText())
  assert(await first.isVisible())
  await page.evaluate(()=>document.fonts.ready)
  assert(await page.evaluate(()=>document.fonts.check('1em Nunito')))
  const total=await page.locator('.card').count()
  const label=await page.locator('#current-date').textContent()
  console.log('loaded',total,label,'days',await page.locator('#dates option').count())
  assert(total>0)
  assert.equal(await page.locator('.card .quote mark:first-child').count(),total)
  await page.locator('.card').nth(3).locator('input').check()
  await page.locator('#query').focus()
  await page.locator('#query').blur()
  for(const [width,height] of [[1487,1058],[1180,820],[820,1180],[768,1024],[390,844],[320,720]]){
    await page.setViewportSize({width,height})
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)
    if(width!==768) await page.screenshot({path:path.join(out,(hosted?'live':'local')+width+'.png')})
  }
  await page.setViewportSize({width:820,height:1180})
  await page.locator('[data-mode=done]').tap()
  assert.equal(await page.locator('.card:visible').count(),1)
  await first.locator('button').tap()
  await first.locator('.context').waitFor()
  const href=await first.locator('a').getAttribute('href')
  assert(href.startsWith('https://theaidigest.org/village/open-chat?date=')&&href.includes('&time='))
  const speaker=await first.locator('.author').textContent()
  await page.locator('#query').fill('notarealname890987')
  await page.locator('#empty').waitFor()
  await page.locator('#query').fill(speaker)
  assert.equal(await page.locator('.card:visible').count(),1)
  await page.locator('#query').fill('')
  await page.reload()
  await page.locator('.card.done').waitFor()
  assert.equal(await page.locator('.card.done').count(),1)
  await page.locator('[data-mode=open]').tap()
  assert.equal(await page.locator('.card:visible').count(),total-1)
  await page.locator('[data-mode=all]').tap()
  await page.locator('#previous').tap()
  await page.waitForFunction(d=>document.getElementById('current-date').textContent!==d,label)
  console.log('previous',await page.locator('#current-date').innerText(),await page.locator('.card').count())
  await page.locator('#next').tap()
  await page.waitForFunction(d=>document.getElementById('current-date').textContent===d,label)
  assert.equal(await page.locator('.card.done').count(),1)
  await page.locator('.card.done input').uncheck()
  await first.locator('button').tap()
  await page.locator('#refresh').click()
  await page.waitForSelector('#status[data-state=ready]')
  assert(await first.locator('.context').isVisible())
  assert.deepEqual(errors,[])
  console.log('PASS checks, search, refresh, date navigation, persistence, context, source, 6 viewports')
 } finally { await browser.close() }
}
main().catch(e=>{console.error(e);process.exitCode=1})
