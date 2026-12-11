# Decisions

The game was made inside theARlab's TikTok LIVE Games link (26 to 27 Nov 2026) and lifted out on 11 Dec 2026 as its own
prototype, so a teammate can clone it, run it and build on it.

## The game
- **The loop.** Chat votes on five parts of the cart (the ride, the wheels, the push, the top, the pilot): three choices,
  five seconds each, a random pick on a tie. A red rubber stamp slams on each part: CHAT SAYS or PICKED AT RANDOM.
  The pilot boards, the cart rolls down a seeded hill through Cul-de-Sac Hill, Farm Lane and the Pier, from day to a
  galaxy night, and the run ends in the sea.
- **Three sides** (from round 1, "I cannot play it"): Be the streamer (you steer, no autopilot), Be chat (you vote, gift,
  react), or Watch the demo (it plays itself). A side picker opens the page; `?mode=` skips it.
- **Gifts are the game's own** (Rose, Doughnut, Galaxy, Cow Drop, Seagulls). No claim is made about TikTok's catalogue.
- **Handles in chat are invented.** No real account appears.
- **The look:** a PS1-style renderer (400x712 internal, vertex snap, affine textures, 5-bit dither, no grain). The card art
  is the look bible: less red, orange and yellow, a visual icon UI, no clipping, no reused materials, full screen never
  stretches.

## The standalone build (11 Dec 2026)
- **Same engine, same game.** `src/` is the source that was live on the hub (27 Nov, round 8), byte for byte, with four
  changes: the hub's "All games" link became the theARlab mark, the live header's close button became decoration, media
  paths carry the build key, and the page lifts a loading curtain once every texture is on the GPU.
- **Runs from disk.** Chrome refuses file:// images in WebGL, so the build inlines every texture as a data URI, in three
  classic-script parts under 8.5 MB each, plus `models.js` for the two pigeon models. The repo keeps the real `.webp` and
  `.glb` files; `dist/` is generated and never committed.
- **One build key.** A hash of every input stamps each script, style and picture (`?v=`), because the host caches
  everything but the page for 24 hours.
- **The host's legal chip.** demo.thearlab.com pins a small legal notice to the bottom-left corner. On phones the game
  stops 44 px above the bottom edge so nothing playable sits under it. Desktop keeps that corner empty.
- **Words live in `copy/copy.js` only,** never in the code. No em dashes anywhere (`npm run check` fails on one).

## Open
- The supporting deck and its Download menu (Google Slides, PowerPoint, PDF) are not built, as on the original hub link.
