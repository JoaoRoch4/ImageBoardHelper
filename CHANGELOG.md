# Changelog

## 2.12.0

- The app buttons open OwlView (`com.rocha.owlview`), no longer the app it
  replaced (`com.example.qtmediaplayer`): **▶ Media Player**, and **⬇ App** and
  **⚡ 1080p** when the app's server doesn't answer. They need OwlView
  0.1.135, which takes the script's links by a type of their own, so Android
  doesn't ask whether to watch or to download

## 2.11.0

- **Connect** in the app's settings (OwlView 0.1.133) hands the address over
  by itself: it opens a page of the app's own, `http://127.x.y.z:port/connect`,
  where the script now runs too (`@include`), asks, checks that the app
  answers and keeps the address; `appBridge` goes on at the next page. The
  question is the browser's own dialog, since the script sends the app the
  site's login and any app could open such a page
- `appBridge` takes the app's address, `127.x.y.z:port`, in place of the
  token (2026-12-23): the app (OwlView 0.1.132) draws where its server is and
  shows it in its settings, with no fixed port in either code. The address is
  the secret too, sent back as the bearer, so the panel has one thing to
  type; a space for the colon, or `http://` before it, is taken. **Update the
  app and the script together**, and type the address once: the old token and
  port 8745 answer nothing any more

## 2.10.0

- The page also sends each card's file md5 with `POST /v1/known` (read off
  the thumbnail's name on rule34 and gelbooru, whose files are named by it;
  not on safebooru, whose names aren't the md5): the app answers `saved` for
  a file it keeps under any post, so the card shows ✓ and a page download
  skips it (2026-12-22, against downloads repeated in the app). Needs the
  app's 0.1.78; an older app ignores the field

## 2.9.1

- `appLog` is off by default: the script's log no longer goes to the app's
  log until it is switched on in the panel (2026-12-16, as the app's own log
  now starts off). Saved settings hold every option, so a script in use
  turns it off once on this update; switched on again, it stays on

## 2.9.0

- The page asks the app which of its posts it already has (`POST /v1/known`,
  a new route of the contract, with the app wanted): each card's ⬇ shows ✓
  for a post the app saved, … for one waiting or downloading there (asked
  again every few seconds until it ends) and ✕ for one that failed, after a
  reload too. **⬇ Download this page** leaves out what the app already has
  (2026-12-16: it sent the same posts again)
- To the app, the page download now lasts until the app has saved what it
  was sent, where the app can say: its ⏹ counts the posts the app saved, and
  the last line says how many it saved and why the rest failed
- ⏹ Stop works: it ends the run at once (a post on its way isn't sent) and
  cancels in the app every download the run sent it that isn't done
  (`POST /v1/cancel`, new); the cards cancelled go back to ⬇. Before, the
  run ended as soon as the posts were handed over, and the app went on with
  them
- `POST /v1/posts` answers 0 for a post the app refused: it goes one by one
  instead of being counted as queued
- An older app (404 on a route) isn't asked again until the next load, and
  the run counts each post done as it is handed over, as before

## 2.8.0

- **⬇ Download this page** hands the app every post in one request
  (`POST /v1/posts`, a new route of the contract, up to 200 a request),
  without reading their pages: the app finds each file and its tags itself
  (rule34's API with the key, else gallery-dl) and downloads them from its
  own queue. A file the page already found goes along. An older app (404)
  gets them one by one as before, until the next load
- One by one, to the app, no post page is read any more when the file is
  known: what the page already loaded, else rule34's API (another host, so
  the site's 429s on its pages don't hold the posts back), the post page
  last; the app looks the tags up itself. Four posts at a time, not two
  (2026-12-16: the page download went one post at a time)

## 2.7.0

- `appLog` (on; only with `appBridge`): the script's log goes to the app's
  own log too, by a new route of the contract, `POST /v1/log` (50 lines a
  request): every few seconds, warnings and errors at once, and what waits
  when the tab hides. Each line goes through `redact()` (`src/core/redact.ts`,
  tested in `tools/redact.test.mts`): never the app's token, a cookie or the
  API key. An older app (404) gets nothing more until the next load; while
  the app doesn't answer, the last 500 lines wait for it
- The page download's last line says how long it took and why the failures
  failed, counted (`done in 8.4 s — 28 of 42 posts to the app, 14 failed
  (10× no file found (post page: HTTP 429); 4× …)`), and each post sent to
  the app says where its file came from (the page's cache, the post page,
  rule34's API)

## 2.6.1

- A post page that fails to load is no longer remembered as empty for the
  page's life: the next ask (another page download, the viewer) reads it
  again. A 429 or 503 is asked again up to three times, after Retry-After
  or 2, 4, 8 s, and every other read waits with it
- The page download and the thumbnail ⬇ fall back to rule34's API (with
  the key) for the file when the post page gives none, and the log says why
  the page failed (`no file found (post page: HTTP 429)`) instead of a bare
  `no file found` (51 of 60 posts of a favorites page failed so)

## 2.6.0

- ⬇ on each thumbnail (`thumbDownload`, on by default): a tap downloads
  the post's own file without opening it (the original image, the GIF, the
  video), found in what the page already loaded or on the post page's
  Original image link. With `appBridge` on and the app answering it goes
  into the app's queue with its page and tags; otherwise Firefox saves it,
  as the viewer's 🦊⬇ does. The ⬇ shows the progress, then ✓ or ✕
- **⬇ Download this page** in the panel's new downloads section, at its top: every
  post on the page (the autopager's too, minus the ones already ✓), two at
  a time, into the app or into `.zip` files of up to 150 MB, so Firefox
  asks once per part instead of once per post. The zip is written by the
  script itself (`src/post/zip.ts`, stored files, no compression; tested in
  `tools/zip.test.mts`). ⏹ Stop keeps what was downloaded

## 2.5.0

- The app gets rule34's API key and the page's cookies from the script
  (`POST /v1/login`, new in the contract): once per page, when the app's
  server answers, and before a download through it. The app's gallery-dl
  and its tags' API (each tag with its type, without the post's page that
  Cloudflare challenges) then work. The HttpOnly cookies stay out: the
  script can't read them

## 2.4.0

- ⬇ App shows for pictures and GIFs too, once they load: the app downloads
  them with their post and tags, as it does videos. A picture on its sample
  fetches the original first (the next tap sends it), so the app keeps the
  full file. The intent link names the picture's own type (`image/jpeg`,
  `image/gif`…) instead of `video/*`

## 2.3.0

- The intent link of ⬇ App and ⚡ 1080p (when the app's server is off or
  doesn't answer) names the post too: the extras `POST_URL`, `POST_SITE`
  and `POST_ID`. The app asks gallery-dl for its tags, since an intent
  carries none

## 2.2.0

- ⬇ App and ⚡ 1080p through the app's server send the post with the file
  (`post` in `POST /v1/download`, `AppPost` in `types/qtmediaplayer.d.ts`):
  its page, site and id, and its tags by kind from the post page's sidebar
  (artist, character, copyright, metadata, general), with the rating and
  the source. The app keeps the tags with the file and doesn't download a
  post it already has. A page not read within 300 ms goes without tags,
  and the app asks gallery-dl for them. The intent link is unchanged

## 2.1.2

- The hold's slide (`holdRub`) reaches both ends of the video, on a
  thumbnail and in the post's player: from where a slide starts, the way
  to the right edge of the card (or the player) is what is left of the
  video, and the way to its left edge what came before, whatever its
  length. Until now the width under the finger spanned the whole video,
  at most 2 minutes, so a long video's ends were out of reach. The same
  rule as QtMediaPlayer's thumbnails (`rubTarget`, with the app's test
  cases in `tools/rub.test.mts`)

## 2.1.1

- The raw hold's mark is a small RAW square in the card's top left, under
  the resolution. On a favorite it stretched into a bar across the card,
  since the rule that moves the top-right marks away from the heart moved
  it too, and it sat under the resolution
- The resolution on a card is the size of the picture on show: the
  sample once the feed swaps it in, the raw file's once a hold brings it,
  and the sample's again when a second hold goes back
- The post viewer does the same: its SAMPLE / RAW button is a small RAW
  square, lit while the original shows, and beside it the size of the
  picture on show follows every swap

## 2.1.0

- Themes (`theme`, in the panel): the site's pages, the panel and the post
  viewer change together, at once. `normal` is the look so far (dark
  slate, teal and neon green); `gelbooru` puts it in gelbooru.com's blue;
  `oled` makes every ground pure black; `gray` is neutral greys with no
  hue; `qtmp` wears the QtMediaPlayer app's design (ash greys, white
  text, the blue-violet only on what is selected); `site` leaves the
  site's pages as the site draws them. Each site starts on its own look,
  `gelbooru` on gelbooru.com and `normal` elsewhere; the old dark theme
  switch (`siteTheme`), if it was off, becomes `site`. The tag kinds keep
  their colours in every theme
- A long recent search no longer stretches the search bar past the
  screen: on rule34's home page one of 160 characters spread it to three
  screens wide

## 2.0.1

- The script has a logo: the TypeScript hexagon wearing the Gelbooru
  fox's ears and tail, in TypeScript's blue. Violentmonkey shows it, and
  the READMEs open with it. It lives in `src/logo.svg` and `src/logo.png`,
  and `@icon` links the PNG at a fixed commit, as `@resource` does the
  decoder

## 2.0.0

A new major version for a new shape of the code, with nothing taken away:
first published for a few minutes as 1.21.0, the same script.

- The same features as 1.20.0, now built from source: the script's code
  lives in TypeScript modules in `src/`, joined into the one
  `image-board-helper.user.js` you install with their types erased and
  nothing else changed, so the file reads as `src/` does, comments
  included. `npm run build` makes it and `npm run check` fails when the
  committed file is not what `src/` builds (see Building in the README)
- The build proves what joining could break: erasing the types leaves the
  code's tokens and comments as they were, no two modules share a
  top-level name, no module reaches a global another one declares, and no
  value is read while loading before its module ran
- ESLint reads the TypeScript through typescript-eslint

## 1.20.0

- A ❤️ in the top right of every thumbnail already in your favorites, on
  rule34 (`likedBadge`, on): known as the page loads, from the favorites
  index, the posts favorited here and your own favorites page. Hold it half
  a second to unfavorite the post; a tap opens nothing and says how
- Favoriting or unfavoriting a post here keeps the favorites index up to
  date (`favAutoIndex`, on), from every way the script favorites: the
  double tap, the player's ♥, mass favorite and the ❤️ hold
- The resolution in each thumbnail's top left (`resBadge`, on). On rule34
  it comes from the site's API with your own key, pasted in the panel's
  rule34 API section, which gathers what needs the key and warns while
  there is none (kept in the script's storage only); without one, videos and opened
  posts still show theirs. Sizes are remembered per post
- `doubleTapLike` `quiet` now means no animation: the corner ❤️ marks the
  favorite instead of the ♥ badge

## 1.19.0

- Hold, then slide the finger to move the video (`holdRub`, on by
  default), on a thumbnail whose hold plays it (`holdVideo`, or a short
  clip at 2×) and in the post's player: sliding right moves it forward and
  left moves it back, from wherever it is; only how far the finger slides
  counts, not where it sits. The width under the finger spans the whole
  video, at most 2 minutes. The video waits on the frame while the finger
  moves (the nearest keyframe first, quick, then the exact frame) and plays
  on once the finger rests. On a thumbnail, lifting keeps that spot for the
  next hold (`holdResume`). In the player a sideways drag on the video
  moves it right away, with no hold first (a slide after the hold's 2×
  starts works too, and the 2× gives way); a paused video stays paused,
  lifting mid-slide plays on, and a quick flick (under 0.3 s) still
  changes the post
- A double tap in the middle of a post can like it instead of going
  fullscreen (`doubleTapCenter`: `fullscreen`, the default, or `like`), on
  videos (their middle third), images and GIFs: Instagram style, a ❤️
  grows over the post, shrinks back and vanishes, and it goes to the favorites, upvoted, as with ♡. A
  favorite already only gets the heart; a double tap never takes one back
- The double tap on a thumbnail (`doubleTapFav`) gets the same ❤️
  (`doubleTapLike`: `heart`, the default, or `quiet`, only the ♥ badge as
  before), sized to the thumbnail; it shows on a favorite already too
- The player's hold for 2× only answers in the middle third of the video,
  after 0.6 s instead of 0.4 s, so a drag that starts slowly no longer
  turns into 2×

## 1.18.0

- A hold that plays the video goes on where the last one lifted
  (`holdResume`, on by default): lift the finger and hold the same post
  again within a minute, and the video, sound included, picks up from that
  spot instead of 00:00. Meanwhile the thumbnail shows ⏮ with the time;
  tap it to drop the spot and start from the beginning on the next hold,
  and the thumbnail goes back to its own frame (after the minute, both
  happen by themselves). Applies to `holdVideo` and to the short clips
  played at 2×; the scene slideshows still start from 00:00
- A hold that plays shows 🔊 or 🔇 at the thumbnail's top left, until a
  minute after the lift: a tap switches `previewSound`, and unmutes a hold
  playing, since the tap is what lets Firefox allow sound

## 1.17.0

- Hold a GIF thumbnail half a second to build it again (`holdGif`, on by
  default): for one left broken, on its still, or failed while the network
  was down. Its retries, its failure and its remembered miss start over;
  the other GIFs on screen stop until it plays, then come back, and what is
  off screen is released. Works with inline GIFs off too, for that one GIF
- Sound in the hold preview (`previewSound`, off by default): when the hold
  plays the video (`holdVideo`, or a short clip at 2×), it plays with sound.
  Firefox allows it once the page has been tapped; before that it plays
  muted, as before. Lifting the finger mutes the cover again

## 1.16.4

- Free memory & cache (🗑) no longer leaves the page bare: the covers and GIFs
  on screen come back at once, freshly decoded, nearest the middle first. They
  used to stay on their stills until scrolled away and back
- It also keeps the URL cache and the image host, which hold no memory to
  speak of and are what brings an image back with one request; wiping them
  made every card walk its ladder of hosts and extensions again, which is
  what made the button slow. Clear host still drops both, and Redo thumbnails
  (↻) still forgets the remembered misses
- The URL cache also lives in the site's IndexedDB (its own database,
  `ibh-urls`), up to 20,000 files instead of the 1,500 that fit in
  `localStorage`, which keeps the newest. Each card asks for its entries as
  it is scanned, a batch at a time; a card already on screen at load waits
  for that answer at most 0.4 s before it walks the ladder. Expired entries
  and the oldest past the cap are swept 20 s after each page load, and the URL cache
  survives another script's `localStorage.clear()`
- `__ibh.urlIndex()` gives the IndexedDB side's size: entries, misses and the
  cap
- With inline GIFs off, a card taken for a video (tagged "animated" alone)
  that proved a GIF stays on its still: scrolling back to it, or the trash
  can of the 1.16.4 snapshot, played it anyway
- A cover still waiting for the URL cache's answer when a post opens no
  longer mounts under the post, where it took a video decoder from the viewer
- The cards on screen at load get that answer in time: the database opens as
  the script starts and the first read no longer waits behind the page's
  loading. In the snapshot it often came past the 0.4 s, and those cards
  walked their ladder anyway

## 1.16.3

- Favorites search on rule34 works again: the site no longer lets scripts
  read its `user_id` cookie, so the bar never showed (and 🔖, ♥ bulk mode and
  double tap to favorite went with it). The id now comes from the page: the
  My Favorites link of a listing, or one's own favorites page, which only its
  owner sees with Remove links
- The favorites index is saved as it is read, every few seconds, and a reload
  goes on where the read stopped: a first read of thousands of favorites
  (6,000: 123 pages, about two minutes) started over from page 1 on every
  reload until it got through in one go. The bar says when the index is not
  complete yet
- The index lives in the site's IndexedDB instead of Violentmonkey's storage,
  which Violentmonkey hands to the script on every page of the site (6,000
  favorites are ~7 MB). One kept in Violentmonkey's storage moves over once.
  Clearing the site's data now takes it: it is read again
- A search restored on an index older than 10 minutes shows its results at
  once, from the stored index; new favorites come in behind it and the search
  runs again with them. It used to wait for that refresh first

## 1.16.2

- Inline GIFs no longer get stuck on their still until the page is reloaded
  or a post opened and closed:
  - a GIF that leaves the screen while it downloads cancels the download, and
    its download slot goes on at once. It used to keep the slot until the
    whole file came (forever when the download stalled), and with the three
    slots held no other GIF, or sharper image, started
  - GIFs still downloading stop too when a post opens, when the tab goes to
    the background and when they are far off screen, like the playing ones
  - a GIF whose turn came while a finger was down on a video thumbnail
    starts when it lifts (it waited for another GIF to stop); with
    `memorySaver`, its 15 s sweep starts any such GIF at the latest
  - a scene preview that cannot start no longer pauses the GIFs on screen
- `__ibh.gifs()` in the console: download slots, turn queue, each GIF card's
  state, and what is holding them

## 1.16.1

- The hardware decoder's limit is now exactly the app's (`vreduce::fits` in
  QtMediaPlayer): the frame rate rounded before it counts, with no slack, so
  a 1080p at 60.6 fps is past it in both (the script let it through, and hid
  ⚡ 1080p on a video the app would convert). The slack for a rate counted
  while a hold plays stays where it is counted

## 1.16.0

- The hardware decoder's limit is 1080p60 by its rate too, not only
  1920×1088 by size: 489,600 macroblocks a second, so a 1080p at 120 fps is
  past it and a 720p at 120 fps is not. The frame rate comes from the
  keyframe index the slideshow already reads (exact), or, with `holdVideo`,
  from frames counted over the first second played
- A video past that decoder is never played by a hold: the keyframe
  slideshow is forced (seeking only when there is no index, as with WebM),
  including short clips with few keyframes, which played at 2× before
- `thumbBadges` (on): small, on video thumbnails, the duration in the
  bottom right corner and ⚠️ in the top right one when the video is past
  the decoder (found by its cover, its keyframe index or a hold); the mark
  also brings the ⚡ 1080p button to that post's ☰ menu

## 1.15.0

- `holdVideo` (off), with the hold gesture: holding a video thumbnail plays
  the video itself, from its start, muted, at 1× and looping, decoded by
  Firefox on the phone's hardware decoder instead of the scene slideshow on
  the CPU. A video past that decoder keeps the slideshow (straight to the
  keyframes when its cover already knows the size, else by seeking once its
  metadata says so). The slideshow's own settings hide while it is on

## 1.14.0

- The external player is now the author's own QtMediaPlayer app
  (`com.example.qtmediaplayer`) in place of VLC: ▶ Media Player in a video
  post's ☰ menu (`playerButton`, replacing `vlcButton`; the cone is gone)
- ⬇ App next to it: Android's share sheet, where the app's Download video
  saves the file (its yt-dlp). That is the way to the app's own 1080p
  conversion, which takes local files only and offers itself when one past
  the decoder opens; the modal's hint for such a video now points there
- The video reducer through the phone server is gone from the script
  (`videoReducer`, its token field and status): the app converts instead.
  The server keeps its routes
- `appBridge` (off): ⬇ App and ⚡ 1080p go to the app's own HTTP server on
  127.0.0.1:8745, with the token the app shows (kept with GM_setValue only),
  so the app downloads from the site's fast host with the site as Referer,
  and the page says when the file is saved, converting and converted. The
  contract is `types/qtmediaplayer.d.ts`; a 1.5 s timeout (Android freezes
  the app in the background) falls back to the intent link

## 1.13.0

- The player's capsule has a second row: ▶/❚❚, ♥ (favorite and upvote, as
  the top ♥ does; on a favorite it only says so, and taking it back stays
  with the top ♥), ⓘ (the sheet on its Info tab, closed by a second tap) and
  ⚙, a menu with the speed (0.5× to 2×, `playRate`) and how far a double tap
  on a side jumps (5, 10, 15 or 30 s, `seekStep`). Both are kept for every
  video and are also in the panel; the bar stays up while ⚙'s menu is open
- The site bar's kind waits for Search or Enter too, as the order does since
  1.12.1
- The VLC button shows VLC's traffic cone (a 29x36 PNG, inline) in place of ▶
- Downloads: they always went on when the modal moved to another post, but
  the button follows the post on screen, so they seemed to stop. The top bar
  now shows ⬇ with the count and progress of every download in flight, from
  any post; one that ends with the modal closed says so on the page; and the
  three-minute cap on a download is gone (a big video on a slow line was cut
  short): only 60 s without a byte ends one
- Holding 🔗 Copy link opens the post's file in a new tab (a tap still
  copies the link)
- The sheet's Copy all (every tag at once) is gone
- Motion: the ☰ sheet (tags, Info, comments) slides up from below and back
  down, the capsule sinks as it fades and rises as it comes back, the top bar
  rises out of fullscreen's way, and ⚙'s menu rises in; only transform and
  opacity, which the GPU composes. Android's "Remove animations" turns them off
- The smoke test counts a step that throws as a failure: it used to print
  "all checks passed" before the error

## 1.12.1

- The site bar's order (newest, score, random) no longer searches as soon
  as it changes: it waits for Search or Enter, so other fields can follow

## 1.12.0

- The OR field takes more than one group: `||` starts another, and each
  must hold, so `a b || c d` searches `( a ~ b ) ( c ~ d )`, (a or b) and
  (c or d). The site bar reads every group back from the address (it used
  to take only the first), the favorites search filters by each, and saved
  and recent searches keep them apart. A suggestion keeps a `||` typed
  against the word

## 1.11.1

- The one-column feed on the favorites pages takes the full width again:
  since 1.10.0 its rule caught only `.image-list > span.thumb`, and the
  favorites put each card in a bare span (with its Remove link), so the
  posts came out half as wide and cut on the left. The site profile now
  names the list's own children (`item`)
- The tag suggestion list scrolls under the finger: a tag goes in when the
  finger lifts without having moved (a tap or a hold), not as soon as it
  touches the list. The page no longer scrolls along at the list's ends,
  and a hold does not select the text

## 1.11.0

- Tag suggestions in the script's search bars (`searchSuggest`, on): while a
  word is typed, the site's own suggestion list (the one its search box
  uses: `/public/autocomplete.php` on rule34 and xbooru, `/autocomplete.php`
  on safebooru, `page=autocomplete2` on gelbooru) gives up to 10 tags under
  the field, with post counts and the kind's colour; a tap swaps the word,
  keeping its `-` or `~`. On the home page the bar had replaced the site's
  box and its suggestions with it
- The sites' own suggestion lists (rule34's Awesomplete, gelbooru's jQuery UI)
  get a background under the dark theme: they floated over the page see-through.
  The old fix for rule34's never worked, since a class rule loses to the
  theme's broad one; `:not(#ibh)` gives the new rules an ID's weight

## 1.10.1

- gelbooru.com: its ad boxes no longer take room. The scripts were blocked,
  but Clickadu's 300x250 spots (in fixed-size wrappers), the footer one and
  ExoClick's video slider stayed as empty or black boxes; each site's profile
  now lists its own ad boxes next to the shared ones. The sponsored link to an
  AI site (rule34's menu, the top of gelbooru) is hidden everywhere
- gelbooru.com wears its own blue as the accent (links, buttons, lines, the
  panel and the player) instead of the teal and neon green: the colours come
  from the site's profile

## 1.10.0

- gelbooru.com: the feed, the modal player, sharp thumbnails, covers, the
  search bar, the autopager, the hold slideshow and blockAds work there too.
  Its list is `.thumbnail-container > article.thumbnail-preview` instead of
  `.image-list > span.thumb`, so every selector the script used for the list
  now comes from one site profile (`LIST`, `CARD`); on the Gelbooru 0.2 sites
  nothing changes. blockAds lets through the one outside host its own scripts
  need (its jQuery, on ajax.googleapis.com). Videos there are WebM, so a hold
  seeks the file instead of the keyframe reel; favorites, votes, 🔖 and the
  favorites search stay rule34 only

## 1.9.0

- The modal player's controls in a glass capsule floating over the bottom of
  the video: current time, a thin seek bar (played in teal, downloaded in
  grey, a thumb that grows while dragged), length, sound and fullscreen as
  SVG icons in one stroke (no more 🔊 emoji), and a big ▶ in the middle of a
  paused video
- Seek bar preview from keyframes (`seekReel`, on): on the first drag the
  script reads the video's index and 40 evenly spread keyframes and decodes
  them in WebAssembly to the preview's size, so the nearest keyframe shows
  at once wherever the finger goes; the preview video, still seeking, takes
  over with the exact frame once it gets there. The log says how long the
  reel took (`seek preview: wasm reel of 40 scenes in … ms`)

## 1.8.1

- The site's ☰ menus (rule34's mobile layout) get a dark background of
  their own under the dark theme: it made every background transparent, so
  an open menu laid its links over the posts, crossed by green lines
- The site's title is centred in the header, out from under the « » page
  buttons in the top-left corner

## 1.8.0

- Ads blocked by the script itself (`blockAds`, on), so an ad blocker can
  stay off: a Content-Security-Policy put in the page's head before the
  body loads lets only the site's own scripts and frames load. ExoClick,
  TrafficStars, the popunder (on a host that changes name) and the
  affiliate iframe are not even downloaded, and CSS hides their empty slots.
  WebAssembly (the keyframe decoder), the site's inline scripts, devtools
  extensions and Cloudflare's CAPTCHA page keep working. The log says what
  was blocked (`ads: blocked …`)

## 1.7.0

- `__ibh.help()` and `__ibh.tail(n, filter)` for the console: the list of
  what `window.__ibh` offers, and the last log lines as text (a regular
  expression keeps only the matching ones). Both return text rather than
  printing it, so they also show in an on-phone console such as
  MobiDevTools, whose REPL shows what a call returns but never sees the
  page's console

## 1.6.0

- 🔗 Copy link in the post's ☰ menu (`copyLinkButton`, on): the link to the
  post's own file goes to the clipboard, the original (raw) for an image even
  with the sample on screen; a video's link points at rule34's origin host,
  since the fast one serves videos only with the site as Referer

## 1.5.1

- Only ▶ VLC stays (`vlcButton`, replacing `externalPlayers`): mpv opened and
  closed at once, since rule34's fast host refuses it without the site as
  Referer, which mpv only sends with a line in its own config

## 1.5.0

- ▶ mpv and ▶ VLC in a video post's ☰ menu (`externalPlayers`, on): the video
  opens in that Android app from where the modal was, through an intent
  link. Native decoding on every core plays videos past the phone's hardware
  decoder, and the modal points there when one opens. mpv needs
  `referrer=https://rule34.xxx/` in its mpv.conf for rule34's fast host; VLC
  for Android has no referrer setting and gets the slower origin host

## 1.4.1

- The keyframe reel takes any video with three or more keyframes, even with
  fewer than the scenes asked: 40 s and 33 s clips with 8 keyframes for 20
  scenes went to seeking, about a second a scene with half of them late,
  while a reel shows each of its scenes at once. Clips with one or two still
  play at 2×

## 1.4.0

- The keyframe reel decodes its frames in WebAssembly (`wasmDecode`, on):
  FFmpeg's H.264 decoder, built from source by `wasm/build.sh`, draws each
  keyframe straight into a canvas scaled to the card. No video element and no
  hardware decoder slot, and it decodes past the hardware's 1920×1088 too;
  the next frame decodes while the current one is on screen. Streams it
  cannot take (not H.264, odd pixel formats) play in a video as before
- New grant `GM_getResourceURL` and one `@resource`, the decoder, pinned to a
  commit: Violentmonkey asks to confirm the update once

## 1.3.1

- Hold slideshow: a short clip (up to 30 s) with too few keyframes for a
  reel now plays, muted, at 2× and looping, instead of seeking (an 11 s
  1440×1708 clip showed no scene in 5 s); past the hardware decoder, a reel
  is made even from a few keyframes
- The reel's first read takes 256 KB, so most indexes come in one request,
  and only the missing part of a bigger one is read after it
- The slideshow log line names the post

## 1.3.0

- Double tap a thumbnail on rule34 (logged in) to favorite and upvote the
  post without opening it (`doubleTapFav`, on); it gets the same ♥ mark as
  mass favorite. A single tap still opens the post, about 0.3 s later, the
  wait for a second tap. Thumbnails no longer take the browser's double-tap
  zoom

## 1.2.0

- Hold slideshow from keyframes (`slideReel`, on): for MP4s the script reads
  the file's index, fetches only the keyframe at or before each scene with
  Range requests, and packs them into a small MP4 played from memory in one
  video. Every scene is then a local seek to a single frame, with one decoder
  instead of two; the frames come out identical to the file's. The last four
  reels are kept for another hold (Free memory drops them). WebM, clips with
  too few keyframes and any failure fall back to seeking as before
- Each hold logs what it cost: the wait for the first scene, the time between
  scenes against the dwell, how many came late, and how the frames were read

## 1.1.0

- 👁 button bottom left, beside ◐ (`eyeButton`): one tap hides every other
  floating button, the panel's ◐ included, for a page with nothing over it;
  the next brings them back. Remembered across pages (`buttonsHidden`), and
  hiding leaves mass favorite, whose ♥ goes away with the rest

## 1.0.1

- tbib and realbooru are out of `@match` for now: their listing pages do not
  use `.image-list`, so the search bar never showed up and the feed and the
  autopager did nothing there (found with the smoke test)
- The ↻ button's log line no longer says "(asked by another tab)": it reads
  "(before redoing the thumbnails)"

## 1.0.0

- Standalone: the script now works on its own, on the pages of Gelbooru 0.2
  boards (rule34.xxx, safebooru, tbib, xbooru, realbooru), and no longer
  supports Yande.re Masonry. The companion version stays in the
  `masonry-companion` branch
- Gone with Masonry support: sharp thumbnails (`sharpThumbs`), the Fancybox
  repair (`fixFancybox`), the gesture layer (`gestures`), the rule34 API path
  and its account filters (`forceRule34Api`), and the `@match` lines of the
  boards only Masonry served (yande.re, konachan, danbooru, gelbooru.com and
  others)
- The storage bridge is now part of the script: the lists (Watch later, the
  favorites index, saved searches) and the copy of the settings live in its
  own Violentmonkey storage, and ⬇ Download saves files by itself. The first
  run brings the lists over from the bridge (or from the site's data, without
  it) before anything is read or written; uninstall the bridge after that
- Grants: `GM_getValue`, `GM_setValue`, `GM_xmlhttpRequest` (`@connect *`;
  files still come only from the site's own hosts) and `unsafeWindow`
  (`window.__ibh` stays on the page's window). Still `@inject-into page`
- `__ibh.stored()` gives the size of each stored list and the move-in state;
  `__ibh.moveAgain()` merges the bridge's lists in once more

## 0.64.0

- OR field in both search bars: tags typed apart by spaces become one
  either-of group, `( dog ~ horse ~ feral )` in the site's search (read back
  from the address too) and `a ~ b` in the favorites search. Saved and
  recent searches keep it

## 0.63.1

- The site search bar orders at random too (`sort:random`)

## 0.63.0

- The search bar (tags, kind, order, minimum score, saved searches) also on
  the site's home page, in place of its plain search box
- The top-right buttons pack against the right edge, whichever show: on the
  home page 🔖 alone floated over the logo

## 0.62.1

- The top buttons (« » on the left, 🔖 ♥ 🕒 on the right) sit against the
  top edge: lower down they covered the site's search field

## 0.62.0

- 🔖 button top right, beside ♥ and 🕒 (`favsButton`, on): opens your
  favorites page. rule34, logged in

## 0.61.0

- ↻ button beside the trash can (`redoButton`, on): frees memory first
  (everything this tab holds, the URL cache too), then redoes every
  thumbnail, failures included; lit while it works. This tab only

## 0.60.2

- The « » page buttons moved to the top-left corner, across from 🕒 and ♥

## 0.60.1

- Comments: ▲ upvotes a comment (the site's own call; the answer is the new
  score, and votes are remembered on the device, lit on the next visit), and
  the author's name opens their profile in a new tab

## 0.60.0

- Comments tab in the modal's ☰ menu, next to Tags and Info: the post's
  comments (author, date, score, text) read from the post page the script
  already fetches, with their count on the tab; the site gives ten a page,
  and More comments follows its cursor for the next ten. Comments under your
  account's comment threshold stay hidden, as on the site

## 0.59.2

- Holding a modal image half a second opens the ☰ menu (tags and info, on
  the last tab used); moving or pinching cancels. Videos keep their hold
  for 2× speed

## 0.59.1

- Double tap on a modal image toggles fullscreen, as on videos; zoomed in,
  it first comes back to 1x. Zooming is the pinch

## 0.59.0

- A SAMPLE / RAW button in the modal, bottom left, for images that have a
  sample: it shows which is on screen, a tap on SAMPLE loads the original
  without zooming (RAW… while it loads), a tap on RAW goes back to the
  sample, and after that the zoom no longer swaps it on its own. Hidden for
  videos, GIFs and posts without a sample

## 0.58.3

- Holding an image that already shows its original (a post without a
  sample) says so instead of fetching the same file again: 2 of the 3 posts
  held in a test were such posts, where the raw file changed nothing

## 0.58.2

- The modal's download button reads "Download raw": it has saved the
  original file since 0.56.0, even with the sample on screen

## 0.58.1

- Holding a RAW image again undoes it: back to the sample (or the thumbnail),
  or the download in flight called off

## 0.58.0

- Hold an image on site pages for its raw file (`holdRaw`, on): half a
  second swaps the original in place of the sample, for the small print of a
  comic, with a RAW… / RAW badge in the corner. The release opens nothing,
  scrolling or pinching cancels, and the long-press menu stays out of the
  way on image thumbnails. Measured on touch events, which Firefox for
  Android keeps sending through a long press

## 0.57.1

- Comics load fast on site pages and stay legible: with Original thumbnails
  on, the feed fetched the original even where the sample shows as much as
  the screen can (measured: a comic page 705 KB as a sample against a 51 MB
  PNG original, another 2 MB against 31 MB). The sample, 850 px wide, is now
  taken whenever it covers the image's width on screen in device pixels (on
  a phone, every feed image); the original only where the box is wider, as
  on a desktop screen. Zooming in the modal still brings the original

## 0.57.0

- Feed upgrades race their candidates too (samples first, then originals):
  trying them in turn held one of the three download slots ~0.5 s per wrong
  extension, ~1.5 s per post without a sample
- The upgrade queue serves the image nearest the screen first, and puts back
  what a fast scroll left two screens behind, instead of downloading in the
  order the images came near
- The modal's image downloads ask for high priority
- The slideshow's second video fetches only the ranges it seeks to: both
  videos downloaded the whole file, halving each one's speed
- Video covers past a mid-range hardware decoder (over 1920×1088) give way
  to the poster frame: decoding even one frame of them fell to the CPU
- Download of an image shown as a sample takes the original from the fast
  host: the post page links videos on api-cdn-mp4, measured at 0.4–0.6 MB/s
  against 6–7 MB/s for the same file on api-cdn (Cloudflare)

## 0.56.0

- Images open much faster in the modal. Measured on rule34: the modal fetched
  the original (a PNG post: 39 MB against a 117 KB sample, over a minute on
  the phone) and tried extensions one by one, each miss costing ~0.5 s
  (.jpeg came after two). Now:
  - the sample shows first and the original loads when you zoom in, the zoom
    kept (`modalOriginal`: on zoom, or always); Download still saves the
    original (from the cache or the post page's Original image link)
  - candidate URLs load at once and the first to arrive wins, so wrong
    extensions cost nothing; a big original never loads beside its sample
  - what the page already found for a post (its sample, or its original
    when there is no sample) is used directly
  - the Info tab marks a sample on screen

## 0.55.0

- The autopager covers search listings too, not only favorites: the next
  page loads as the bottom nears and its thumbnails join the list (covers,
  feed, modal and swipe carry on). The next address comes from the paginator
  of each page fetched, so it works whatever the page size. Off Masonry,
  which scrolls on its own

## 0.54.0

- Tabs in the modal's ☰ menu: Tags, and Info with the file's kind,
  resolution (flagged above 1080p, where mid-range phones decode in
  software), format and duration, the frames playback has dropped so far
  (measured by the video), and the post page's statistics (id, posted, by,
  source, rating, score). MediaCapabilities was tried and left out: Firefox
  for Android calls even 4K smooth on a phone whose decoder stops at 1088p
- A tap outside the ☰ menu closes it and does nothing else; a tap outside
  the ◐ panel closes the panel

## 0.53.0

- At most 3 GIFs animate at once (`gifMaxLive`, 1 to 10 from the panel, at
  once): each animated GIF keeps all its frames decoded, and past a few the
  phone runs out of memory and Firefox drops them. The rest wait as stills,
  nearest the middle of the screen first, and start as others scroll away

## 0.52.0

- Mass favorite (`bulkFavButton`, on): a ♥ button next to 🕒 turns on a mode
  where a tap on a thumbnail favorites and upvotes the post on the spot,
  like the site's own heart, instead of opening it; the thumbnail gets a ♥
  mark (✕ when it fails). Tap ♥ again to leave. rule34, logged in
- The ★ sort-by-score button is retired (`sortButton` removed): the search
  bar orders by score

## 0.51.0

- Searches save themselves: every search a bar runs joins its Recent
  searches list (15 per bar, no repeats; on the site bar also a search opened
  from a tag link). ☆ now marks a Favorite search, and its list is Favorite
  searches

## 0.50.0 (bridge 1.6.0)

- Saved searches in both search bars: ☆ Save keeps the search on screen
  (text, kind, order, minimum score), ★ Saved when it is already kept (a tap
  removes it), and the Saved searches list runs one with a tap
- The favorites bar remembers its last search: the next visit shows it
  again, results included, until Clear
- Stored with the lists (the storage bridge, or the site's IndexedDB)

## 0.49.0

- Search bar on the site's listing pages (`siteSearch`, on), with the
  favorites bar's look: tags, kind (images, videos, GIFs, animated), order
  (newest or score) and minimum score. It builds the site's own search
  (`-animated -video -gif`, `video`, `( gif ~ animated_gif )`,
  `( animated ~ video ~ gif )`, `score:>=N`, `sort:score`) and reads it back
  from the address, so it always shows the search on screen
- Favorites search has a minimum score field

## 0.48.2

- Favorites search filters by kind: all, images, videos, GIFs, or animated
  (video or GIF), read from the tags in the index. Picking a kind searches at
  once, so a kind alone lists every video or every GIF in your favorites

## 0.48.1

- The favorites search bar and the autopager show up: building the bar's
  status line passed plain strings where the element helper took only nodes,
  which threw on every page change and stopped the autopager behind it

## 0.48.0

- Autopager on favorites pages (`favAutopager`, on): the next page loads as
  the bottom nears and its thumbnails join the list, so covers, the feed,
  the modal and its swipe carry on through them (the swipe pulls the next
  page in three posts before the end). Autopager extensions fail there
  because the favorites paginator navigates from `onclick`, with no real
  link. Any user's favorites; paused while search results are on show

## 0.47.2

- The settings copy no longer needs the storage bridge: it lives in the
  site's IndexedDB, which `localStorage.clear()` leaves alone (the bridge
  keeps one too when installed). Without the bridge, the Watch later list
  and the favorites index also go to IndexedDB instead of `localStorage`,
  with room for a large index; what an older version stored moves over

## 0.47.1 (bridge 1.5.0)

- Settings survive another script clearing the site's `localStorage` (the
  "Rule34 Favorites Search" reset does): the storage bridge keeps a copy,
  and a page that finds the settings gone restores it and reloads once

## 0.47.0 (bridge 1.4.0)

- Favorites search on your own rule34 favorites page (`favSearch`, on): a
  search bar with `tag`, `-tag`, `tag*`, `a ~ b` and `score:>10`, sorted by
  newest, oldest, score or random. An index of every favorite (id,
  thumbnail, tags, score) is read once from the favorites pages, one page at
  a time, and kept by the storage bridge; later visits read only the new
  ones (the site lists the newest first), and Rebuild reads everything
  again. Results go into the page's own list as the site's thumbnails, so
  the feed, covers, the modal, its swipe, Watch later and Download work on
  them; Clear brings the page back. Replaces the "Rule34 Favorites Search"
  userscript, which empties the page to show its results and clears
  `localStorage` on reset

## 0.46.3

- ⬇ Download has a cooldown: while the post downloads the button spins with
  the progress (45%) and stays disabled, then shows ✓ for a moment; it
  follows the post on screen, so swiping back to one still downloading shows
  its progress

## 0.46.2 (bridge 1.3.0)

- Download shows its progress ("Downloading… 45%"): a 39 MB PNG took long
  enough to look stuck, and each extra tap started another copy. A second tap
  on a post already downloading now only says so

## 0.46.1 (bridge 1.2.1)

- Video downloads work: rule34's video host answers 403 to a request without
  the site as `Referer` (measured: 403 without, 206 with), which the browser
  sends when it plays the video and the extension did not. The bridge sends it

## 0.46.1

- Download saves on Firefox for Android (bridge 1.2.0): `GM_download` showed
  the save prompt but revoked its `blob:` link at once, so confirming saved
  nothing. The bridge now fetches the file with `GM_xmlhttpRequest` and keeps
  the link alive for two minutes, long enough to confirm the prompt

## 0.46.0

- ⬇ Download in the modal's ☰ menu: saves the post's own file (original
  image, GIF or video, once it has loaded) to Downloads as `SITE_ID.ext`,
  posts opened from Watch later included. The storage bridge does the saving
  (bridge 1.1.0, `GM_download`): a page script cannot save a file from the
  image hosts, which send no CORS headers. Without the bridge the file opens
  in a new tab, to be saved with a long press

## 0.45.3

- Sharp pictures in the Watch later grid: tiles scrolling into view swap the
  small thumbnail for the sample (images, GIFs) or the full-size poster frame
  (videos), sharing the page's three download slots and URL cache. The grid
  is emptied when the modal closes, freeing its pictures

## 0.45.2

- The 🕒 Watch later button moved to the top-right corner, on its own, below
  the site's header icons

## 0.45.1

- Without the storage bridge, the note under the Watch later list is a link
  to install it (Violentmonkey opens its install page). `@require` cannot do
  it: it pastes the code into this script, under its `@grant none`, where the
  storage is out of reach

## 0.45.0

- Watch later list on site pages: ☰ in a post has a 🕒 Watch later button
  (✓ when the post is in the list; a tap again removes it), and a 🕒 button
  with the floating ones (`laterButton`, on) opens the list as a grid in the
  modal. A tap opens a post, the swipe walks the list, ✕ on a tile removes it.
  Up to 500 posts, newest first
- New companion script, `ibh-storage-bridge.user.js`: with it installed, the
  list lives in Violentmonkey's own storage on the device and survives
  clearing the site's data. The main script keeps `@grant none` and talks to
  it through events on `window`; without the bridge the list stays in the
  site's `localStorage`, and moves into Violentmonkey the first time the
  bridge answers

## 0.44.0

- Feed columns and layout on site pages, from the panel while the feed is on,
  applied at once: `feedColumns` automatic (as many 170px columns as the screen
  holds) or 1 to 4, and `feedLayout` masonry (whole images in columns) or grid
  (even square tiles, cropped to fill). One column stays the full-width feed
- ‹ › in the feed go by position on screen, so they also step right when the
  posts run down columns

## 0.43.1

- The one-column feed switch applies at once, no reload: its CSS hangs on a
  class on `<html>`, the post at the top of the screen stays in place when the
  layout changes, and turning it on starts the sharp images right away

## 0.43.0

- rule34 on Masonry is automatic: with an API credential set in Masonry, the
  API path (correct file URLs and types) is used and the account's own
  filters are applied by the script, so nothing is lost. The site keeps them
  in cookies the page can read (`tag_blacklist`, `filter_ai`, `post_threshold`);
  Masonry's booru client fetches the API with the page's `fetch`, and the
  answer is filtered before it parses it. Without a credential the scraper
  stays, as before. The "Force API" switch is gone from the panel
  (`__ibh.set('forceRule34Api', false)` still turns it off)

## 0.42.1

- The floating buttons hide while the panel is open: they sat over its bottom
  row and covered Reload
- The trash-can button also shows with the panel turned off

## 0.42.0

- Trash-can shortcut button with the floating buttons (`freeButton`, on): one
  tap runs Free memory & cache, the same as the panel's button (other tabs of
  the site included), and it lights up while it works. Shows on Masonry and
  site pages alike; turning it on or off in the panel applies at once

## 0.41.2

- Holding a tag works every time: an event log on the phone showed Firefox
  cancelling the pointer ~110 ms into some long presses (a trembling finger
  reads as a scroll of the sheet), with no context menu and no pointerup.
  Touch holds are now measured on touch events, which go on regardless: long
  enough, the finger nearly still and the sheet not scrolled

## 0.41.1

- Holding a tag opens its search more reliably on Firefox for Android: a long
  press there becomes a context menu and may cancel the pointer before any
  pointerup, so the hold also counts from the context menu event and the tab
  opens from touchend as well

## 0.41.0

- Tags menu: holding a tag opens its search in a new tab (a tap still copies
  it); the chip lights up once held long enough
- ↗ (open the post page) opens it in a new tab, so the modal and the page
  stay where they are

## 0.40.3

- Site theme lines in neon green (`#39ff14`): element borders, fields,
  buttons, paginator links, separators and the focus ring

## 0.40.2

- More contrast in the site theme: fields, buttons and paginator links stand
  on a lighter surface with a border that reads against the page, buttons in
  teal, a teal ring on the focused field, brighter text and placeholders

## 0.40.1

- Site theme a little lighter: dark slate background (`#182125`) instead of
  near-black, with fields and borders lightened to match

## 0.40.0

- The modal's dark theme on the site's own pages (`siteTheme`, on; applies at
  once from the panel): near-black background, light text, teal links,
  buttons, fields and paginator, and the sidebar's tag kinds in the tags
  menu's colours. Masonry keeps its own interface; images, videos and the
  thumbnails' blue video frame are left alone

## 0.39.0

- ☰ menu in the modal (in the place of ↗, which moved into it): a sheet with
  the post's tags as a grid, artist, character and copyright first, each kind
  in its colour. A tap copies a tag, "Copy all" the whole list, ready to paste
  in a search. The thumbnail's tags show at once; the post page (already
  fetched for the favorite state) replaces them with the full list by kind.
  The menu follows the post while you swipe

## 0.38.2

- A tap on the empty area around a modal image closes the modal again: since
  images fit by `object-fit`, the black bars around them were part of the
  image and swallowed the tap

## 0.38.1

- Double-tap in the centre of the modal player toggles fullscreen, like
  YouTube; the sides still seek ±5 s

## 0.38.0

- Fullscreen button at the bottom right of the modal player, like YouTube's:
  it enters fullscreen (turning the screen for a wide video) and, in
  fullscreen, where the top bar is hidden, its icon changes and it exits

## 0.37.1

- Modal images fit the screen whole in either orientation: an image was drawn
  at full width, so in landscape a portrait image came out two to three
  screens tall with its top and bottom cut off. Only comics (more than 2.2
  times taller than wide) go full width and scroll now, and the fit is redone
  when the screen turns

## 0.37.0

- ↻ button in the modal turns the screen to the other orientation, for any
  post (image, GIF or video), and keeps it while you swipe through posts;
  pressed again it turns back. Firefox locks the orientation only in
  fullscreen, so the press enters fullscreen first; leaving fullscreen or
  closing returns to the automatic rule (landscape for wide videos)

## 0.36.3

- Closing the modal keeps the page on the last post shown: leaving the
  modal's history entry let Firefox put back the scroll it had saved (often
  the top), over the scroll that followed the modal. Scroll restoration is now
  manual while the modal is open, and the page is placed after the back step
## 0.36.2

- The page scrolls along under the modal: each step centres the post's
  thumbnail, so after going far the page is already there on close. Covers,
  GIFs and upgrades hold off while the modal is open, so the scroll loads
  nothing underneath; what is on screen comes back on close
## 0.36.1

- Modal ▲ lit for favorites too: the site never shows a past vote, but its
  own heart votes up as it favorites, so a favorite counts as upvoted. The
  modal's ♡ now votes up as it adds a favorite, the same way
## 0.36.0

- Modal ♡ and ▲ show the post's real state:
  - favorite: read from the post page (its heart icon), in the background, so
    a post already in your favorites shows ♥; posts on your own favorites page
    need no lookup, and the next post's state is fetched with the preload
  - upvote: the site keeps no visible trace of a vote, so votes made from the
    modal or from the site's own vote links are remembered per site (up to
    5000)
  - a lit ♥ pressed again removes the favorite, as the site's own heart does
## 0.35.0

- Next post loaded in the modal (`modalPreload`, on): once the post on screen
  has loaded, the next one in the direction of travel is fetched. An image or
  GIF is downloaded and decoded, so the swipe shows it at once instead of the
  thumbnail; a video gets its host found and its header read, so the swipe
  skips walking the hosts. One post ahead only, it shares the three download
  slots, and it is dropped when the modal moves on, closes or Free memory runs

## 0.34.3

- Hold slideshow always starts at 00:00 and steps from there (0%, 10% … 90%
  with the default jump). It used to start past the cover's frame (45%), which
  looked like a random time

## 0.34.2

- Cover count kept right during a scene preview: every cover the script
  closed was seen again as "removed from the page" and triggered a recount
  that left out the decoders lent to the preview, so covers could open past
  the phone's limit mid-preview. Videos already unloaded are now skipped, and
  the recount includes the lent decoders. The log no longer repeats
  "unloaded 1 videos removed from the page" for each closed cover

## 0.34.1

- At most three image downloads at a time, GIFs and sample/original upgrades
  together (upgrades alone used to run six, GIFs had no limit). A GIF waiting
  for a slot goes before queued upgrades

## 0.34.0

- Constant memory cleanup (part of `memorySaver`):
  - off-screen images, GIFs and covers are swept every 15 s and whenever a
    scroll ends, catching what the observers miss when the grid reflows
  - a hidden tab parks its covers and GIFs (a background tab decodes nothing
    anyway) and brings back the ones on screen when it is shown again
  - a scene preview frees memory before it starts: off-screen work is
    released and GIFs on screen stop until the preview ends
- Unloading every cover (modal, leaving the page, Free memory) no longer lets
  a queued cover take each slot as it is freed

## 0.33.0

- Hold slideshow jump and seconds are adjustable in the panel (shown in hold
  mode): `slideStep` jumps 5%, 10%, 20% or 25% of the video between scenes (20,
  10, 5 or 4 scenes per loop), and `slideDwell` keeps each scene 0.1 to 1 s.
  Both apply from the next hold, no reload

## 0.32.0

- Hold slideshow loads scenes in parallel: a second, hidden video seeks and
  downloads the next scene while the current one is on screen, and the two
  swap by opacity, so a scene shows as soon as the dwell ends instead of after
  a fresh seek. The helper borrows a decoder like the shared preview does
  (closing another card's cover if every slot is taken), and the slideshow
  carries on with one video if no decoder is free

## 0.31.2

- Faster hold slideshow:
  - 0.2 s per scene (was 0.3 s), and the hold starts after 0.2 s (was 0.25 s)
  - scenes not downloaded yet are fetched at once; the 180 ms wait that keeps a
    moving finger from queuing seeks does not apply when no finger is moving
  - on a card with a cover, the slideshow starts from the scene after the
    cover's frame, where the file is already downloaded, instead of from 5%
  - a scene still loading after 1.5 s is passed over (was 2.5 s)

## 0.31.1

- Faster hold slideshow: each scene now stays 0.3 s once painted (was 0.6 s)

## 0.31.0

- Scene preview gesture is now an option (`scrubMode`, panel select): drag
  sideways as before, or hold a video thumbnail still for 0.25 s to play its
  scenes as a slideshow, 5% to 95% in order and looping, each shown 0.6 s once
  painted. Lifting the finger stops it without opening the post; moving before
  the hold starts still scrolls. In hold mode the long-press menu is blocked on
  video thumbnails

## 0.30.4

- Faster scrub frames: a seek into a part of the file not downloaded yet took
  4-5 s on the phone (about 500 KB/s, a large chunk fetched per seek), so the
  frame lagged far behind the bar. A buffered target is now seeked at once;
  otherwise the seek waits until the finger rests (180 ms) and fetches only
  that spot instead of every position crossed. Scrubbing a cover switches it to
  download the whole file, so it answers instantly as it fills in

## 0.30.3

- Scrub bar and time show on site pages: they were inserted right after the
  picture, before the card's cover video, which then painted over them. They
  now sit on top (`z-index`), so the bar and time follow the finger while the
  scenes change

## 0.30.2

- Scrub on site pages: the thumbnail is an `<img>` in a link, and a sideways
  drag started the browser's drag-and-drop, which cancelled the touch, so the
  bar showed once and vanished (Masonry's CSS backgrounds were unaffected).
  Video thumbnails are no longer draggable and `dragstart` is cancelled on them

## 0.30.1

- Scene preview follows the finger: fastSeek lands on the nearest keyframe,
  and short clips often have one every several seconds, so the frame barely
  changed during a drag. Clips up to a minute now seek exactly; longer ones use
  fastSeek while the finger moves and an exact seek once it rests (150 ms)

## 0.30.0

- Scene preview, written from scratch (`videoScrub`, on):
  - dragging a finger sideways across a video thumbnail shows its scenes, with
    a progress bar and the time; vertical drags still scroll, and the click
    after a drag does not open the post or the modal
  - in the modal, dragging the seek bar shows a preview box with the frame and
    time above the finger; the main video jumps once, on release
- Both use the card's own cover when it is loaded, otherwise a single shared
  preview video (the URL cache's winner first), so a preview never costs more
  than one decoder; with every cover slot taken it borrows the farthest
  cover's and gives it back on release. Seeks use fastSeek, one at a time

## 0.29.1

- Modal video controls are lighter (80% opacity, fainter background) and fade
  after 2 s without interaction while playing; they stay up while paused or
  while seeking. With them hidden, a tap on the video only brings them back;
  with them shown, it plays or pauses as before

## 0.29.0

- Modal video has its own controls — play/pause, time, a draggable seek bar
  and sound — always visible on the bottom strip, fullscreen included. The
  native controls are gone: they swallowed touches and their bar stayed hidden
  behind the gesture layer, worst in fullscreen
- Fullscreen shows only the post: the bar and the ‹ › buttons hide; a single
  tap on an image toggles them (double tap is still zoom). Video keeps its
  controls visible
- Fullscreen video that Firefox turns back to portrait is locked to landscape
  again

## 0.28.5

- The modal's ⛶ fullscreen now works for images and GIFs too: fullscreen goes
  to the whole modal, so the bar, swipes, zoom and the video's gesture layer
  all come along. The native video fullscreen button is handed to the modal
  the same way. Landscape is locked only while a wide video is shown; swiping
  to an image unlocks it and no longer leaves fullscreen

## 0.28.4

- Modal: posts whose only clue is the "animated" tag (no gif, no video/mp4/webm,
  no `.webm-thumb`) load the video and probe the `.gif` at the same time;
  whichever answers first wins and the other is cancelled. GIFs that took about
  3 s (every video host answering "missing" first) now show in about the time
  of one request

## 0.28.3

- Modal: a post treated as video (tag "animated" without "gif") whose video
  files all come back missing now falls back to its `.gif` instead of showing
  "No video with supported format and MIME type found"; the outcome is cached,
  so the next open goes straight to the GIF. Network and decoder errors still
  show the failure, since they say nothing about the file

## 0.28.2

- URL cache no longer trusts a single run of failures: a Wi-Fi handoff fails
  every ladder in flight, and the misses it wrote hid real files for a day —
  worst for covers, where it marked the post as a GIF and the modal then opened
  a video as a still. Now nothing is stored while offline, a video network
  error (code 2) is never a miss and never makes a cover fall back to GIF, and
  a miss is honoured only when it repeats at least a minute later
- A cover remounting with the same winning URL no longer reschedules a write
  of the whole cache

## 0.28.1

- Broken GIFs are rebuilt: after the swap the `<img>` is watched, and an error
  or a "load" with zero width (how a dropped decode shows up under memory
  pressure) frees what is off screen — upgraded images back to the thumbnail,
  other GIFs stilled, covers closed — then loads the GIF again, twice at most.
  The modal's GIF is reloaded the same way. CSS backgrounds (Masonry's default
  `<v-img>` layout) give no signal, so they are not covered

## 0.28.0

- URL cache (`urlCache`, on): the winning candidate URL is remembered per kind
  (original, sample, poster, GIF, video) and file hash, plus "nothing loads"
  for a day. Upgrades, covers, inline GIFs and the modal put the remembered URL
  first; if it fails the full ladder runs behind it and the new winner replaces
  it. A decode error ("no decoder free") is never stored as a miss. Expired
  entries delete themselves on load and on every write; at most 1500 are kept,
  oldest out first, and writes are batched every 3 s and on pagehide.
  Redo thumbnails drops the stored misses; Clear host and Free memory & cache
  drop everything. Console: `__ibh.urlCache()`, `__ibh.clearUrlCache()`

## 0.27.1

- Video gestures in fullscreen: the native controls' fullscreen button puts
  the bare `<video>` in fullscreen, leaving the gesture layer behind, so double
  tap, hold and tap did nothing there. Fullscreen is now handed to the wrapper
  holding the video and the layer, with the video filling it so the native
  controls stay on the bottom strip. A ⛶ button in the modal bar enters it
  directly. Swiping to an image leaves fullscreen

## 0.27.0

- Opening the modal unloads the page underneath: video covers close, animated
  GIFs go back to their still, upgraded images return to the thumbnail with
  their heights held, and pending upgrades are dropped (one finishing while the
  modal is open is discarded). On close, whatever is on screen loads again

## 0.26.0

- Feed buttons gain ⤓ (bottom of the page) and « » (previous/next page), now in
  two rows. The page buttons follow the site's own paginator, reading the
  address from href or, on favorites, from the onclick; without one they step
  pid by the number of posts on the page. « is dimmed on the first page

## 0.25.2

- Fix: video gestures in the modal never fired with a real finger. Firefox's
  native video controls swallow touches on the video and only toggle their
  bar; the synthetic test events had been dispatched straight to the element.
  A transparent layer over the video now takes the gestures (tap to play or
  pause, hold for 2x, double-tap a side for ±5 s, swipes), leaving the bottom
  strip uncovered so real taps there still reach the native controls

## 0.25.1

- Wide videos are no longer turned with CSS outside fullscreen; only the
  player's own fullscreen turns the screen to landscape. Swipes and taps use
  plain screen directions again
- Hold for 2x: the browser's long-press media menu is blocked inside the modal,
  since it cancelled the touch halfway through the hold. Each step of the video
  gestures and fullscreen now writes a debug log line, to see where it stops

## 0.25.0

- Modal video gestures: hold on the video for 2x while the finger stays down
  (a "2×" badge shows; lifting returns to normal speed and does not change
  post); double-tap on the right or left third jumps 5 s forward or back.
  The control strip is left alone, and with a turned video the sides follow
  the viewer

## 0.24.0

- Modal images zoom: pinch (1x to 6x, the point between the fingers stays put),
  one-finger pan while zoomed, double-tap to zoom 2.5x on that spot or back to
  1x. Swipes do not change post while zoomed; zoom resets on the next post or
  on close. The modal takes touches itself, which also disables the browser's
  zoom, and that one would have scaled the whole page anyway

## 0.23.2

- Modal fullscreen: entering the player's own fullscreen with a wide video
  locks the screen to landscape (Screen Orientation API, allowed by Firefox
  only in fullscreen) and unlocks it on exit; the CSS turn is off meanwhile so
  the rotations do not add up. Closing the modal leaves fullscreen first

## 0.23.1

- The turned video is sized to the visible height (`100dvh`): `100vh` on Firefox
  for Android includes the space behind the address bar, so the turned video
  ran 64 px past the screen

## 0.23.0

- Modal: a wide video (e.g. 16:9) on a portrait screen is turned 90° to fill
  the screen, watched with the phone turned left (`rotateLandscape`, on).
  Swipes are mapped to the viewer's directions and the controls strip moves
  to the screen's left edge while turned. With the screen already landscape
  (auto-rotate on) nothing is turned; it re-checks on resize

## 0.22.0

- Modal buttons ♡ favorite and ▲ upvote, calling the same endpoints as the
  post page with the site's login cookie: `public/addfav.php?id=` (3 added,
  1 already there, 2 not logged in) and `index.php?page=post&s=vote&id=&type=up`
  (answers with the new score, shown next to ▲). A short message confirms

## 0.21.0

- The modal now opens every post on site pages, not only videos: GIFs animate,
  images show what the feed already has at once and swap to the original when
  it loads (tall comics scroll inside the modal)
- Swipe in the modal: sideways for the next/previous post (‹ › and the counter
  now cover every post on the page), down to close (from the top of a tall
  image). Drags on the video's control strip stay seeks
- Videos with no video tag and no `.webm-thumb` open as an image, while the
  modal quietly checks for an `.mp4`; if there is one it switches to the video

## 0.20.0

- Video modal (`videoModal`, on): on the site's own pages, tapping a video
  thumbnail plays it with sound in an overlay instead of opening the post page.
  ✕ closes, ↗ opens the post, ‹ › move to the previous/next video on the page;
  tapping outside the video or the Android back button closes it, leaving the
  page on that post. Covers are closed while it plays to free a decoder. Falls
  back to muted if the autoplay policy blocks sound
- rule34 video hosts are speed-ordered again (`api-cdn` first); the 0.14.0
  rollback had taken that change out along with the preview

## 0.19.0

- ★ button (`sortButton`, on) on search listings, on the site and on Masonry:
  adds `sort:score` to the current search (replacing any other `sort:`) or
  removes it, and reloads on the first page. Lit while the search is sorted by
  score. On Masonry the button group sits above Masonry's refresh button

## 0.18.2

- Fix: the feed buttons never showed. The panel host is mounted while the
  page is still parsing, before the post list exists, so the "is this a feed?"
  check failed once and was never repeated. The buttons are now added whenever
  the list shows up

## 0.18.1

- Feed buttons gain ⤒, jump to the top of the page

## 0.18.0

- Feed buttons ‹ › (`feedNav`, on, with `nativeFeed`): bottom-right corner,
  jump instantly to the start of the previous or next post, to skip a long
  comic. Inside a long post, ‹ first goes back to its start. They live in the
  panel's Shadow DOM host and show even with the panel turned off

## 0.17.0

- Memory management (`memorySaver`, on):
  - upgraded images that scroll two screens away go back to the thumbnail,
    with their height held so the page does not jump, and are upgraded again
    when they come back; before, a long feed kept every original decoded
  - videos inside nodes Masonry removes are unloaded, and the live-cover count
    is recounted from the document; it never came back down, so covers could
    stop appearing after Masonry rebuilt the grid
  - Masonry page changes (`history.pushState`/`popstate`) drop per-page state;
    leaving the page releases everything so the back-button copy is light, and
    returning to it starts the thumbnails over

## 0.16.1

- Feed: posts no longer overlap. The site injects
  `.thumb { max-height: <thumbnail size> !important }` from the account
  setting; the feed lifted width and height but not max-height, so any image
  taller than 250 px (comics most of all) spilled over the next post.
  Measured on the phone: 126 items, no overlap

## 0.16.0

- Video thumbnails are upgraded too: video posts have no sample, so they are
  swapped for the site's full-size poster frame (`images/DIR/HASH.jpg`, tens
  of KB). In a mostly-video listing almost every thumbnail stayed a stretched
  250 px image, which is why "nothing gets replaced"
- Up to six upgrades at once (was three), and each new image is decoded off
  the main thread (`decode()`) before it is swapped in, so the feed does not
  stall while large files decode

## 0.15.1

- Video covers show the frame at 35% of the video (past intros and title
  cards) instead of the one at 1 s
- Fix: with the panel open, drawing the status called `touch()`, which drew
  the status again, until "too much recursion". The status list at the top of
  the panel failed silently because of it, and **Redo thumbnails** threw it.
  The panel now reads Masonry's settings without notifying, and the status
  render cannot re-enter

## 0.15.0

- On top of the 0.14.0 rollback, two panel buttons:
  - **Redo thumbnails** starts every thumbnail over, failures included:
    upgrades go back to the thumbnail and are queued again, covers and GIFs
    restart, and what is on screen is processed again right away
  - **Free memory & cache** is back: closes video covers, puts animated GIFs
    back to their still, undoes upgrades, and clears the host cache and the
    site's Cache Storage
- Console: `__ibh.redo()` and `__ibh.free()`

## 0.14.0

- Rollback to the 0.9.4 code, before the thumbnail video preview: removes the
  hold/drag preview (0.10.0–0.13.0), and with it the **Free memory & cache**
  button (0.12.0) and the speed-ordered rule34 video hosts (0.13.0). The
  version number moves forward so Violentmonkey installs it

## 0.13.0

- The thumbnail preview is now **hold for random frames**: holding a finger on
  a video thumbnail for 0.25 s jumps between random points of the video (5% to
  95%) every 0.4 s until the finger lifts, with the bar and time showing where
  it is. Lifting does not open the post or the long-press menu; moving first
  counts as a scroll. Replaces the sideways drag and the 2x autoplay
- rule34 video hosts reordered by speed measured from the phone: `api-cdn`
  (0.4 s to first byte, 0.3 s per MB, all test files present) now comes first;
  `api-cdn-mp4`, previously first, was the slowest (1.9 s / 2.9 s). Covers and
  thumbnail previews start several times faster
- The shared preview video takes a slot of the decoder budget, closing another
  card's cover if all are taken, instead of waiting for a free decoder; it is
  reserved only once a hold is confirmed, so scrolling does not churn covers

## 0.12.0

- Panel button **Free memory & cache**: closes video covers and the preview,
  puts animated GIFs back to their still, undoes sample/original upgrades, and
  clears the host cache and the site's Cache Storage. Settings, Masonry's
  settings and the login are kept; the browser HTTP cache cannot be reached
  from a page script. Also on the console as `__ibh.free()`

## 0.11.0

- After a scrub, the thumbnail keeps playing on its own from where the finger
  lifted: muted, looping, at 2x, with the progress bar following playback. One
  preview at a time on the same video element; it stops when the card leaves
  the screen or another card is touched, and a new drag on the same card
  pauses it, picks a new point and resumes from there

## 0.10.1

- Faster video scrub: the file starts loading on touch-down instead of after
  the drag is recognised, and is dropped if the touch turns into a scroll or a
  tap; a cover is reused even while still loading instead of opening a second
  download; the drag threshold went from 12 to 8 px

## 0.10.0

- Video scrub (`videoScrub`, on): dragging a finger sideways across a video
  thumbnail shows the frame at that point (left = start, right = end), with a
  progress bar and the time. Works on Masonry cards and on the site's own
  pages. It seeks the card's cover when one is open, otherwise a single shared
  `<video>` released on lift; one seek at a time with `fastSeek`. Vertical
  drags still scroll, and lifting after a scrub does not open the post

## 0.9.4

- Site pages: real videos (tags `video`, `mp4`, `webm`) get the site's blue
  `.webm-thumb` frame back where the page leaves it out, as on favorites; the
  cover copies it. GIFs are left unmarked, and a mark added to an "animated"
  post comes off if it turns out to be a GIF

## 0.9.3

- The video cover no longer hides the video mark: on Masonry cards it is
  inserted right after the picture, so the type icon and buttons paint on top;
  on site pages it copies the thumbnail's border (rule34's blue `.webm-thumb`)
- Site pages detect video by the `.webm-thumb` class before falling back to tags

## 0.9.2

- Upgrades (sample, original, GIF) on an `<img>` now go in `srcset` and leave
  `src` untouched. Swapping `src` hid the `thumbnail_` URL that Imagus and
  similar hover-zoom tools match on, so they stopped working on upgraded
  images; it also kept Masonry's Vue free to undo the swap

## 0.9.1

- Feed posts span the full screen width, cancelling the site's side padding;
  on the post page the image and the video fit the screen width

## 0.9.0

- `nativeFeed` (off): on the site's own pages (Gelbooru 0.2 markup,
  `.image-list span.thumb`) every thumbnail takes a full row and is swapped
  for the sample, or for the original when the post has no sample
- Video covers and inline GIFs also work on the site's own pages; the kind
  comes from the thumbnail's tags (`title`/`alt`), since there are no icons
- A video card that turned out to be a GIF is remembered by file hash, so the
  ten video URLs are not retried when Masonry rebuilds the card element

## 0.8.2

Found by inspecting the live page on the phone through `tools/ffrdp.js`:

- Masonry's default layout draws cards with `<v-img>` (a background-image,
  no `<img>`), so covers, inline GIFs and original thumbnails never acted on
  them. Cards are now read and updated through either form
- At most three video covers are open at once, with a queue: Firefox for
  Android decoded four videos at a time on the test phone, and the rest sat at
  "metadata" forever or failed with a decode error
- Masonry's rule34 scraper marks posts as video by tag, so some GIFs carry the
  video icon. When no video host answers, the cover now tries the card as a GIF
- `thumbParts` strips the doubled slashes rule34 uses (`//thumbnails//2389/`)
- **Test URLs** reads `<v-img>` cards and prefers one on screen

## 0.8.1

- Header aligned with Violentmonkey's metadata reference: `@inject-into page`
  (the default `auto` falls back to the sandbox under a strict CSP, which
  silently breaks the Fancybox hook and the userAgent override), `@noframes`
  (the panel no longer mounts inside iframes) and `@downloadURL` (a copy
  installed from a file now updates). Dropped `@source`, which Violentmonkey
  does not read

## 0.8.0

- GIFs play inline (`gifInline`, on): while a GIF card is on screen the
  original .gif, probed off-screen, replaces the still; leaving the screen puts
  the still back to free the decoded frames
- Video and GIF detection looks at every type icon on the card, not only the
  first; on yande.re and konachan the parent/children icon came first and
  hid the video icon
- Optional `originalThumbs` (off by default): visible thumbnails, on Masonry
  cards and on the site's own pages, are swapped for the original file. The
  extension is probed off-screen (jpg, png, jpeg) at most three at a time;
  videos, GIFs and the detail viewer are left alone. Technique from Booru
  Enhanced Dark Gallery
- `thumbParts` also accepts `/samples/DIR/sample_HASH` URLs
- rule34: video covers now walk five verified video mirrors (`api-cdn-mp4`,
  `api-cdn-us-mp4`, `ahri2mp4`, `nymp4`, `ws-cdn-video`) instead of one;
  `wimg` answers 403 for video files. `videoHost` became `videoHosts`
- Panel: warning lines in the log were unreadable (yellow on yellow) because
  the status-dot colours leaked onto log lines; long URLs in the log now wrap

## 0.7.0

- Code and documentation translated to English; `README.pt-BR.md` added
- Panel is bilingual at runtime with a language selector (automatic, Portuguese,
  English), persisted as `lang`
- Log lines stay in English by design, so bug reports are single-language
- Gesture state stores an i18n key instead of a literal string, so the label
  follows the chosen language

## 0.6.0

- Project renamed to Image Board Helper
- `localStorage` keys moved from `JMF_*` to `IBH_*`; options fall back to their
  defaults once after the update
- Console global moved from `window.__mobilefix` to `window.__ibh`
- Header gained `@homepageURL`, `@source` and `@supportURL`

## 0.5.0

- Status panel in Shadow DOM: resolved host, thumbnail mode, cover counts,
  Fancybox state and last gesture
- Log layer with levels and a 250-entry buffer; console mirror via `debug`
- Options persisted in `localStorage` (`IBH_CFG`), editable from the panel
- Diagnostics: test candidate URLs, clear host cache, copy log
- Console access through `window.__ibh`

## 0.4.1

- `forceRule34Api` now ships off: the HTML scraper sends the session cookie and
  honours the account blacklist, `filter_ai` and `post_threshold`

## 0.4.0

- Option to unlock the rule34 API path by removing `Firefox` from the
  `userAgent`, working around the `||` in `isRule34Firefox()`

## 0.3.0

- Image server resolution separated from the thumbnail host, with a list of
  thumbnail-only mirrors and a seven-day cache
- Video covers walk the candidate hosts instead of giving up on the first 404

## 0.2.0

- Single file: sharp thumbnails, video covers, Fancybox repair and gestures
- Video covers switched from a `<canvas>` frame grab to an overlaid `<video>`,
  removing the CORS dependency

## 0.1.0

- First version: gestures translated into synthetic keys and toolbar clicks
