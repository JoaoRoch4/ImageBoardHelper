<img src="src/logo.svg" alt="Image Board Helper logo" width="120" align="right">

# Image Board Helper

[Português](README.pt-BR.md) · **English**

[![Tests](https://github.com/JoaoRoch4/ImageBoardHelper/actions/workflows/tests.yml/badge.svg)](https://github.com/JoaoRoch4/ImageBoardHelper/actions/workflows/tests.yml)

A userscript for phones on Gelbooru boards — rule34.xxx, gelbooru.com, safebooru and xbooru: an in-page post viewer, a sharp feed with columns, real video covers and scene previews, inline GIFs, search bars with saved searches, a search across your favorites, an autopager, Watch later and downloads, all with an eye on the phone's memory.

It works on the site's own pages and calls only the site's own endpoints. Up to 0.64 it was a companion to [Yande.re Masonry](https://github.com/asadahimeka/yandere-masonry); that version lives on in the [`masonry-companion`](https://github.com/JoaoRoch4/ImageBoardHelper/tree/masonry-companion) branch.

---

## What it does

- **Post viewer.** A tap on a thumbnail opens the post over the page: video with sound and its own controls, GIF, image (tall comics scroll, pinch to zoom). Swipe to the next post, favorite and upvote, tags, info and comments, download, Watch later. See `videoModal` below.
- **Feed.** One to four columns or automatic, whole images or even tiles, upgraded to the sample: as sharp as a phone screen shows, at a fraction of the original's size.
- **Video covers.** A `<video muted preload="metadata">` over each video thumbnail shows a real frame. The browser paints it and nothing is read back, so CORS never enters the picture, unlike grabbing the frame through a `<canvas>`. A few at a time: the phone decodes about four videos at once.
- **Scene preview.** Drag a finger across a video thumbnail to see its scenes, or hold it for a slideshow.
- **GIFs** animate while on screen, a few at a time.
- **Downloads from the listing.** A ⬇ on each thumbnail downloads the post without opening it, and the panel downloads the whole page: into the author's app when its server answers, otherwise as files (a page as .zip files).
- **Search.** On the listing pages, a bar with kind, order, minimum score and an OR field; saved and recent searches; a search across your own favorites; an autopager on listings and favorites; mass favorite.
- **Memory.** What scrolls far away goes back to the thumbnail, hidden tabs park their videos, and one button frees everything.

---

## Install

1. Install [Violentmonkey](https://violentmonkey.github.io/). Firefox for Android is what runs reliably today.
2. Open the raw link so Violentmonkey offers to install:

```
https://raw.githubusercontent.com/JoaoRoch4/ImageBoardHelper/main/image-board-helper.user.js
```

**Coming from the storage bridge** (`ibh-storage-bridge.user.js`, up to 0.64): its job is now part of this script. Keep the bridge installed until the first page load of 1.0 has brought its lists over (Watch later, the favorites index, saved searches; the log says "moved in from the storage bridge"), then uninstall it.

---

## Status panel

A round button in the bottom-left corner opens the panel. It shows the site, the resolved image host and the cover counts (ok / failed / total). Options are persisted, so every feature can be turned on and off without editing the file.

The panel has a language selector: Automatic, Português or English. Log lines stay in English on purpose — they exist to be pasted into issues, and a bilingual bug report is worse than an English-only one.

Useful actions:

- **Test URLs** — takes the first video card on screen and tests each candidate URL, logging OK or FAIL per host. The quick way to find out which server actually carries the files.
- **Clear host** — drops the seven-day cache and resolves again, for when the CDN moves.
- **Copy log** — builds a report with the version, `userAgent`, host and the history.
- **Redo thumbnails** — starts every thumbnail over, failures included: upgrades go back to the thumbnail and are queued again, covers and GIFs restart, and what is on screen is processed again right away.
- **Free memory & cache** — stops a scene preview in progress, closes video covers, puts animated GIFs back to their still (loading ones included), undoes sample/original upgrades, queued and in flight, and clears the site's Cache Storage. What is on screen comes back at once from the browser cache, freshly decoded: the upgraded images, covers and GIFs. The URL cache and the image host are kept, since they hold no memory to speak of and are what brings each file back with one request. Other tabs of the same site running the script do the same. The browser's HTTP cache is out of reach for a page script (it lives on disk, not in RAM); settings and the site login are kept.

The panel uses Shadow DOM, so the site's CSS cannot reach it; touches inside it never start a scene preview (checked via `composedPath`).

**From the console.** `window.__ibh` answers in the browser console and in an on-phone console such as MobiDevTools or Eruda: `__ibh.help()` lists what it offers, and `__ibh.tail(20, 'slideshow')` gives the last log lines (a regular expression keeps only the matching ones). Both return text instead of printing it, because MobiDevTools shows what a call returns but not the page's console.

---

## Options

All of them live in the panel and are stored in `localStorage` under `IBH_CFG`.

| Option | Default | Effect |
|---|---|---|
| `videoCovers` | on | overlays the real video frame on video thumbnails, a few at a time |
| `thumbBadges` | on | on video thumbnails, small: the duration in the bottom right corner (once the cover, the keyframe index or a hold knows it) and ⚠️ in the top right one when the video is past the phone's hardware decoder (over 1920×1088, or over 1080p60's rate). Needs a reload |
| `resBadge` | on | the size of the picture on show (`1920×1080`) small in the thumbnail's top left: the sample's once the feed swaps it in, the raw file's while a hold shows it (the small RAW square under it). On rule34 the site's API, with your own key, gives every post's size before its picture loads: rule34 → My Account → Options → API Access Credentials, then paste the whole `&api_key=…&user_id=…` line into the field of the panel's **rule34 API** section, which gathers every option that needs the key and warns while there is none; it is saved as soon as it is pasted. The key stays in the script's own storage (never the site's), one small request per post, two at a time, and each size is remembered. Without a key, a card gets it once its picture loads, and a video from its cover |
| `memorySaver` | on | images two screens away go back to the thumbnail (upgraded again on return), videos taken out of the page are unloaded, and everything is released when the page is left. Off-screen images, GIFs and covers are also swept every 15 s and after each scroll, a hidden tab parks its covers and GIFs, and a scene preview frees memory before it starts (needs reload) |
| `urlCache` | on | remembers which candidate URL worked for each file (original, sample, poster, GIF, video) and, for a day, which have none (a miss counts only when it repeats a minute later, and nothing is stored offline or on a network error), so images released by the memory saver or the modal come back with one request instead of walking every host and extension again. It lives in two places: `localStorage` keeps the newest 1,500, and the site's IndexedDB (database `ibh-urls`) up to 20,000, read card by card as the page is scanned, so it survives another script clearing `localStorage`. Expired entries delete themselves. **Redo thumbnails** drops the remembered misses, **Clear host** drops everything, and **Free memory & cache** keeps it |
| `videoScrub` | on | drag a finger sideways across a video thumbnail to see its scenes (left = start, right = end); vertical drags still scroll and a tap still opens the post. In the modal, dragging the seek bar shows the frame under the finger (needs reload) |
| `scrubMode` | `drag` | scene preview gesture: `drag` picks the scene with the finger position; `hold` plays the scenes as a slideshow (from 00:00, looping, with the jump and seconds set by `slideStep` and `slideDwell`; a second hidden video loads the next scene in parallel) while a finger rests on the thumbnail for a moment, and lifting it stops without opening the post. In `hold` the long-press menu is blocked on video thumbnails |
| `holdVideo` | off | with `scrubMode` `hold`: holding a video thumbnail plays the video itself, from its start, muted (see `previewSound`), at 1× and looping, in a `<video>` that Firefox decodes on the phone's hardware decoder (the GPU), instead of the scene slideshow decoded on the CPU. A video past that decoder (over 1920×1088, or over 1080p60's rate: a 1080p at 120 fps) is never played: the keyframe slideshow is forced, at once when its size or index already says so, or a second into playing once its frame rate does (by seeking the file when there is no index to read, as with WebM). Such a thumbnail gets the ⚠️ (`thumbBadges`) and its ☰ menu the ⚡ 1080p button. The slideshow's settings below hide while the option is on |
| `previewSound` | off | with `scrubMode` `hold`: a hold that plays the video (`holdVideo`, or a short clip the slideshow plays at 2×) plays it with sound. The hold starts on a timer, not inside the touch, so Firefox allows sound only once the page has been tapped; until then it plays muted, as without the option. Lifting the finger mutes the cover again. A hold that plays shows 🔊 or 🔇 at the thumbnail's top left, for a minute after the lift: a tap switches this option (and unmutes a hold playing, since the tap lets Firefox allow sound) |
| `holdResume` | on | with `scrubMode` `hold`: lifting the finger off a hold that plays the video (`holdVideo`, or a short clip at 2×) keeps where it was for a minute, and holding the same post again plays on from there, with its sound. The thumbnail shows ⏮ and that time meanwhile; a tap on it drops the spot, the thumbnail goes back to its own frame, and the next hold starts from the beginning. After the minute the same happens by itself. The scene slideshows always start from 00:00 |
| `holdRub` | on | hold, then slide the finger sideways to move the video, on a thumbnail (with `scrubMode` `hold`, while the hold plays the video: `holdVideo`, or a short clip at 2×) and in the post's player, where a sideways drag on the video does it right away (or a slide after the hold's 2× starts; a paused video stays paused). The slide moves it: right forward, left back, from wherever it is. From where a slide starts, the way to the right edge of the thumbnail (or the player) is what is left of the video, and the way to its left edge what came before, so both ends are always in reach, whatever the video's length. While the finger moves, the video waits on the frame there (the nearest keyframe, then the exact one) and the 2× gives way; once the finger rests, it plays on from there at its own speed. In the player a quick flick (under 0.3 s) still changes the post, and lifting mid-slide plays on |
| `slideStep` | `10` | hold slideshow: jump between scenes, in % of the video (5, 10, 20 or 25: 20, 10, 5 or 4 scenes per loop) |
| `slideDwell` | `0.2` | hold slideshow: seconds each scene stays once painted (0.1 to 1) |
| `slideReel` | on | hold slideshow from keyframes only, for MP4s: the script reads the file's index, fetches the keyframe at or before each scene (a few KB to a few hundred each) and plays them from memory in one video, so every scene after the first shows at once, with one decoder. The last four reels are kept for another hold (**Free memory & cache** drops them). A short clip (up to 30 s) with too few keyframes plays instead, muted, at 2× and looping; past the hardware decoder (1920×1088) even a few keyframes make a reel. WebM and anything unexpected fall back to seeking the file, or playing a short clip |
| `wasmDecode` | on | with `slideReel`, the keyframes are decoded in WebAssembly (FFmpeg's H.264 decoder, see Permissions) straight into a canvas, scaled to the card: no video element, no hardware decoder slot, and videos past the 1920×1088 hardware limit too. Each frame decodes while the one before is on screen (tens of ms on a phone). Off, or for streams it cannot decode, the reel plays in a video as before |
| `seekReel` | on | in the modal player, dragging the seek bar shows the nearest keyframe at once: on the first drag the script reads the video's index and 40 evenly spread keyframes (as the hold slideshow's reel does) and decodes them in WebAssembly to the preview's size, each kept once decoded; the preview video, still seeking, takes over when it reaches the exact frame under a resting finger. MP4 with H.264 only; WebM, HEVC or a failure keep the preview video alone |
| `playRate` | `1` | the modal player's speed (0.5× to 2×), picked in the player's ⚙ or here; kept for every video. The capsule's second row holds ▶/❚❚, ♥ (favorite and upvote; a favorite already stays one, take it back with the top ♥), ⓘ (the Info tab) and ⚙ |
| `seekStep` | `5` | seconds a double tap on the left or right third of the modal video jumps (5, 10, 15 or 30), picked in the player's ⚙ or here |
| `doubleTapCenter` | `fullscreen` | what a double tap in the middle of a post does in the modal (the video's middle third, or anywhere on an image or GIF): `fullscreen`, as in a common video player, or `like`, as on Instagram: a ❤️ grows over the post, shrinks back and vanishes, and the post goes to your favorites, upvoted, as with ♡; a post already in them only gets the heart, since a double tap never takes a favorite back. With `like`, fullscreen stays on ⛶ |
| `gifInline` | on | GIF cards animate while on screen and go back to the still when they leave; a GIF that breaks under memory pressure frees what is off screen and is rebuilt, twice at most |
| `gifMaxLive` | `3` | with `gifInline`, how many GIFs animate at once (1 to 10); the rest wait as stills and start, nearest the middle of the screen first, as others scroll away. Applies at once |
| `holdGif` | on | hold a GIF thumbnail half a second to build it again: for one left broken, on its still, or failed while the network was down. Its retries, its failure and its remembered miss start over; the other GIFs on screen stop until it plays (a second for its first frames, ten at most), and what is off screen is released. Works with `gifInline` off too, for that one GIF |
| `originalThumbs` | **off** | swaps visible thumbnails for the original file, only where the image shows wider than the 850 px sample in device pixels (a desktop screen), since the sample is as sharp as a phone can show (a comic page: 705 KB against a 51 MB original) (needs reload) |
| `holdRaw` | on | on site pages, holding an image thumbnail half a second loads its original (raw) file in place of the sample, with a small RAW square and the raw file's size in the resolution (holding again goes back to the sample and its size); the release opens nothing, scrolling or pinching cancels. The browser's long-press menu is off on image thumbnails while it is on |
| `nativeFeed` | **off** | on the site's own pages (rule34, gelbooru.com, safebooru, xbooru and other Gelbooru 0.2 sites): a feed with the columns and layout below (one image per row at the full screen width by default), upgraded to the sample (or the original when there is none) (applies at once) |
| `feedColumns` | `1` | with `nativeFeed`: `auto` (as many 170px columns as the screen holds) or 1 to 4. Applies at once |
| `feedLayout` | `masonry` | with `nativeFeed` and more than one column: `masonry` keeps each image whole, in columns; `grid` makes even square tiles, cropped to fill. Applies at once |
| `feedNav` | on | with `nativeFeed`, round buttons in the bottom-right corner, in two rows: ⤒ top, ‹ › previous/next post (e.g. to skip a long comic), ⤓ bottom; « » (top left) previous/next page through the site's own pagination (needs reload) |
| `bulkFavButton` | on | on rule34 site pages (logged in), a ♥ button next to 🕒 turns on mass favorite: a tap on a thumbnail favorites and upvotes the post instead of opening it, and marks it ♥ (✕ on failure). Tap ♥ again to leave |
| `doubleTapFav` | on | on rule34 (logged in), a double tap on a thumbnail favorites and upvotes the post without opening it, and marks it ♥ (✕ on failure), as mass favorite does; a single tap still opens the post, about 0.3 s later (the wait for a second tap) |
| `doubleTapLike` | `heart` | how that double tap shows: `heart`, a ❤️ grows over the thumbnail, shrinks back and vanishes (on a post already in your favorites too, as in the player), or `quiet`, no animation (the corner ❤️ of `likedBadge` still marks it) |
| `likedBadge` | on | rule34, logged in: a ❤️ in the top right of every thumbnail whose post is in your favorites, known as the page loads, from the favorites index (the one the favorites search reads), the posts you favorited here, and your own favorites page. Holding the ❤️ half a second takes the post out of your favorites (and out of the index); a tap on it opens nothing and says so |
| `favAutoIndex` | on | rule34: a post you favorite or unfavorite here (double tap, the player's ♥, mass favorite, the ❤️ hold) goes into or out of the favorites index at once, so the hearts and the favorites search stay right without reading your favorites again. Nothing is added before the index's first full read |
| `favsButton` | on | on rule34 (logged in), a 🔖 button top right, beside ♥ and 🕒, opens your favorites page |
| `freeButton` | on | trash-can shortcut button with the floating buttons: one tap runs **Free memory & cache** (other tabs of the site included) |
| `redoButton` | on | ↻ shortcut beside the trash can: runs **Free memory & cache** on this tab, then **Redo thumbnails** (every thumbnail starts over, failures included) |
| `eyeButton` | on | a 👁 button bottom left, beside ◐: one tap hides every other floating button (◐, the feed buttons, 🗑 ↻, « », 🕒 ♥ 🔖) for a page with nothing over it, the next brings them back; remembered across pages. Hiding leaves mass favorite |
| `buttonsHidden` | off | set by the 👁 button, no panel switch |
| `laterButton` | on | on site pages, a 🕒 button in the top-right corner opens the **Watch later** list (posts saved from the 🕒 button in a post's ☰ menu) as a grid in the modal; a tap opens a post, the swipe walks the list, ✕ on a tile removes it. Kept in Violentmonkey's storage, on the device |
| `favSearch` | on | on your own rule34 favorites page, a search bar: `tag`, `-tag`, `tag*`, `a ~ b`, `score:>10`, filtered by kind (images, videos, GIFs, animated) and minimum score, and sorted by newest, oldest, score or random. Every favorite is indexed once (kept in Violentmonkey's storage) and later visits read only the new ones; results go into the page's own list, so the feed, the modal and the rest work on them. **Clear** brings the page back, **Rebuild index** reads every page again. every search joins a **Recent searches** list on its own, ☆ **Favorite** keeps one in **Favorite searches** (both also on the site bar), and the last favorites search comes back on the next visit |
| `favAutopager` | on | search listings and favorites pages (anyone's) load the next page as you near the bottom, and the modal's swipe carries on through it. The next address comes from each page's own paginator (on favorites it has no real links, which is why autopager extensions fail there) |
| `siteSearch` | on | on the site's listing pages and its home page (in place of the plain box), a search bar: tags, an OR field (tags apart by spaces become `( a ~ b ~ c )`, and `||` starts another group: `a b || c d` is `( a ~ b ) ( c ~ d )`, also in the favorites bar), kind (images, videos, GIFs, animated), order (newest, score or random) and minimum score, turned into the site's own search (`score:>=N`, `sort:score`, `sort:random`, `( a ~ b )`) and read back from the address |
| `searchSuggest` | on | tag suggestions while typing in the script's search bars (the site bar's tags and OR fields, the favorites search): the word being typed (with its `-` or `~`) is asked of the site's own suggestion list, the one its search box uses, and up to 10 tags show under the field with their post counts and their kind's colour; a tap swaps the word for the tag. The sites' own suggestion lists get a background under the dark theme too |
| `videoModal` | on | on the site's own pages, tapping a thumbnail opens the post in a player over the page: videos with sound and the player's own controls in a glass capsule over the bottom of the video (current time, a thin seek bar with the downloaded part in grey, length, sound, fullscreen; a big ▶ on a paused video; they fade after 2 s and a tap brings them back; tap to play/pause, drag sideways to move the video (`holdRub`), hold the middle for 2x (after 0.6 s), double-tap the right or left side for ±5 s, double-tap the centre for fullscreen, or to like the post with `doubleTapCenter`), GIFs animated, images in the original (tall comics scroll; pinch to zoom, one finger pans while zoomed, double-tap for fullscreen (or back to 1x when zoomed), hold to open the ☰ menu). Swipe sideways or ‹ › for the next/previous post (the page scrolls along underneath, loading nothing until close), swipe down, ✕ or the back button to close, ☰ opens a menu with the post's tags as a grid (artist, character and copyright first, each in its colour; a tap copies one, a hold opens its search in a new tab, "Copy all" the list) and ↗ to open the post page in a new tab, with an Info tab (kind, resolution, format, duration, dropped frames, the post's statistics) and a Comments tab (▲ upvotes a comment, the author's name opens their profile); a tap outside closes the menu, ⛶ fullscreen for any post, ↻ turns the screen to the other orientation for every post until pressed again (enters fullscreen, where Firefox allows it), showing only the post: a tap on an image brings the bar back, video keeps its controls, ♡ favorites and ▲ upvotes it (showing the new score); both show the post's state when it opens: ♥ for a post already in your favorites (read from the post page), ▲ lit for a favorite (the site's heart votes up as it favorites, and so does ♡) or one you upvoted from the modal or the site's vote links (remembered on the device), and a lit ♥ pressed again removes the favorite. Videos without any video tag are detected and switch the player to video. While it is open the page underneath releases its covers, GIFs and upgraded images, which come back on close (needs reload) |
| `rotateLandscape` | on | in the modal player's own fullscreen, a video wider than tall locks the screen to landscape; outside fullscreen nothing is turned |
| `modalPreload` | on | in the modal, once the post on screen has loaded, the next one in the direction of travel is fetched: an image or GIF downloaded and decoded, so the swipe shows it at once; a video's host found and its header read, so it starts sooner. One post ahead only |
| `playerButton` | on | in a video post's ☰ menu, two buttons for the author's QtMediaPlayer app (`com.example.qtmediaplayer`). **▶ Media Player** plays the video there (an intent link); its FFmpeg plays videos past the phone's hardware decoder, on the CPU. **⬇ App** opens Android's share sheet, where the app's **Download video** saves the file in the phone's Download folder; opening it in the app then offers the 1080p conversion when it is past the decoder (the modal says so when such a video opens). An intent cannot send the site as Referer, which rule34's fast video host wants, so the app gets the slower origin host |
| `appBridge` | off | ⬇ App and ⚡ 1080p talk to the app's own server (at the address it draws and shows, `127.x.y.z:port`, handed over by Connect in the app's settings, or typed in the panel, and kept only in Violentmonkey's storage) instead of an intent: the app downloads from the site's fast host with the site as Referer, and the page says when it is saved or converted. When the app doesn't answer within 1.5 s (Android freezes it in the background), the intent link goes instead. With the file goes the post (its page and its tags by kind, from the post page), which the app keeps with the file; a post the app has is not downloaded again. The contract is `types/qtmediaplayer.d.ts` |
| `appLog` | off | with `appBridge`: this log also goes to the app's own log (`POST /v1/log`), where its log window and debug bridge show both sides of a download; every few seconds, warnings and errors at once. An app without that route gets nothing, and while the app doesn't answer the last 500 lines wait |
| `thumbDownload` | on | a ⬇ in each thumbnail's bottom right corner (a video's duration moves beside it) downloads the post's own file without opening it: the original image, the GIF, the video. With `appBridge` on and the app answering, the post goes into the app's download queue with its page and tags; otherwise Firefox saves it as `SITE_ID.ext` (confirm its prompt). While it runs the ⬇ shows … or the percent, then ✓ (✕ when it failed; a tap tries again). With the app's server on, the page asks the app which posts it already has (`POST /v1/known`, with each file's md5 on rule34 and gelbooru, so a file the app keeps under another post counts too): ✓ for one it saved, … while it waits or downloads there, after a reload too. **⬇ Download this page**, in the downloads section at the top of the panel, does the same for every post on the page, the autopager's included, skipping the ones already ✓ and what the app already has: into the app all at once (`POST /v1/posts`: the app finds each file and its tags and downloads them on its own; an older app gets them four at a time), or, two at a time, into `.zip` files of up to 150 MB (one save prompt per part, not per post); the button turns into ⏹ Stop with the count, which, to the app, lasts until the app saved them; stopping cancels in the app what it was sent (`POST /v1/cancel`), and into `.zip` files still saves what was downloaded. Keep Firefox in front until it ends: Android pauses a tab in the background |
| `copyLinkButton` | on | **🔗 Copy link** in the post's ☰ menu copies the link to the post's own file: the original (raw) for an image even with the sample on screen, and for a video a host that opens anywhere (rule34's fast host wants the site as Referer for videos); hold it to open the file in a new tab instead |
| `modalOriginal` | `zoom` | images in the modal: `zoom` shows the sample at once (sharp at screen size) and loads the original when you zoom in, keeping the zoom (a small RAW square, bottom left, lit while the original shows, also switches by hand; beside it, the size of the picture on show); `always` loads the original straight away (slower: originals run to tens of MB). Download saves the original either way |
| `theme` | `normal` (`gelbooru` on gelbooru.com) | the look of the site's own pages, the panel and the post viewer: `normal` (dark slate, teal links and controls, lines in neon green), `gelbooru` (the same slate in gelbooru.com's blue), `oled` (pure black grounds, normal's teal), `gray` (neutral greys, no hue), `qtmp` (the QtMediaPlayer app's design: ash greys, white text, blue-violet only for what is selected) or `site` (the site's pages as the site draws them; the panel and the viewer keep the site's default). Tag kinds keep their colours in every theme. Applies at once |
| `blockAds` | on | blocks the ads so an ad blocker can stay off: a Content-Security-Policy in the page's head lets only the site's own scripts and frames load (every script these sites need is their own), so the ad networks, popunders and affiliate frames are not even downloaded, and their empty slots are hidden. WebAssembly, the site's inline scripts, devtools extensions such as Eruda and Cloudflare's CAPTCHA page keep working. The log lists what was blocked (needs reload) |
| `lang` | automatic | panel language: automatic, Portuguese or English |
| `debug` | off | mirrors the log into the browser console |
| `panel` | on | floating button and panel |

### Storage

Settings live in `localStorage` (`IBH_CFG`), with a copy in Violentmonkey's storage and one in the site's IndexedDB that bring them back if another script clears `localStorage`. The lists (Watch later, saved searches) live in Violentmonkey's storage (`GM_getValue`/`GM_setValue`), on the device, so clearing the site's data does not take them. Under a userscript manager without GM storage they stay in the site's IndexedDB. The favorites index lives in the site's IndexedDB (it can run to megabytes, and Violentmonkey hands its storage to the script on every page): clearing the site's data takes it, and the next search reads it again.

---

## Known limitations

**Thumbnail-only mirrors.** Some boorus serve thumbnails and files from different hosts, and certain mirrors do not carry the files. The list lives in `HOSTS`, in `src/urls/hosts.ts`; only rule34 is mapped today. If covers fail on another site, use **Test URLs** in the panel to find the host and add it there.

---

## Permissions

- `GM_getValue`, `GM_setValue` — the lists and the copy of the settings (see Storage).
- `GM_xmlhttpRequest` with `@connect *` — the ⬇ Download buttons (the post's, the thumbnails', the page's). A page script cannot read files from the image hosts, which send no CORS headers. The script only requests the site's own hosts (the site and its subdomains, such as `api-cdn.rule34.xxx`) and checks that before each download.
- `GM_getResourceURL` with `@resource h264dec` — the keyframe decoder for the hold slideshow: FFmpeg's H.264 decoder (LGPL 2.1+) built to WebAssembly from `wasm/h264dec.c` and `wasm/build.sh`, which pins the FFmpeg source by its hash. Violentmonkey downloads it once with the script, from a link pinned to a commit.
- `unsafeWindow` — puts `window.__ibh` on the page's own `window`, for the console; with GM grants the script's `window` is a wrapper around it.
- `@inject-into page` — runs the script in the page's own context, where it has always been tested on these sites; its calls to the site's endpoints (favorite, vote, comments, favorites pages) carry the site's login.

---

## Building

`image-board-helper.user.js`, the file you install, is generated: its source is the TypeScript modules in `src/`, joined into one script with their types erased: the code and its comments read as in `src/`, nothing minified. After changing `src/`, run `npm install` once, then `npm run build`, and commit both. `npm run check` fails when the committed file is not what `src/` builds.

---

## Credits

- Started as a companion to [Yande.re Masonry](https://github.com/asadahimeka/yandere-masonry) by asadahimeka (MIT); that version is in the `masonry-companion` branch
- Image server resolution and the original-thumbnail probe inspired by Booru Enhanced Dark Gallery

## License

MIT. See [LICENSE](LICENSE).
