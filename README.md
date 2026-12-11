# CHAT BUILT THIS

A playable TikTok LIVE game prototype by theARlab. Chat builds a cart out of junk, one part at a time, by vote. The
streamer rides it downhill. Gifts from chat change the run on the way down.

Live: https://demo.thearlab.com/chat-built-this/ (password protected; ask Youcef for it)

## Run it

```bash
npm install
npm run dev        # builds dist/ and serves it on http://localhost:5173/
```

Or `npm run build` and open `dist/index.html` straight from disk: it works from `file://` too.

Node 18 or newer. No other tools are needed.

## Play it

| URL | What it does |
| --- | --- |
| `/` | Opens on the side picker |
| `?mode=streamer` | You steer the cart. Arrow keys or A/D steer, Space boosts, R puts you back on the wheels |
| `?mode=chat` | You are chat: type or tap 1, 2 or 3 to vote, send gifts from the tray |
| `?mode=demo` | Plays itself on a loop |
| `?seed=42` | Fixes the hill and the chat |
| `?debug=1` | Debug overlay and extra test hooks |

On a phone, the streamer steers by touch and the boost button sits on the right.

## Project map

```
src/            the game (three.js 0.170 + cannon-es 0.20), bundled by esbuild into one classic script
  game.js         the loop: phases, votes, run, gifts, results, and the window.__game test API
  hill.js         the seeded hill: road, zones, obstacles, ramps, boost pads, checkpoints
  cart.js         the cart from the five voted parts; vehicle.js is its physics
  pigeon.js       the pilot (rigged pigeon); crash_camera.js frames crashes
  render.js       PS1-style renderer and the texture loader
  dressing.js     the world around the road
  ui.js           everything on screen; reads its words from window.COPY
  index.html      page template; game.css styles
copy/copy.js    every word the page shows (meta, chrome, cbt)
assets/tex      99 textures (.webp), inlined by the build
assets/models   the pigeon (.glb), inlined by the build
assets/media    pictures used by <img>: cams, gift cut-outs, logo, the share picture
assets/fonts    Bungee, Silkscreen, TikTok Sans (all SIL Open Font License), inlined into the CSS
tools/build.mjs the build; tools/serve.mjs a no-dependency static server
qa/shoot.py     browser check (Playwright for Python): file:// or --http, desktop and phone, one contact sheet
docs/           CONCEPT.md (the idea) and DECISIONS.md (why it is built this way)
```

## Change it

- **Words:** edit `copy/copy.js`, then rebuild. Never put words in the code.
- **A texture:** replace the `.webp` in `assets/tex` under the same name, then rebuild. A new texture is read in code
  by its file name without the extension (`TEXTURES['bin']`).
- **The build** writes `dist/`: `index.html`, `game.css` (fonts inlined), `copy.js`, `tex-1..3.js` (textures as data
  URIs, under 8.5 MB each so hosts accept them), `models.js`, `game.js` and `media/`. Every reference carries
  `?v=<build key>`, a hash of all inputs.
- `npm run check` builds and fails if an em dash or a spaced en dash ships (house rule).

## Test hooks

`window.__game` exposes the game to scripts: `ready()` waits for every texture, `jump('vote' | 'run' | 'results')` skips to
a beat, `vote(i)`, `gift(name)`, `restart(seed)`, and readouts such as `phase`, `distance`, `results`, `fps`, `drawCalls`.
`qa/shoot.py` uses them.

```bash
pip install playwright pillow && playwright install chromium
py -3 qa/shoot.py                                   # from file://
py -3 qa/shoot.py --http http://localhost:5173/     # from the dev server
```

## Deploy

Any static host serves `dist/` as is. The studio link lives on demo.thearlab.com (slug `chat-built-this`), published with
the ARLAB `deploy_deck` uploader. That host caps js and css files at 9.5 MB and pins a legal chip to the bottom-left
corner, so the build keeps files under 8.5 MB and keeps that corner clear.

## Credits

Concept, words and art direction: theARlab. Fonts: Bungee (David Jonathan Ross), Silkscreen (Jason Kottke), TikTok Sans
(licence text in `assets/fonts/TikTokSans-OFL.txt`), all under the SIL Open Font License 1.1, Bungee and Silkscreen from Google Fonts. Engine: three.js (MIT), cannon-es (MIT).

Confidential concept presentation by theARLab for TikTok LIVE. Not an official TikTok LIVE website or service. Visuals,
video, voices and music may be AI-generated or placeholders, for illustration only. Handles in chat are invented.
