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
import { cacheGet } from '../urls/url-cache'
import { cardPicture } from '../thumbs/covers'
import { SITE_LINK, asElement, siteLinks } from '../modal/modal'
import { knownOriginal, postId } from '../modal/media'
import { postFails, postInfo, type PostPage } from './post'
import { apiFile } from '../thumbs/marks'
import { GM_XHR, downloadFile, fetchFile, fileName, notice, saveBlob, siteFile } from './download'
import { appTake, appTakeMany, appUp, appWanted, followAppDownload } from './app'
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

// ⬇ in the card's bottom right (a video's duration steps aside,
// CARD_MARKS_CSS), made once; gone with thumbDownload off.
export function paintDlButton(link: HTMLElement) {
  const had = link.querySelector('.ibh-dl')
  if (!CFG.thumbDownload || postId(link) === '?') { had?.remove(); return }
  if (had) return
  if (getComputedStyle(link).position === 'static') link.style.position = 'relative'
  link.appendChild(el('span', { class: 'ibh-dl', 'data-ibh-ui': '', role: 'button', title: t('thumbDl'), text: '⬇' }))
  setCard(link, (link.dataset.ibhDl || null) as CardState | null)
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
  for (const link of siteLinks()) if (postId(link) === post) setCard(link, state, shown)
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
type PageRun = { stop: boolean, aborts: Set<() => void>, done: number, failed: number, total: number, toApp: boolean, part: number, why: Map<string, number>, start: number }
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

function stopPage() {
  if (!pageRun) return
  pageRun.stop = true
  for (const abort of pageRun.aborts) abort()
  info('page download: stopped')
  notice(t('pageStopped'))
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
  const run: PageRun = { stop: false, aborts: new Set(), done: 0, failed: 0, total: cards.length, toApp: false, part: 0, why: new Map(), start: Date.now() }
  pageRun = run
  showPageRun()
  run.toApp = await appUp()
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
      const taken = cards.splice(0, ids.length)
      for (const link of taken) setPost(postId(link), 'done')
      run.done += taken.length
      info(`page download: ${taken.length} posts handed to the app at once in ${((Date.now() - run.start) / 1000).toFixed(1)} s (downloads ${ids[0]}…${ids[ids.length - 1]}); it finds the files and downloads them${cards.length ? `, ${cards.length} go one by one` : ''}`)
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
      if (run.toApp) await pageToApp(link)
      else await pageToZip(run, link, zip, when)
      setPost(post, 'done')
      run.done++
    } catch (e) {
      setPost(post, run.stop ? null : 'failed')
      if (!run.stop) {
        run.failed++
        const why = describeError(e)
        // Counted without the post's own parts (a URL), so the same reason adds up.
        const kind = why.replace(/https?:\/\/\S+/g, '<url>')
        run.why.set(kind, (run.why.get(kind) || 0) + 1)
        warn(`page download: post ${post} failed — ${why}`)
      }
    }
    showPageRun()
    return next()
  }
  await Promise.all(Array.from({ length: run.toApp ? PAGE_PARALLEL_APP : PAGE_PARALLEL }, next))
  if (!run.toApp) savePart(run, zip.now)
  pageRun = null
  showPageRun()
  // One line with the time and why the failures failed, most first.
  const whys = [...run.why].sort((a, b) => b[1] - a[1]).map(([why, n]) => `${n}× ${why}`).join('; ')
  info(`page download: ${run.stop ? 'stopped' : 'done'} in ${((Date.now() - run.start) / 1000).toFixed(1)} s — ${run.done} of ${run.total} posts ${run.toApp ? 'to the app' : 'into zip files'}, ${run.failed} failed${whys ? ` (${whys})` : ''}`)
  if (!run.stop) notice(t(run.toApp ? 'pageApp' : 'pageDone')(run.done, run.failed))
}

// One post into the app's queue, its page read for the tags.
async function pageToApp(link: HTMLAnchorElement) {
  const post = postId(link)
  const { url, page, from } = await cardFile(link, true)
  if (!url) throw noFile(post)
  dbg(`page download: post ${post}, file from ${from}${page ? ', tags from its page' : ''}`)
  if (await appTake(link, url, page) === null) throw new Error('the app did not take it')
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
