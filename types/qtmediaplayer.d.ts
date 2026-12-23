// The contract between this script and the user's QtMediaPlayer app
// (JoaoRoch4/OwlView): a small HTTP server the app keeps on the phone's own
// network while it runs (appBridge). The app's side follows these shapes;
// CLAUDE.md here and there describe the rules around them.
//
// - The app draws the server's address, 127.x.y.z:port, and shows it in its
//   settings; the user types it into the panel, or taps Connect in the app:
//   it opens GET /connect in the browser, a page at that very address (the
//   one route without the bearer), where the script runs, reads the address
//   off the URL and says in #ibh how it went. There is no fixed port and
//   no other token (until 2026-12-23: 127.0.0.1:8745 and a token).
// - The address is the secret too: every request carries
//   `Authorization: Bearer <address>`. Without it, or wrong: 401.
// - Bodies are JSON (`Content-Type: application/json`), and so are replies,
//   which always have `ok`. No CORS headers and OPTIONS is refused, so a
//   page can't read a reply; the bearer address is what keeps other pages out.
// - The app answers only while Android lets it run: in the background
//   without a foreground service it is frozen and the port doesn't answer,
//   so a short timeout and the intent link are the client's fallback.

/** Every reply that isn't a success: 400 (bad body), 401 (address), 404 (no such route or id), 405, 500. */
interface AppError {
  ok: false
  /** What went wrong, in English, for the log. */
  error: string
}

/** GET /v1/status */
interface AppStatus {
  ok: true
  app: 'QtMediaPlayer'
  /** The app's version name. */
  version: string
  /** This contract's version: 1. */
  api: number
}

/** POST /v1/download's body. */
interface AppDownloadRequest {
  /** The file's http(s) link, the site's fast host included. */
  url: string
  /** Sent as Referer while downloading (rule34's fast video host wants the site). */
  referer?: string
  /** A name for the app's list and notification, e.g. "rule34 1234567". */
  title?: string
  /** Converted to 1080p once saved, if past the hardware decoder (⚡ 1080p). */
  reduce: boolean
  /**
   * The image board's post the file is (the trigger: the app never guesses
   * one from the link or the title). The app keeps its tags with the file
   * and doesn't download a post it already has.
   */
  post?: AppPost
}

/** An image board's post, as the script read it. */
interface AppPost {
  /** The post's page, http(s). */
  url: string
  /** The site's host, e.g. "rule34.xxx". */
  site: string
  /** The post's id on the site. */
  id: string
  /**
   * Its tags by the kind the site gives them (the post page's sidebar), as
   * the site writes them (blue_sky). Absent when the page wasn't read: the
   * app then asks gallery-dl for them.
   */
  tags?: AppPostTags
  /** "Explicit", "safe"…, as the page says; only with tags. */
  rating?: string
  /** Where the post says the work came from, http(s). */
  source?: string
}

/** A post's tags by kind; a kind the site lacks is empty. */
interface AppPostTags {
  artist: string[]
  character: string[]
  copyright: string[]
  metadata: string[]
  general: string[]
}

/** POST /v1/download's reply: 202, queued. */
interface AppDownloadQueued {
  ok: true
  /** For GET /v1/download/<id>; valid while the app runs. */
  id: number
}

type AppJobStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled'

/** GET /v1/download/<id> */
interface AppDownloadState {
  ok: true
  id: number
  status: AppJobStatus
  /** 0 to 1; -1 while unknown. */
  progress: number
  /** The saved file's path, once done. */
  file?: string
  /** Why it failed. */
  error?: string
  /** For a download with reduce: the conversion, once one exists ('fits' when the video needs none). */
  reduce?: { status: AppJobStatus | 'waiting' | 'fits', progress: number }
}

/**
 * POST /v1/login's body: what the script knows of the user on a board, for
 * the app's own requests to it (gallery-dl, the tags' API). Sent again when
 * it changes; a field left out keeps what the app has.
 */
interface AppLoginRequest {
  /** The board's host: 'rule34.xxx'. */
  site: string
  /** The board's API key as its options page shows it: '&api_key=…&user_id=…'. */
  apiKey?: string
  /** The page's cookies as the script reads them (document.cookie: the HttpOnly ones aren't there). */
  cookie?: string
}

/** POST /v1/login's reply: 200, what the app kept (false for a field left out or not in the board's format). */
interface AppLoginSaved {
  ok: true
  apiKey: boolean
  cookie: boolean
}

/** One line of the script's log, as Copy log writes it (core/log.ts's LogEntry). */
interface AppLogLine {
  /** When: ms since 1970 (LogEntry.t). */
  time: number
  level: 'debug' | 'info' | 'warn' | 'error'
  /** In English; never a token, cookie or API key. */
  text: string
}

/** POST /v1/log's body: the script's lines the app hasn't had yet, oldest first, at most 50. */
interface AppLogRequest {
  lines: AppLogLine[]
}

/** POST /v1/log's reply: 200, how many lines the app kept (the rest past 50, or malformed ones, dropped). */
interface AppLogKept {
  ok: true
  kept: number
}

/** One post of a page download: the app finds what the script didn't send. */
interface AppQueuedPost {
  /** The post: its page, site and id (tags only when the script already had them). */
  post: AppPost
  /** The file's link, when the page had already found it; otherwise the app finds it (rule34's API with the key, else gallery-dl). */
  url?: string
  /** Sent as Referer while downloading. */
  referer?: string
}

/** POST /v1/posts's body: a page's posts, queued at once, for the app to download on its own. At most 200. */
interface AppPostsRequest {
  posts: AppQueuedPost[]
}

/** POST /v1/posts's reply: 202, a download id per post in the same order (for GET /v1/download/<id>), 0 for a post the app refused (malformed). */
interface AppPostsQueued {
  ok: true
  ids: number[]
}

/** A post by where it is: the site's host and its id there. */
interface AppPostKey {
  site: string
  id: string
  /**
   * The file's md5 (32 hex digits), when the script knows it (a Gelbooru
   * board's thumbnail is named after it): 'saved' for a file the app has
   * under any post. Since 2026-12-22.
   */
  md5?: string
}

/** POST /v1/known's body: the posts on a page, at most 500. */
interface AppKnownRequest {
  posts: AppPostKey[]
}

/**
 * What the app has of a post: 'saved' (its file is in the app's database),
 * 'queued' (waiting or downloading), 'failed' (its last download failed,
 * while the app runs) or 'none'.
 */
type AppPostKnown = 'saved' | 'queued' | 'failed' | 'none'

/** POST /v1/known's reply: 200, one per post in the same order. */
interface AppKnownPosts {
  ok: true
  known: AppPostKnown[]
}

/** POST /v1/cancel's body: download ids (from /v1/download or /v1/posts) to stop, waiting or running; at most 500. */
interface AppCancelRequest {
  ids: number[]
}

/** POST /v1/cancel's reply: 200, how many it stopped (one already done, failed or unknown doesn't count). */
interface AppCancelled {
  ok: true
  cancelled: number
}
