import type { Lang } from './i18n'
import type { ThemeName } from '../page/theme'
import { PROFILE } from './site'

// ═══════════════════════════════════════════════════════════
// Persisted configuration
// ═══════════════════════════════════════════════════════════

export const CFG_KEY = 'IBH_CFG'

const DEFAULTS = {
  lang:           null,   // null = follow the browser language
  debug:          false,  // mirror the log into the browser console
  panel:          true,   // floating button and status panel
  videoCovers:    true,   // overlay the real video frame on the card
  thumbBadges:    true,   // video thumbnails: the duration (bottom right) and ⚠️ past the hardware decoder (top right) (needs reload)
  gifInline:      true,   // animate GIF cards while they are on screen
  gifMaxLive:     3,      // at most this many of them animating at once
  holdGif:        true,   // hold a GIF thumbnail: build it again, the other GIFs paused until it plays
  videoScrub:     true,   // scene preview on video thumbnails (needs reload)
  scrubMode:      'drag', // 'drag': finger position picks the scene; 'hold': hold for a slideshow
  holdVideo:      false,  // hold mode: the video itself plays (1×, Firefox's hardware decoder) instead of the slideshow
  previewSound:   false,  // hold mode: a video that plays (holdVideo, a short clip) plays with sound
  holdResume:     true,   // hold mode: a video that plays goes on where the last hold lifted, for a minute (⏮ on the card starts over)
  holdRub:        true,   // hold, then slide sideways to move the video forward or back: a thumbnail's playing hold (hold mode) and the post's player
  slideStep:      10,     // hold slideshow: jump between scenes, in % of the video
  slideDwell:     0.2,    // hold slideshow: seconds each scene stays once painted
  slideReel:      true,   // hold slideshow from keyframes only (MP4): one small read per scene, no seeking the file
  wasmDecode:     true,   // with slideReel, decode the keyframes in WebAssembly (FFmpeg's H.264) into a canvas
  seekReel:       true,   // modal seek bar: the nearest keyframe at once (WebAssembly), the exact frame when the finger rests
  playRate:       1,      // modal player speed, picked in its ⚙ (0.5 to 2), kept for every video
  seekStep:       5,      // modal player: seconds a double tap on a side jumps, picked in its ⚙
  doubleTapCenter: 'fullscreen', // modal: a double tap in the middle of a post: 'fullscreen' (a common player) or 'like' (Instagram: ♥ favorite + ▲)
  memorySaver:    true,   // release far off-screen images and removed videos (needs reload)
  urlCache:       true,   // remember which candidate URL worked for each file
  feedNav:        true,   // ⤒ ‹ › buttons: top of page, previous and next post in the feed (needs reload)
  holdRaw:        true,   // hold an image on site pages to load its original (raw) file in place
  favsButton:     true,   // 🔖 button next to ♥ and 🕒 on rule34: your favorites page
  bulkFavButton:  true,   // ♥ button next to 🕒 on site pages: a mode where each tapped post is favorited and upvoted
  doubleTapFav:   true,   // double tap a thumbnail on rule34: favorite and upvote it; a single tap opens the post a moment later
  doubleTapLike:  'heart', // that double tap: 'heart' (a ❤️ grows over the thumbnail and vanishes) or 'quiet' (no animation)
  likedBadge:     true,   // rule34: ❤️ in the top right of a favorite's thumbnail (the favorites index and the posts liked here); hold it to unfavorite
  favAutoIndex:   true,   // rule34: favoriting or unfavoriting a post here also adds it to or takes it out of the favorites index
  resBadge:       true,   // the size of the picture on show in the thumbnail's top left (the sample's, or the raw file's after a hold); before it loads, rule34's API with your key, a video's cover, an opened post's page
  freeButton:     true,   // trash-can button next to them: Free memory & cache in one tap
  redoButton:     true,   // ↻ button beside it: free memory, then redo every thumbnail
  eyeButton:      true,   // 👁 button beside ◐: hides the other floating buttons, and brings them back
  buttonsHidden:  false,  // set by the 👁 button (no panel switch): the floating buttons are hidden
  laterButton:    true,   // 🕒 button next to them on site pages: the Watch later list
  favSearch:      true,   // search bar on your own rule34 favorites page, results in the page's own list
  favAutopager:   true,   // search listings and favorites load the next page as you near the bottom
  siteSearch:     true,   // search bar on the site's listing pages: tags, kind, order, minimum score
  searchSuggest:  true,   // tag suggestions from the site while typing in the script's search bars
  videoModal:     true,   // open posts from site pages in an overlay: video, GIF, image (needs reload)
  rotateLandscape: true,  // in the modal player's fullscreen, lock wide videos to landscape
  modalPreload:   true,   // in the modal, have the next post loaded before the swipe
  appBridge:      false,  // ⬇ App and ⚡ 1080p through the app's own server (127.0.0.1:8745, its token) when it answers: the site's fast host, progress here
  appLog:         false,  // off until switched on (the user, 2026-12-16: "deixa o log do app e do script desligado por padrao"); with appBridge: the script's log goes to the app's log too (POST /v1/log), every few seconds, warnings and errors at once
  playerButton:   true,   // ▶ Media Player, ⬇ App and ⚡ 1080p in a video post's ☰ menu: the video played, downloaded or converted by the user's QtMediaPlayer app
  copyLinkButton: true,   // 🔗 in the post's ☰ menu: copies the link to the post's own file (raw, not the sample)
  thumbDownload:  true,   // ⬇ in each thumbnail's bottom right: downloads the post's file without opening it (to the app when its server answers, otherwise Firefox); the panel's "Download this page" does every post on the page
  modalOriginal:  'zoom', // images in the modal: 'zoom' shows the sample and fetches the original on zoom; 'always'
  theme:          PROFILE.theme as ThemeName, // the site's pages, the panel and the post viewer: 'normal', 'gelbooru', 'oled', 'gray', 'qtmp' (the QtMediaPlayer app's) or 'site' (the site's own pages); the default is the site's: gelbooru on gelbooru.com
  blockAds:       true,   // only the site's own scripts and frames load: no ad networks, no popunders (needs reload)
  originalThumbs: false,  // the original where a thumbnail's box is wider than the sample (a desktop screen; needs reload)
  nativeFeed:     false,  // feed with sharp images on the site's own pages (applies at once)
  feedColumns:    1,      // its columns: 'auto' (by screen width) or 1-4
  feedLayout:     'masonry', // 'masonry': whole images in columns; 'grid': even square tiles
}

// The settings as stored: DEFAULTS' own shape, with the keys whose default
// does not show every value they take.
export type Config = Omit<typeof DEFAULTS, 'lang' | 'feedColumns' | 'theme'> & { lang: Lang | null, feedColumns: number | 'auto', theme: ThemeName }

// Options that only take effect when the page loads.
export const NEEDS_RELOAD: Set<string> = new Set(['originalThumbs', 'memorySaver', 'feedNav', 'videoModal', 'videoScrub', 'blockAds', 'thumbBadges'])

// Whether this page found the settings at all: a script that clears the
// site's localStorage (one did, on its reset) takes them along, and the
// copy in Violentmonkey's storage brings them back (restoreCfg).
export const CFG_FOUND = (() => { try { return localStorage.getItem(CFG_KEY) !== null } catch (e) { return true } })()
export const CFG: Config = Object.assign({}, DEFAULTS, oldTheme(appLogOffOnce(readJSON(CFG_KEY, {}))))

// Until 2.1.0 the theme was on or off (siteTheme): off is the site's own look now.
function oldTheme(stored: { siteTheme?: boolean, theme?: ThemeName } | null) {
  if (!stored || typeof stored !== 'object') return {}
  if (stored.siteTheme === false && stored.theme === undefined) stored.theme = 'site'
  delete stored.siteTheme
  return stored
}

// 2.9.1 turns appLog off by default (the user, 2026-12-16: "deixa o log do
// app e do script desligado por padrao"), but every saved settings object
// holds every key, appLog: true included, so a new default alone changes
// nothing for a script already in use: it is turned off once here. The mark
// rides along in the settings (and their copies) from the next change on,
// so switching it on again later stays on.
function appLogOffOnce<T>(stored: T): T {
  const saved = stored as { appLog?: boolean, appLogOff?: boolean } | null
  if (saved && typeof saved === 'object' && saved.appLogOff !== true) {
    saved.appLog = false
    saved.appLogOff = true
  }
  return stored
}

/**
 * Whatever was stored under the key, unchecked (any): the caller knows its shape.
 */
export function readJSON(key: string, fallback: unknown): any {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch (e) {
    return fallback
  }
}

export function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch (e) {
    return false
  }
}
