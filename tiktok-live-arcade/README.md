# TikTok LIVE Arcade (the showcase link)

The immersive link that presents theARlab's TikTok LIVE games in one TikTok-styled feed: the intro, a lineup of three
cards, Area 51 Jailbreak (film, story, how it plays, cast, towers, shop, play), Chat Built This (how it plays, the ride,
gifts, play), a "Coming soon?" card and the links. Round r2, live since 11 Dec 2026 at
https://demo.thearlab.com/tiktok-live-arcade/ (password protected; ask Youcef for it).

The Chat Built This game itself is the rest of this repo (one folder up). Area 51 Jailbreak is not in this repo yet.

## Run it

Static page, no build step. Serve `link/` with any static server and open it:

    npx serve link

`link/copy.js` holds every visible word; `link/app.js` renders the feed and embeds both games in an iframe from their
live demo addresses (the `GAME` object at the top). The demo password and the access keys are left out of this
repo on purpose, so the embedded games ask for the password inside the iframe.

## What is here

- `link/`: the page (index.html, app.js, copy.js, style.css, fonts, media). The Download menu points at
  `link/download/`, which is not in the repo (the deck files carry the password on their slides).
- `plan/deck.json`: the words of the 15-slide supporting deck.
- `deck/`: the deck composer and the native pptx builder (they also expect theARlab's house tools to run).
- `src/`: the scripts that cut the media for the page.
- `qa/`: screenshot, packing and delivery scripts.
- `brand.json`, `research/kits/genz.py`: the look the deck is built in.
