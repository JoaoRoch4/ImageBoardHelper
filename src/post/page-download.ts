// ── Downloads from the listing: a card's ⬇ and the whole page ──
// thumbDownload puts a ⬇ in each thumbnail's bottom right corner: a tap
// downloads that post's own file (the original, the GIF, the video)
// without opening it. The panel's "Download this page" does the same for
// every post on the page (the autopager's too), two at a time.
// Where they go: with the app's server on (appBridge) and answering, into
// the app's download queue, with each post's page and tags, as ⬇ App does;
// otherwise Firefox saves them. One post is one file and one save prompt;
// a page is .zip files of up to PAGE_ZIP_MAX each (a prompt per part, not
// per post: Firefox for Android asks to confirm every download).
import { SITE } from '../core/site'
import { CFG } from '../core/config'
import { t } from '../core/i18n'
import { dbg, describeError, info, warn } from '../core/log'
import { thumbParts } from '../urls/hosts'
import { boardMd5 } from '../urls/board-md5'
import { cacheGet } from '../urls/url-cache'
import { cardPicture } from '../thumbs/covers'
import { SITE_LINK, asElement, siteLinks } from '../modal/modal'
import { knownOriginal, postId } from '../modal/media'
import { postFails, postInfo, type PostPage } from './post'
import { apiFile } from '../thumbs/marks'
import { GM_XHR, downloadFile, fetchFile, fileName, notice, saveBlob, siteFile } from './download'
import { appCancel, appKnown, appKnows, appTake, appTakeMany, appUp, appWanted, followAppDownload, rememberMd5 } from './app'
import { crc32, dosStamp, type ZipEntry, zipDirectory, zipLocalHeader } from './zip'
import { pageToast } from '../page/bulk'
import { el } from '../panel/panel'

const PAGE_PARALLEL = 2                    // posts fetched at once into the zip (Firefox holds them in memory)
const PAGE_PARALLEL_APP = 4                // posts sent at once to the app, one by one (an older app without /v1/posts)
const PAGE_ZIP_MAX = 150 * 1024 * 1024     // a part is saved before it passes this (all of it sits in memory until then)
const ZIP_LIFE_MS = 5 * 60 * 1000          // a part's blob: link lives this long, for its save prompt
const CRC_SLICE = 4 * 1024 * 1024          // a file's CRC is read in slices this big, not all at once

// The card's own state, on the link: busy, done, failed (none: idle).
type CardState = 'busy' | 'done' | 'failed'

// Each post's state, kept apart from its cards: a card the autopager
// brings later (or brings twice) shows it too.
const postStates = new Map<string, CardState>()

// ⬇ in the card's bottom right (a video's duration steps aside,
// CARD_MARKS_CSS), made once; gone with thumbDownload off. The app is asked
// once whether it already has the post (askKnown).
export function paintDlButton(link: HTMLElement) {
  const had = link.querySelector('.ibh-dl')
  const post = postId(link)
  if (!CFG.thumbDownload || post === '?') { had?.remove(); return }
  askKnown(post, cardMd5(link))
  if (had) return
  if (getComputedStyle(link).position === 'static') link.style.position = 'relative'
  link.appendChild(el('span', { class: 'ibh-dl', 'data-ibh-ui': '', role: 'button', title: t('thumbDl'), text: '⬇' }))
  setCard(link, postStates.get(post) || (link.dataset.ibhDl || null) as CardState | null)
}

/**
 * The card's state and what its ⬇ shows: ⬇ idle, … or the percent while
 * busy, ✓ done (a tap downloads it again), ✕ failed (a tap tries again).
 * @param shown   overrides the busy mark, e.g. "42%"
 */
function setCard(link: HTMLElement, state: CardState | null, shown?: string) {
  if (state) link.dataset.ibhDl = state
  else delete link.dataset.ibhDl
  const btn = link.querySelector('.ibh-dl')
  if (btn) btn.textContent = shown || (state === 'busy' ? '…' : state === 'done' ? '✓' : state === 'failed' ? '✕' : '⬇')
}

// Every card of the post: the autopager can bring one twice (a listing by
// date shifts while it is read), and both say the same.
function setPost(post: string, state: CardState | null, shown?: string) {
  if (state) postStates.set(post, state)
  else postStates.delete(post)
  for (const link of siteLinks()) if (postId(link) === post) setCard(link, state, shown)
}

// ── What the app already has ──
// The posts on the page are asked in one request a moment after their cards
// show up (POST /v1/known, only with the app wanted): saved ✓, waiting or
// downloading …, failed ✕. The ones waiting are asked again every few
// seconds until they end (watchPost), which also moves a page download's
// count. An older app (404) isn't asked again until the next load.
const KNOWN_WAIT_MS = 800       // cards gathered this long before one request
const WATCH_MS = 3000           // posts waiting in the app asked again this often
const WATCH_MISSES = 20         // a minute without an answer ends the watching
const askedKnown = new Set<string>()
let knownQueue: string[] = []
let knownTimer = 0

// The card's file md5 by its thumbnail's name ('' where the board's names
// aren't the md5).
function cardMd5(link: HTMLElement): string {
  return boardMd5(cardPicture(link)?.src)
}

function askKnown(post: string, md5: string) {
  rememberMd5(post, md5)
  if (askedKnown.has(post) || !appKnows()) return
  askedKnown.add(post)
  knownQueue.push(post)
  if (!knownTimer) knownTimer = window.setTimeout(flushKnown, KNOWN_WAIT_MS)
}

async function flushKnown() {
  knownTimer = 0
  const posts = knownQueue
  knownQueue = []
  const known = await appKnown(posts)
  if (!known) return
  let saved = 0
  let queued = 0
  posts.forEach((post, i) => {
    const state = known[i]
    if (state === 'saved') saved++
    if (state === 'queued') queued++
    // A post failed in the app, but done or going here, stays as it is here.
    if (state === 'failed' && postStates.has(post)) return
    settle(post, state || 'none')
  })
  if (saved || queued) info(`app server: of ${posts.length} posts on the page, the app has ${saved} saved and ${queued} waiting or downloading`)
}

const watched = new Set<string>()
let watchTimer = 0
let watchMisses = 0

function watchPost(post: string) {
  watched.add(post)
  if (!watchTimer) watchTimer = window.setTimeout(watchTick, WATCH_MS)
}

async function watchTick() {
  watchTimer = 0
  const posts = [...watched]
  if (!posts.length) return
  const known = await appKnown(posts)
  if (!known) {
    if (!appKnows() || ++watchMisses > WATCH_MISSES) {
      info(`app server: no word from the app on ${posts.length} posts it was downloading; their cards are left as they were`)
      for (const post of posts) settle(post, 'lost')
      return
    }
  } else {
    watchMisses = 0
    posts.forEach((post, i) => settle(post, known[i] || 'none'))
  }
  if (watched.size) watchTimer = window.setTimeout(watchTick, WATCH_MS)
}

/**
 * What the app said of a post, on its cards and in the page download's
 * count: saved ✓, failed ✕, waiting or downloading … (and asked again),
 * none (cancelled, or never sent) back to ⬇; lost: the app stopped answering.
 */
function settle(post: string, state: AppPostKnown | 'lost') {
  if (state === 'queued') { setPost(post, 'busy'); watchPost(post); return }
  const wasWatched = watched.delete(post)
  if (state === 'saved') setPost(post, 'done')
  else if (state === 'failed') setPost(post, 'failed')
  else if (state === 'none' && wasWatched) setPost(post, null)
  const run = pageRun
  if (!run || !run.pending.delete(post)) return
  if (state === 'saved') run.done++
  else if (state === 'lost') run.lost++
  else countFailure(run, state === 'failed' ? 'the app’s download failed' : 'the app no longer has it')
  showPageRun()
  endWatch(run)
}

// What the page already found for the card's file: the video or GIF that
// played (its cover, the viewer), the original a hold or the viewer loaded.
function cachedFile(link: HTMLElement) {
  const pic = cardPicture(link)
  const hash = pic ? (thumbParts(pic.src) || {}).hash : undefined
  if (!hash) return null
  for (const known of [cacheGet('video', hash), cacheGet('gif', hash), knownOriginal(hash)]) {
    if (typeof known === 'string') return known
  }
  return null
}

/**
 * The card's file and, when it was read, its post page: what the page
 * already loaded first; for the app, then rule34's API (the app looks the
 * tags up itself with the same key); the post page last, or for Firefox
 * before the API.
 */
// Where a card's file was found, for the log: what the page had already
// loaded, the post page's Original image link, or rule34's API.
type FileFrom = 'cache' | 'page' | 'api' | 'none'

async function cardFile(link: HTMLAnchorElement, toApp: boolean): Promise<{ url: string | null, page: PostPage | null, from: FileFrom }> {
  const cached = cachedFile(link)
  const post = postId(link)
  if (cached) return { url: cached, page: null, from: 'cache' }
  // For the app, rule34's API before the post page: another host, so the
  // site's 429s on its pages don't hold the posts back, and the app looks up
  // the tags itself with the same key (2026-12-16: reading every page made
  // a page download one post at a time).
  if (toApp) {
    const fromApi = await apiFile(post)
    if (fromApi) return { url: fromApi, page: null, from: 'api' }
  }
  // The sidebar's "Original image" link: the exact file.
  const page = await postInfo(post)
  if (page && page.original) return { url: page.original, page, from: 'page' }
  // Neither the page nor what the page found: rule34's API, with the key.
  const fromApi = toApp ? null : await apiFile(post)
  if (fromApi) info(`download: post ${post} — its page failed (${postFails.get(post) || 'no Original image link'}), the file from the API`)
  return { url: fromApi, page, from: fromApi ? 'api' : 'none' }
}

// "no file found", and why the post's page gave none.
function noFile(post: string) {
  const why = postFails.get(post)
  return new Error(`no file found${why ? ` (post page: ${why})` : ' (no Original image link on the post page)'}`)
}

// A tap on a card's ⬇, ahead of every other click handler on the cards.
export function onCardDlClick(ev: MouseEvent) {
  const btn = asElement(ev.target)?.closest('.ibh-dl')
  if (!btn) return
  ev.preventDefault()
  ev.stopImmediatePropagation()
  const link = btn.closest(SITE_LINK) as HTMLAnchorElement | null   // SITE_LINK ends in a
  if (link) cardDownload(link)
}

async function cardDownload(link: HTMLAnchorElement) {
  const post = postId(link)
  if (link.dataset.ibhDl === 'busy') { notice(t('dlBusy')); return }
  setPost(post, 'busy')
  // The app first, when it is wanted and answers; Firefox otherwise.
  if (appWanted()) {
    const { url, page } = await cardFile(link, true)
    const id = url ? await appTake(link, url, page) : null
    if (id !== null) {
      setPost(post, 'done')
      notice(t('appQueued'))
      followAppDownload(id, post)
      return
    }
    info(`card download: post ${post} goes to Firefox (the app didn't take it)`)
  }
  const { url } = await cardFile(link, false)
  if (!url || !GM_XHR || !siteFile(url)) {
    setPost(post, 'failed')
    notice(t(url ? 'dlFail' : 'dlNoFile'))
    warn(`card download: post ${post} — ${!url ? noFile(post).message : GM_XHR ? `not on the site’s hosts: ${url}` : 'no GM_xmlhttpRequest'}`)
    return
  }
  const started = downloadFile(post, url, ok => setPost(post, ok ? 'done' : 'failed'), pct => setPost(post, 'busy', `${pct}%`))
  if (!started) { setPost(post, null); notice(t('dlBusy')) }   // the viewer's 🦊⬇ has it
}

// ── The whole page ──
// One run at a time; the panel's button stops it (what is in the zip so
// far is still saved).
// For the app: appIds, each download it was sent (id → post), to cancel on
// stop; pending, the posts sent that it hasn't finished, while the app can
// say (appKnows), which the run waits for; lost, those it stopped saying.
type PageRun = {
  stop: boolean, aborts: Set<() => void>, done: number, failed: number, lost: number, total: number, toApp: boolean, part: number,
  why: Map<string, number>, start: number, appIds: Map<number, string>, pending: Set<string>, handed: boolean, wake: (() => void) | null,
}
let pageRun: PageRun | null = null
let pageButton: HTMLButtonElement | null = null

// The panel's button: starts the run, or stops the one going.
export function pageDownloadButton() {
  pageButton = el('button')
  pageButton.addEventListener('click', () => { if (pageRun) stopPage(); else downloadPage() })
  showPageRun()
  return pageButton
}

function showPageRun() {
  if (!pageButton) return
  const run = pageRun
  pageButton.textContent = run ? t('pageStop')(run.done + run.failed, run.total) : t('bPageDl')
}

// Stops the run here at once (the posts on their way end without a send),
// and in the app what it was sent and hasn't saved. The watching shows how
// each one ended: the cancelled ones back to ⬇, the saved ✓.
async function stopPage() {
  const run = pageRun
  if (!run) return
  run.stop = true
  endWatch(run)   // a run waiting for the app ends now
  for (const abort of run.aborts) abort()
  pageRun = null
  showPageRun()
  const ids = [...run.appIds.keys()]
  if (!ids.length) { info('page download: stopped'); notice(t('pageStopped')); return }
  const cancelled = await appCancel(ids)
  if (cancelled === null) {
    info(`page download: stopped here; the app goes on with the ${ids.length} downloads it was sent`)
    notice(t('pageStopOld'))
    return
  }
  info(`page download: stopped; the app cancelled ${cancelled} of the ${ids.length} downloads it was sent (the rest were done)`)
  notice(t('pageStopApp')(cancelled))
  for (const post of run.appIds.values()) watchPost(post)
}

// A failure, counted by its kind for the run's last line.
function countFailure(run: PageRun, why: string) {
  run.failed++
  // Counted without the post's own parts (a URL), so the same reason adds up.
  const kind = why.replace(/https?:\/\/\S+/g, '<url>')
  run.why.set(kind, (run.why.get(kind) || 0) + 1)
}

// A post the app took: watched until it saves it, where the app can say;
// otherwise counted done as handed over.
function sentToApp(run: PageRun, post: string, id: number) {
  run.appIds.set(id, post)
  if (!appKnows()) { setPost(post, 'done'); run.done++; return }
  run.pending.add(post)
  setPost(post, 'busy')
  watchPost(post)
}

// The run ends once every post is handed over and the app finished them.
function endWatch(run: PageRun) {
  if (run.stop || (run.handed && !run.pending.size)) run.wake?.()
}

// The zip's name: the site, what the page lists (its tags, or the page
// kind), and when. Only letters, digits, . _ and -: Firefox for Android
// drops a download whose name has [ ] : ? and the like.
function zipName(part: number) {
  const q = new URLSearchParams(location.search)
  const what = q.get('tags') || (q.get('page') === 'favorites' ? `favorites_${q.get('id') || ''}` : q.get('page') || 'page')
  const label = what.trim().replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'page'
  const d = new Date()
  const two = (n: number) => String(n).padStart(2, '0')
  const stamp = `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}`
  return `${SITE.split('.')[0]}_${label}_${stamp}${part > 1 ? `_${part}` : ''}.zip`
}

// The part being filled: its pieces (each file's header, then its bytes)
// and entries, and its size so far (the next header's offset).
type ZipPart = { parts: BlobPart[], entries: ZipEntry[], size: number }
const newPart = (): ZipPart => ({ parts: [], entries: [], size: 0 })

// The part, finished (its directory) and handed to Firefox to save.
function savePart(run: PageRun, zip: ZipPart) {
  if (!zip.entries.length) return
  run.part++
  const name = zipName(run.part)
  saveBlob(new Blob([...zip.parts, zipDirectory(zip.entries, zip.size)], { type: 'application/zip' }), name, ZIP_LIFE_MS)
  info(`page download: part ${run.part} saved as ${name} (${zip.entries.length} files, ${(zip.size / 1048576).toFixed(1)} MB)`)
  pageToast(t('pagePart')(run.part))
}

export async function downloadPage() {
  if (pageRun) return
  // Each post once, in page order; the ones done here (⬇ ✓) stay out, so
  // a second run after the autopager brought more takes only the new ones.
  const seen = new Set<string>()
  const cards = siteLinks().filter(link => {
    const id = postId(link)
    if (id === '?' || seen.has(id) || link.dataset.ibhDl === 'done' || link.dataset.ibhDl === 'busy') return false
    seen.add(id)
    return true
  })
  if (!cards.length) { notice(t('pageNone')); return }
  const run: PageRun = {
    stop: false, aborts: new Set(), done: 0, failed: 0, lost: 0, total: cards.length, toApp: false, part: 0,
    why: new Map(), start: Date.now(), appIds: new Map(), pending: new Set(), handed: false, wake: null,
  }
  pageRun = run
  showPageRun()
  run.toApp = await appUp()
  if (run.stop) return
  if (run.toApp) {
    // What the app already has, saved or on its way, isn't sent again.
    for (const link of cards) rememberMd5(postId(link), cardMd5(link))
    const known = await appKnown(cards.map(link => postId(link)))
    if (run.stop) return
    if (known) {
      const had = cards.filter((link, i) => known[i] === 'saved' || known[i] === 'queued')
      cards.forEach((link, i) => { if (known[i] === 'saved' || known[i] === 'queued') settle(postId(link), known[i]) })
      if (had.length) {
        for (let i = cards.length - 1; i >= 0; i--) if (had.includes(cards[i]!)) cards.splice(i, 1)
        info(`page download: ${had.length} posts the app already has (saved, or waiting) stay out`)
        notice(t('pageHad')(had.length))
      }
      if (!cards.length) { pageRun = null; showPageRun(); return }
      run.total = cards.length
      showPageRun()
    }
  }
  if (!run.toApp && !GM_XHR) {
    pageRun = null
    showPageRun()
    notice(t('dlFail'))
    warn('page download: no GM_xmlhttpRequest, and the app is off')
    return
  }
  info(`page download: ${cards.length} posts ${run.toApp ? 'to the app' : 'into zip files'}`)
  notice(t('pageStart')(cards.length))
  if (run.toApp) {
    // All at once, pages unread: the app finds the files and tags itself.
    // What it didn't take (an older app: all) goes one by one below.
    const ids = await appTakeMany(cards.map(link => ({ link, url: cachedFile(link) })))
    if (ids) {
      // The ids are in the posts' order; 0 is one the app refused, which
      // goes one by one below with those past the ids.
      const sent = cards.splice(0, ids.length)
      const refused = sent.filter((link, i) => !(ids[i]! > 0))
      sent.forEach((link, i) => { if (ids[i]! > 0) sentToApp(run, postId(link), ids[i]!) })
      cards.unshift(...refused)
      const taken = sent.length - refused.length
      info(`page download: ${taken} posts handed to the app at once in ${((Date.now() - run.start) / 1000).toFixed(1)} s; it finds the files and downloads them${refused.length ? `, ${refused.length} it refused` : ''}${cards.length ? `, ${cards.length} go one by one` : ''}`)
      // Stopped while they went: the stop found no ids yet, so cancel them here.
      if (run.stop) void appCancel(ids.filter(id => id > 0))
    }
  }
  const zip: { now: ZipPart } = { now: newPart() }
  const when = dosStamp(new Date())
  const next = async (): Promise<void> => {
    const link = cards.shift()
    if (!link || run.stop) return
    const post = postId(link)
    setPost(post, 'busy')
    try {
      if (run.toApp) {
        sentToApp(run, post, await pageToApp(run, link))
      } else {
        await pageToZip(run, link, zip, when)
        setPost(post, 'done')
        run.done++
      }
    } catch (e) {
      setPost(post, run.stop ? null : 'failed')
      if (!run.stop) {
        const why = describeError(e)
        countFailure(run, why)
        warn(`page download: post ${post} failed — ${why}`)
      }
    }
    showPageRun()
    return next()
  }
  await Promise.all(Array.from({ length: run.toApp ? PAGE_PARALLEL_APP : PAGE_PARALLEL }, next))
  if (!run.toApp) savePart(run, zip.now)
  // Every post handed over: the run waits for the app to finish them
  // (where it can say), and the ⏹ stays to cancel them there.
  run.handed = true
  if (run.pending.size && !run.stop) {
    info(`page download: waiting for the app to download ${run.pending.size} posts`)
    await new Promise<void>(resolve => { run.wake = resolve; endWatch(run) })
  }
  if (pageRun === run) pageRun = null
  showPageRun()
  // One line with the time and why the failures failed, most first.
  const whys = [...run.why].sort((a, b) => b[1] - a[1]).map(([why, n]) => `${n}× ${why}`).join('; ')
  const where = !run.toApp ? 'into zip files' : run.appIds.size && !run.pending.size && !run.lost && appKnows() ? 'saved by the app' : 'to the app'
  info(`page download: ${run.stop ? 'stopped' : 'done'} in ${((Date.now() - run.start) / 1000).toFixed(1)} s — ${run.done} of ${run.total} posts ${where}, ${run.failed} failed${run.lost ? `, ${run.lost} not heard of` : ''}${whys ? ` (${whys})` : ''}`)
  if (!run.stop) notice(t(!run.toApp ? 'pageDone' : where === 'saved by the app' ? 'pageAppDone' : 'pageApp')(run.done, run.failed))
}

// One post into the app's queue, its page read for the tags: its download
// id there. Stopped on the way, it isn't sent; sent while stopping, it is
// cancelled in the app.
async function pageToApp(run: PageRun, link: HTMLAnchorElement) {
  const post = postId(link)
  const { url, page, from } = await cardFile(link, true)
  if (run.stop) throw new Error('stopped')
  if (!url) throw noFile(post)
  dbg(`page download: post ${post}, file from ${from}${page ? ', tags from its page' : ''}`)
  const id = await appTake(link, url, page)
  if (id === null) throw new Error('the app did not take it')
  if (run.stop) { void appCancel([id]); throw new Error('stopped') }
  return id
}

// One post's file into the zip being filled: fetched whole, its CRC read
// in slices, then added; a part that would pass PAGE_ZIP_MAX is saved
// first. The adding runs without a pause, so the two at once can't mix
// their pieces.
async function pageToZip(run: PageRun, link: HTMLAnchorElement, zip: { now: ZipPart }, when: { time: number, date: number }) {
  const post = postId(link)
  const { url } = await cardFile(link, false)
  if (!url) throw noFile(post)
  if (!siteFile(url)) throw new Error(`not on the site’s hosts: ${url}`)
  const job = fetchFile(url, (loaded, total) => setPost(post, 'busy', `${Math.round((loaded / total) * 100)}%`))
  run.aborts.add(job.abort)
  let blob: Blob
  try { blob = await job.done } finally { run.aborts.delete(job.abort) }
  let crc = 0
  for (let at = 0; at < blob.size; at += CRC_SLICE) crc = crc32(new Uint8Array(await blob.slice(at, at + CRC_SLICE).arrayBuffer()), crc)
  if (run.stop) throw new Error('stopped')
  if (zip.now.size + blob.size > PAGE_ZIP_MAX) { savePart(run, zip.now); zip.now = newPart() }
  const entry: ZipEntry = { name: new TextEncoder().encode(fileName(post, url)), crc, size: blob.size, offset: zip.now.size, ...when }
  const head = zipLocalHeader(entry)
  zip.now.parts.push(head, blob)
  zip.now.entries.push(entry)
  zip.now.size += head.length + blob.size
}
