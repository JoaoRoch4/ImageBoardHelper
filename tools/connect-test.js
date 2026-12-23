#!/usr/bin/env node
// Development helper, not part of the userscript.
//
// Connecting the script to the app, in a headless Firefox (Playwright): the
// app's page (http://127.x.y.z:port/connect) and its /v1/status are served
// from here by a real server at a real address of the loopback, and the
// board is faked, so no site and no phone are involved. What this can't
// prove is Violentmonkey's part, the header's @include: only that it matches
// the address.
//
//   node tools/connect-test.js

'use strict'
const fs = require('fs')
const http = require('http')
const path = require('path')
const { firefox } = require('playwright')

const SCRIPT = fs.readFileSync(path.join(__dirname, '..', 'image-board-helper.user.js'), 'utf8')
const HOST = '127.4.52.9'

let failed = 0
/** @param {string} name @param {unknown} ok */
function check(name, ok, detail = '') {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

/** @type {string[]} */
const asked = []   // each request the app got, with its bearer
const app = http.createServer((req, res) => {
  const bearer = req.headers.authorization || ''
  asked.push(`${req.method} ${req.url} ${bearer}`)
  if (req.url === '/connect') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end('<!doctype html><html><head><link rel="icon" href="data:,"></head><body><p id="ibh">as served</p></body></html>')
    return
  }
  const ok = bearer === `Bearer ${HOST}:${port()}`
  res.statusCode = ok ? 200 : 401
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(ok ? { ok, app: 'QtMediaPlayer', version: '1.2.3', api: 1 } : { ok, error: 'no' }))
})
const port = () => /** @type {import('net').AddressInfo} */ (app.address()).port

async function main() {
  await new Promise(resolve => app.listen(0, HOST, () => resolve(undefined)))
  const address = `${HOST}:${port()}`
  const include = /** @type {RegExpMatchArray} */ (SCRIPT.match(/^\/\/ @include\s+\/(.+)\/$/m))
  check('the header runs it on the app\'s page alone', new RegExp(include[1]).test(`http://${address}/connect`)
    && !new RegExp(include[1]).test(`http://${address}/v1/status`) && !new RegExp(include[1]).test('http://127.4.5.6.evil.com:80/connect'))

  const browser = await firefox.launch()
  // GM storage is Node's, one for every site, as Violentmonkey's is.
  /** @type {Record<string, unknown>} */
  const gm = { movedIn: true }
  const context = await browser.newContext({ locale: 'en-US' })
  await context.exposeFunction('gmSet', (/** @type {string} */ k, /** @type {unknown} */ v) => { gm[k] = v })
  await context.exposeFunction('gmFetch', async (/** @type {string} */ url, /** @type {Record<string, string>} */ headers) => {
    const r = await fetch(url, { headers })
    return { status: r.status, responseText: await r.text() }
  })
  await context.route('https://rule34.xxx/**', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head></head><body><div class="image-list"></div></body></html>' }))
  /** @param {string} url @param {boolean} [accept] what the question gets */
  const open = async (url, accept) => {
    const page = await context.newPage()
    /** @type {string[]} */
    const questions = []
    page.on('pageerror', e => console.log('page error:', e.message))
    page.on('dialog', d => { questions.push(d.message()); if (accept) d.accept(); else d.dismiss() })
    await page.addInitScript({ content: `if (window.top === window) {
      const gm = ${JSON.stringify(gm)}
      window.GM_getValue = (k, d) => k in gm ? gm[k] : d
      window.GM_setValue = (k, v) => { gm[k] = v; window.gmSet(k, v) }
      window.GM_xmlhttpRequest = d => { window.gmFetch(d.url, d.headers || {}).then(d.onload, d.onerror) }
      window.unsafeWindow = window;
      ${SCRIPT}
    }` })
    await page.goto(url)
    return { page, questions }
  }
  /** @param {import('playwright').Page} page */
  const says = page => page.locator('#ibh').textContent()
  /** @param {import('playwright').Page} page */
  const bridgeOn = page => page.evaluate(() => window.__ibh.cfg.appBridge)

  try {
    const before = await open('https://rule34.xxx/index.php?page=post&s=list')
    check('off until connected', await bridgeOn(before.page) === false)
    await before.page.close()

    const no = await open(`http://${address}/connect`, false)
    await no.page.waitForFunction(() => document.getElementById('ibh')?.textContent?.startsWith('Not connected'))
    check('a new address is asked about', no.questions.length === 1 && no.questions[0].includes(address), no.questions[0])
    check('refused, nothing is kept nor sent', !gm.appAddress && !asked.some(a => a.includes('Bearer')), String(await says(no.page)))
    check('nothing of a board on the app\'s page', await no.page.evaluate(() => !window.__ibh && document.body.children.length === 1))
    await no.page.close()

    const yes = await open(`http://${address}/connect`, true)
    await yes.page.waitForFunction(() => document.getElementById('ibh')?.textContent?.startsWith('Connected'))
    check('accepted, the address is kept', gm.appAddress === address, String(gm.appAddress))
    await yes.page.close()

    const again = await open(`http://${address}/connect`, false)
    await again.page.waitForFunction(() => document.getElementById('ibh')?.textContent?.startsWith('Connected'))
    check('the same address isn\'t asked about', again.questions.length === 0)
    await again.page.close()

    const site = await open('https://rule34.xxx/index.php?page=post&s=list')
    check('the site switches the server on', await bridgeOn(site.page) === true)
    await site.page.evaluate(() => window.__ibh.set('appBridge', false))
    await site.page.close()
    const later = await open('https://rule34.xxx/index.php?page=post&s=list')
    check('switched off by hand it stays off', await bridgeOn(later.page) === false)
    await later.page.close()
  } catch (e) {
    check('ran to the end', false, e instanceof Error ? e.message.split('\n')[0] : String(e))
  } finally {
    await browser.close()
    app.close()
    console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed')
    process.exitCode = failed ? 1 : 0
  }
}

main()
