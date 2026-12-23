const {chromium} = require('playwright')
const assert = require('node:assert/strict')

async function test(){
  const b = await chromium.launch({executablePath:process.env.CHROME_BIN || undefined,args:['--no-sandbox']})
  try {
    const p = await b.newPage({viewport:{width:390,height:844}})
    const errors = []
    p.on('pageerror', e=>errors.push(e.message))
    p.setDefaultTimeout(6000)
    let rows = [{id:'first', author:'Piper',createdAt:'2026-12-23T19:00:00Z',text:'Well, I will think about it. I’ll buy it.'}]
    let failed = false
    await p.route('https://raw.githubusercontent.com/**',async route=>{
      const index = route.request().url().includes('index.json')
      if (failed) return route.abort()
      const dates = [{date:'2026-12-23',updated:'2026-12-23T19:0'+rows.length+':00Z',count:rows.length}]
      await route.fulfill({json:index ? dates : rows,headers:{'Access-Control-Allow-Origin':'*'}})
    })
    await p.goto(process.env.BOARD_URL || 'http://127.0.0.1:8078/')
    const original=p.locator('.card').filter({hasText:'Piper'})
    await original.locator('input').check()
    await original.locator('.message').click()
    assert.equal(await original.locator('.context mark').count(),2)
    rows.unshift({id:'second',author:'Sky',createdAt:'2026-12-23T19:01:00Z',text:'I’ll use <b>markup</b> as text.'})
    await p.locator('#refresh').click()
    await p.locator('.card').nth(1).waitFor()
    assert.equal(await p.locator('.card .author').first().textContent(),'Sky')
    assert.equal(await p.locator('.quote b').count(),0)
    assert(await original.locator('input').isChecked())
    assert(await original.locator('.context').isVisible())
    assert.equal(await p.locator('.card').count(),2)
    failed = true
    await p.locator('#refresh').click()
    await p.locator('#warning').waitFor()
    assert.equal(await p.locator('.card').count(),2)
    failed=false
    rows.shift()
    await p.locator('#refresh').click()
    await p.locator('#warning').waitFor({state:'hidden'})
    assert.equal(await p.locator('.card').count(),1)
    assert(await original.locator('input').isChecked())
    assert.deepEqual(errors,[])
    console.log('PASS refresh with new and removed messages, persistence, expanded context, plain text, outage recovery')
  } finally {await b.close()}
}
test().catch(error=>{console.error(error); process.exitCode=1})
