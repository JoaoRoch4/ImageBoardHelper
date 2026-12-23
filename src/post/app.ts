import { SITE } from '../core/site'
import { CFG } from '../core/config'
import { t } from '../core/i18n'
import { dbg, info, tapLog, type LogEntry } from '../core/log'
import { flash, modal } from '../modal/modal'
import { GM_STORE } from '../storage/storage'
import { GM_XHR, notice, portableUrl } from './download'
import { mmss } from '../modal/player'
import { loadModalOriginal, postId } from '../modal/media'
import { postInfo, type PostPage } from './post'
import { el } from '../panel/panel'
import { apiKey } from '../thumbs/marks'
import { cookieValues, redact } from '../core/redact'
import { parseAppAddress } from './app-address'

// The app buttons hand the user's own QtMediaPlayer app
// (com.example.qtmediaplayer) the video's link, as an intent link to the
// app's filter for http(s) videos (ACTION_VIEW, BROWSABLE: Firefox opens
// it). The app's extra MODE says what to do with it: play (▶ Media Player:
// its FFmpeg plays what the hardware decoder can't, on the CPU), download
// (⬇ App: its yt-dlp, into the phone's Download folder, in the background)
// or reduce (⚡ 1080p: download, then convert with the app's own
// VideoReducer engine, which reads local files only). An app without MODE
// plays the link whatever it says. An intent cannot carry the site as
// Referer, which rule34's fast host (api-cdn) wants, so the app gets the
// origin host: slower, open to anyone. The title and position ride along.
const APP = 'com.example.qtmediaplayer'
// The intent's type: the app takes the pictures it shows by their own
// (its manifest lists them); anything else goes as a video.
const INTENT_TYPES: Record<string, string> = { gif: 'image/gif', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif' }
function intentType(url: URL) {
  const ext = (url.pathname.split('.').pop() || '').toLowerCase()
  return INTENT_TYPES[ext] || 'video/*'
}

export async function sendToApp(mode: 'play' | 'download' | 'reduce') {
  const picture = !modal.image.hidden
  // A picture on its sample: the app should keep the original, so fetch it
  // first (the viewer swaps it in) and send it on the next tap. When there
  // is none to fetch, the sample goes.
  if (picture && modal.isSample) {
    const pending = modal.origPending
    loadModalOriginal()
    if (pending || modal.origPending) { flash(t('origLoading')); return }
  }
  const playing = modal.fileUrl || (picture ? '' : modal.video.currentSrc)
  if (!playing) { flash(t('dlWait')); return }
  const title = `${SITE.split('.')[0]} ${postId(modal.link)}`
  // The app's server first (appBridge), within the tap's activation (the
  // timeout is short), so the intent link below still opens if it fails.
  if (mode !== 'play' && await appDownload(playing, mode === 'reduce', title)) return
  const u = new URL(portableUrl(playing))
  const ms = picture ? 0 : Math.round((modal.video.currentTime || 0) * 1000)
  if (mode === 'play') modal.video.pause()
  const extras = [
    `S.${APP}.extra.MODE=${mode}`,
    `S.android.intent.extra.TITLE=${encodeURIComponent(title)}`,
    `l.position=${ms}`,
  ]
  // A download names its post, as the server's post does (the app keeps its
  // tags with the file; the intent carries no tags, so the app asks
  // gallery-dl for them).
  if (mode !== 'play') {
    extras.push(
      `S.${APP}.extra.POST_URL=${encodeURIComponent(modal.link.href)}`,
      `S.${APP}.extra.POST_SITE=${encodeURIComponent(SITE)}`,
      `S.${APP}.extra.POST_ID=${encodeURIComponent(postId(modal.link))}`,
    )
  }
  info(`external player: post ${postId(modal.link)} sent to QtMediaPlayer to ${mode}${mode === 'play' ? ` at ${mmss(ms / 1000)}` : ''}`)
  el('a', { href: `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.slice(0, -1)};type=${intentType(u)};package=${APP};${extras.join(';')};end` }).click()
}

// ── The app's server (appBridge) ──
// ⬇ App and ⚡ 1080p through the app's own HTTP server on the phone, the
// contract in types/qtmediaplayer.d.ts: the download takes the file from
// the site's fast host with the site as Referer, which an intent can't
// send, and its progress shows here. Off by default: the script needs
// nothing outside the site. Android freezes the app in the background, so
// the timeout is short and the intent link stays behind it. The app draws
// the server's address, 127.x.y.z:port, and the user types it here (since
// 2.11.0; a fixed port and a token before). It is the secret too, sent back
// as the bearer, so it is kept with GM_setValue only: storeGet/storeSet fall
// back to the site's IndexedDB, and IBH_CFG has copies in the site's
// storage, all readable by the site's scripts.
const APP_TIMEOUT_MS = 1500
const APP_POLL_MS = 2000
const APP_POLL_MISSES = 30   // a minute without an answer ends the following
const appAddress = () => (GM_STORE ? parseAppAddress(String(GM_getValue('appAddress', '') || '')) : '')
// The user wants downloads to go through the app's server: on, with an address.
export const appWanted = () => !!CFG.appBridge && !!appAddress()
function setAppAddress(value: string) { if (GM_STORE) GM_setValue('appAddress', parseAppAddress(value) || value.trim()) }

// One request to the app: { ok, status, json } or { ok: false, stage, error },
// where stage is 'address' (none, or refused: 401) or 'app' (not answering, or
// its own error).
function appCall(method: 'GET' | 'POST', route: string, body?: AppDownloadRequest | AppLoginRequest | AppLogRequest | AppPostsRequest | AppKnownRequest | AppCancelRequest, timeout = APP_TIMEOUT_MS): Promise<{ ok: boolean, status: number, json: any, stage?: string, error?: string }> {
  return new Promise(resolve => {
    const down = () => resolve({ ok: false, status: 0, json: null, stage: 'app', error: 'not answering' })
    if (!GM_XHR) { down(); return }
    const address = appAddress()
    if (!address) { resolve({ ok: false, status: 0, json: null, stage: 'address', error: 'no address' }); return }
    GM_xmlhttpRequest({
      method,
      url: `http://${address}/${route}`,
      timeout,
      headers: { Authorization: `Bearer ${address}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      data: body ? JSON.stringify(body) : undefined,
      onload: res => {
        let json = null
        try { json = JSON.parse(res.responseText) } catch (e) { /* not JSON */ }
        if (res.status === 401) resolve({ ok: false, status: 401, json, stage: 'address', error: 'wrong address' })
        else if (res.status >= 200 && res.status < 300 && json && json.ok) resolve({ ok: true, status: res.status, json })
        else resolve({ ok: false, status: res.status, json, stage: 'app', error: (json && json.error) || `HTTP ${res.status}` })
      },
      onerror: down,
      ontimeout: down,
    })
  })
}

// The panel's address field and the app's status (asked each time the panel
// is built or opened).
let appStatusRow: HTMLDivElement | null = null
export function appControls() {
  const field = el('input', { class: 'apptoken', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: t(GM_STORE ? 'appAddressHint' : 'appNoStore') })
  field.disabled = !GM_STORE
  field.value = GM_STORE ? String(GM_getValue('appAddress', '') || '') : ''
  field.addEventListener('change', () => { setAppAddress(field.value); field.value = appAddress() || field.value; refreshAppStatus() })
  appStatusRow = el('div', { class: 'lbl appstatus', text: '…' })
  refreshAppStatus()
  return el('div', { class: 'lang' }, [el('div', { class: 'lbl', text: t('appAddress') }), field, appStatusRow])
}

export async function refreshAppStatus() {
  const row = appStatusRow
  if (!row || !CFG.appBridge) return
  if (!GM_STORE) { row.textContent = t('appNoStore'); return }
  const r = await appCall('GET', 'v1/status')
  const status = (r.ok ? r.json : null) as AppStatus
  row.textContent = status ? `${t('appOk')} · ${status.version}` : t(r.stage === 'address' ? 'appBadAddress' : 'appDown')
  if (status) dbg(`app server: ${status.app} ${status.version}, api ${status.api}`)
  else if (!r.ok) info(`app server: ${r.stage} ${r.error}`)
  if (status) appLogin()
}

// The board login the app keeps for its own requests to the site
// (POST /v1/login): rule34's API key and the page's cookies (the HttpOnly
// ones the script can't read stay out). Once per page, when the app answers:
// the app's gallery-dl and its tags' API then work without the page.
let loginSent = false
export async function appLogin() {
  if (loginSent || !CFG.appBridge || !appAddress() || SITE !== 'rule34.xxx') return
  const body: AppLoginRequest = { site: SITE }
  const key = apiKey()
  if (key) body.apiKey = key
  if (document.cookie) body.cookie = document.cookie
  if (!body.apiKey && !body.cookie) return
  loginSent = true
  const r = await appCall('POST', 'v1/login', body)
  if (!r.ok) { loginSent = false; info(`app server: login ${r.stage} ${r.error}`); return }
  const saved = r.json as AppLoginSaved
  info(`app server: the app kept ${[saved.apiKey && 'the API key', saved.cookie && 'the cookie'].filter(Boolean).join(' and ') || 'nothing new'} of ${SITE}`)
}

// The post page's facts as the app's contract has them (AppPost): its tags
// by kind (a kind the contract doesn't name is general), the rating and the
// source from its statistics. Without the page, only where the post is:
// the app then asks gallery-dl for the tags.
const TAG_KINDS = ['artist', 'character', 'copyright', 'metadata', 'general'] as const
export function appPost(link: HTMLAnchorElement, page: PostPage | null): AppPost {
  const post: AppPost = { url: link.href, site: location.host, id: postId(link) }
  if (!page || !page.tags.length) return post
  const tags: AppPostTags = { artist: [], character: [], copyright: [], metadata: [], general: [] }
  for (const tag of page.tags) {
    const kind = (TAG_KINDS as readonly string[]).includes(tag.type) ? tag.type as keyof AppPostTags : 'general'
    tags[kind].push(tag.name)
  }
  post.tags = tags
  const rating = page.stats.map(st => st.text.match(/^Rating:\s*(\S+)/i)).find(Boolean)
  if (rating) post.rating = rating[1]
  const source = page.stats.find(st => /^Source:/i.test(st.text) && st.href)
  if (source && source.href) post.source = source.href
  return post
}

// How long the tap waits for a post page not read yet: the intent link
// behind the server must still open within the tap's activation.
const PAGE_WAIT_MS = 300

// ⬇ App or ⚡ 1080p by the app's server; false when it can't take it, and
// the caller sends the intent link instead.
async function appDownload(fileUrl: string, reduce: boolean, title: string) {
  if (!appWanted()) return false
  await appLogin()
  const post = postId(modal.link)
  // The modal fetched the page when it opened: usually there already.
  const page = await Promise.race([postInfo(post), new Promise<null>(resolve => setTimeout(() => resolve(null), PAGE_WAIT_MS))])
  const id = await queueInApp(modal.link, fileUrl, reduce, title, page)
  if (id === null) { info(`app server: post ${post} goes by the intent link`); return false }
  flash(t(reduce ? 'appReduceQueued' : 'appQueued'))
  followAppDownload(id, post)
  return true
}

// One post into the app's download queue (POST /v1/download): its id
// there, or null when the app didn't take it.
async function queueInApp(link: HTMLAnchorElement, fileUrl: string, reduce: boolean, title: string, page: PostPage | null) {
  const post = postId(link)
  const body: AppDownloadRequest = { url: fileUrl, referer: `${location.origin}/`, title, reduce, post: appPost(link, page) }
  dbg(`app server: post ${post} sent ${body.post?.tags ? 'with its tags' : 'without tags (the app asks gallery-dl)'}`)
  const r = await appCall('POST', 'v1/download', body)
  if (!r.ok) { info(`app server: ${r.stage} ${r.error}; post ${post} not queued`); return null }
  const queued = r.json as AppDownloadQueued
  info(`app server: post ${post} queued as download ${queued.id}${reduce ? ', to convert' : ''}`)
  return queued.id
}

// Whether the app's server answers now (a page download asks once, before
// sending every post to it).
export async function appUp() {
  if (!appWanted()) return false
  const r = await appCall('GET', 'v1/status')
  if (!r.ok) info(`app server: ${r.stage} ${r.error}`)
  return r.ok
}

/**
 * A card's post into the app's queue (a thumbnail's ⬇, the page download),
 * with its page read whole first: no tap is waiting, so the tags always go.
 * Its id there, or null when the app didn't take it.
 * @param fileUrl   the post's file, as the card's ⬇ found it
 */
export async function appTake(link: HTMLAnchorElement, fileUrl: string, page: PostPage | null) {
  await appLogin()
  return queueInApp(link, fileUrl, false, `${SITE.split('.')[0]} ${postId(link)}`, page)
}

// ── A whole page at once (POST /v1/posts) ──
// The page download hands the app every post in one request, without
// reading their pages: the app finds each file and its tags itself
// (rule34's API with the key from /v1/login, else gallery-dl) and downloads
// them from its own queue, as many at once as it does (the user,
// 2026-12-16: "Seria melhor o app guardar todos os links e baixar por conta
// própria do que esperar um por um"). A file the page already found goes
// along, so the app needn't look for it. An older app answers 404: then,
// until the next load, the posts go one by one through /v1/download.
const APP_POSTS_BATCH = 200          // posts per request (the contract's most)
const APP_POSTS_TIMEOUT_MS = 10000   // the app writes its queue before it answers
let appPostsGone = false

/**
 * Posts into the app's queue at once. Their download ids, in order: 0 for
 * a post the app refused, and fewer when a later request failed (the rest
 * weren't queued); null when the app has no such route or took none.
 * @param items   each card with the file the page already found, or null
 */
export async function appTakeMany(items: { link: HTMLAnchorElement, url: string | null }[]): Promise<number[] | null> {
  if (appPostsGone || !items.length) return null
  await appLogin()
  const referer = `${location.origin}/`
  const ids: number[] = []
  for (let at = 0; at < items.length; at += APP_POSTS_BATCH) {
    const posts: AppQueuedPost[] = items.slice(at, at + APP_POSTS_BATCH).map(({ link, url }) => (url ? { post: appPost(link, null), url, referer } : { post: appPost(link, null), referer }))
    const r = await appCall('POST', 'v1/posts', { posts }, APP_POSTS_TIMEOUT_MS)
    if (r.status === 404) {
      appPostsGone = true
      info('app server: the app has no /v1/posts (an older app); posts go one by one')
      return ids.length ? ids : null
    }
    if (!r.ok) {
      info(`app server: ${r.stage} ${r.error}; ${ids.length} of ${items.length} posts queued at once`)
      return ids.length ? ids : null
    }
    const queued = (r.json as AppPostsQueued).ids
    ids.push(...queued.slice(0, posts.length))
    if (queued.length < posts.length) return ids   // the app took fewer: the rest go one by one
  }
  return ids
}

// ── What the app has, and stopping what it was sent ──
// The page asks the app which of its posts it already has (POST
// /v1/known), so a page download skips them and each card shows it (the
// user, 2026-12-16: "faz o script consultar com o app o que já foi baixado.
// Porque ele está mandando o download repetido e que também não aparece na
// página"), and the page download's ⏹ stops in the app what it sent there
// (POST /v1/cancel: "conserta o parar que não funciona"). An older app
// answers 404: then neither is asked again until the next load.
const APP_KNOWN_BATCH = 500   // posts or ids per request (the contract's most)
// Each post's file md5, when its card showed it (boardMd5): sent with its
// key, so the app knows the file kept under any post.
const postMd5s = new Map<string, string>()
let appKnownGone = false

/**
 * Remembers a post's file md5 for the next /v1/known.
 * @param post  the post's id on this site
 * @param md5   the board's md5, or '' when the card didn't show it
 */
export function rememberMd5(post: string, md5: string) {
  if (md5) postMd5s.set(post, md5)
}
let appCancelGone = false

/**
 * What the app has of each post on this site, in order, or null when it
 * can't say (not wanted, not answering, an older app).
 * @param posts   post ids on this page's site
 */
export async function appKnown(posts: string[]): Promise<AppPostKnown[] | null> {
  if (appKnownGone || !appWanted() || !posts.length) return null
  const known: AppPostKnown[] = []
  for (let at = 0; at < posts.length; at += APP_KNOWN_BATCH) {
    const keys: AppPostKey[] = posts.slice(at, at + APP_KNOWN_BATCH).map(id => {
      const md5 = postMd5s.get(id)
      return md5 ? { site: location.host, id, md5 } : { site: location.host, id }
    })
    const r = await appCall('POST', 'v1/known', { posts: keys })
    if (r.status === 404) {
      appKnownGone = true
      info('app server: the app has no /v1/known (an older app); it is not asked what it already has')
      return null
    }
    if (!r.ok) { dbg(`app server: known ${r.stage} ${r.error}`); return null }
    const got = (r.json as AppKnownPosts).known
    // A short or odd answer says nothing about the posts it left out.
    for (let i = 0; i < keys.length; i++) known.push(got[i] === 'saved' || got[i] === 'queued' || got[i] === 'failed' ? got[i] as AppPostKnown : 'none')
  }
  return known
}

// Whether the app can be asked what it has (false after its 404).
export const appKnows = () => !appKnownGone && appWanted()

/**
 * Stops the app's downloads by their ids: how many it stopped, or null
 * when it can't (an older app, not answering).
 */
export async function appCancel(ids: number[]): Promise<number | null> {
  if (appCancelGone || !ids.length) return null
  let cancelled = 0
  for (let at = 0; at < ids.length; at += APP_KNOWN_BATCH) {
    const r = await appCall('POST', 'v1/cancel', { ids: ids.slice(at, at + APP_KNOWN_BATCH) })
    if (r.status === 404) {
      appCancelGone = true
      info('app server: the app has no /v1/cancel (an older app); what it was sent goes on')
      return null
    }
    if (!r.ok) { info(`app server: cancel ${r.stage} ${r.error}`); return null }
    cancelled += (r.json as AppCancelled).cancelled
  }
  return cancelled
}

// Asks the app how a download goes until it (and its conversion) ends,
// and says so on the page. The app answers while it downloads or converts
// (a foreground service keeps it awake), so misses mean it went away.
// onEnd hears once how the download itself ended (a card's ⬇ shows it):
// saved, or not (failed, cancelled, lost); a conversion after it doesn't count.
export function followAppDownload(id: number, post: string, onEnd?: (saved: boolean) => void) {
  let misses = 0
  let said = ''
  let ended = false
  const end = (saved: boolean) => { if (!ended) { ended = true; onEnd?.(saved) } }
  // notice: a card's download goes on with the viewer closed.
  const say = (key: 'appFailed' | 'appSaved' | 'appFits' | 'appConverted' | 'appConverting', line: string) => { if (said === key) return; said = key; notice(t(key)); info(`app server: post ${post} ${line}`) }
  const tick = async () => {
    const r = await appCall('GET', `v1/download/${id}`)
    if (!r.ok) {
      if (r.status === 404 || ++misses > APP_POLL_MISSES) { info(`app server: lost download ${id} of post ${post} (${r.error})`); end(false); return }
      setTimeout(tick, APP_POLL_MS)
      return
    }
    misses = 0
    const s = r.json as AppDownloadState
    if (s.status === 'failed' || s.status === 'cancelled') { end(false); say('appFailed', `download ${s.status}${s.error ? ` — ${s.error}` : ''}`); return }
    if (s.status !== 'done') { setTimeout(tick, APP_POLL_MS); return }
    end(true)
    const c = s.reduce
    if (!c) { say('appSaved', `saved as ${s.file}`); return }
    if (c.status === 'fits') { say('appFits', `saved as ${s.file}, within the decoder`); return }
    if (c.status === 'done') { say('appConverted', 'converted to 1080p'); return }
    if (c.status === 'failed' || c.status === 'cancelled') { say('appFailed', `conversion ${c.status}`); return }
    if (c.status === 'running') say('appConverting', 'converting')
    setTimeout(tick, APP_POLL_MS)
  }
  setTimeout(tick, APP_POLL_MS)
}

// ── The script's log in the app's log (appLog, POST /v1/log) ──
// Every line the script logs, so the app's log window shows both sides of
// a download in one place (the user, 2026-12-16: "melhora o log do script
// e manda pro owlview"; the app's side is part 8 of its log window's
// design, "O log do script no app"). Only the lines the app hasn't had, at
// most APP_LOG_BATCH a request: APP_LOG_MS after the first line waiting,
// at once for a warning or an error, and when the tab hides. While the app
// doesn't answer they wait (the oldest dropped past APP_LOG_MAX); an app
// without the route answers 404, and nothing more goes until the next
// load. Each line passes redact() first: never the token, a cookie or the
// API key. A send logs only a change (the first batch kept, the app gone
// or back): a line per send would beget the next send.
const APP_LOG_MS = 3000          // the first line waiting goes this long after it
const APP_LOG_RETRY_MS = 15000   // after the app didn't answer
const APP_LOG_MAX = 500          // lines kept while the app doesn't answer
const APP_LOG_BATCH = 50         // lines per request (the contract's most)
const appLogQueue: LogEntry[] = []
let appLogTimer = 0
let appLogSending = false
let appLogGone = false           // the app has no /v1/log (404): none of this until the next load
let appLogSent = false           // said once, at the first batch the app kept
let appLogDown = false           // the last send failed: said once, until one works

const appLogWanted = () => appWanted() && !!CFG.appLog && !appLogGone
const urgent = (entry: LogEntry) => entry.level === 'warn' || entry.level === 'error'

// Called once, from main.ts: the lines logged so far, then every new one.
export function startAppLog() {
  tapLog(queueAppLog)
  // A hidden tab's timers stop; what is waiting goes now.
  document.addEventListener('visibilitychange', () => { if (document.hidden) sendAppLog() })
}

function queueAppLog(entry: LogEntry) {
  if (appLogGone) return
  appLogQueue.push(entry)
  if (appLogQueue.length > APP_LOG_MAX) appLogQueue.splice(0, appLogQueue.length - APP_LOG_MAX)
  if (appLogWanted()) scheduleAppLog(urgent(entry) ? 0 : APP_LOG_MS)
}

function scheduleAppLog(ms: number) {
  if (appLogTimer && ms > 0) return   // one is already waiting
  clearTimeout(appLogTimer)
  appLogTimer = setTimeout(sendAppLog, ms)
}

// The panel's appLog toggle: turned on, what waited goes now.
export function appLogChanged() {
  if (CFG.appLog) scheduleAppLog(0)
}

function noteAppLog(ok: boolean, why = '') {
  if (ok !== appLogDown) return   // no change
  appLogDown = !ok
  dbg(ok ? 'app log: the app takes the lines again' : `app log: not sent (${why}); kept until the app answers`)
}

// A line as the app gets it: the secrets out.
function appLogLine(entry: LogEntry): AppLogLine {
  const secrets = [appAddress(), apiKey(), ...cookieValues(document.cookie)]
  return { time: entry.t, level: entry.level, text: redact(entry.msg, secrets) }
}

async function sendAppLog() {
  clearTimeout(appLogTimer)
  appLogTimer = 0
  if (appLogSending || !appLogQueue.length || !appLogWanted()) return
  appLogSending = true
  let next = 0   // ms to the next try; 0: none
  try {
    const lines = appLogQueue.slice(0, APP_LOG_BATCH)
    const r = await appCall('POST', 'v1/log', { lines: lines.map(appLogLine) })
    if (r.status === 404) {
      appLogGone = true
      appLogQueue.length = 0
      info('app log: the app has no /v1/log (an older app); this log stays here')
      return
    }
    if (!r.ok) { noteAppLog(false, `${r.stage} ${r.error}`); next = APP_LOG_RETRY_MS; return }
    appLogQueue.splice(0, lines.length)
    noteAppLog(true)
    if (!appLogSent) { appLogSent = true; info(`app log: this log goes to the app's too (${(r.json as AppLogKept).kept} lines kept)`) }
    // What came meanwhile: at once when a warning waits or a batch is full, else in the usual time.
    if (appLogQueue.length) next = appLogQueue.length >= APP_LOG_BATCH || appLogQueue.some(urgent) ? 1 : APP_LOG_MS
  } finally {
    appLogSending = false
    if (next) scheduleAppLog(next)
  }
}
