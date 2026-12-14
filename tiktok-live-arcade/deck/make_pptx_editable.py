# -*- coding: utf-8 -*-
"""
make_pptx_editable.py  .  theARlab PITCH DECK TEMPLATE  (V3)

V3 house builder: four types (hero, seq, chapter, canvas); the process is DECK-PROCESS.md.

Produces the NATIVE EDITABLE deck (THE SHIPPED DELIVERABLE) from deck.spec.json.

Every slide is real PowerPoint: editable text boxes, shapes, rule lines, flat brand
backgrounds and the real ar|lab logos. No slide images. Text wrapping is measured
against the actual Boldonse / Space Grotesk metrics (via Pillow) so the stacking matches
what PowerPoint renders. The client can open it and edit every word. This is never a
deck of screenshots.

Four types, not thirty six. Three are fixed layouts (hero: one picture and one hook;
seq: two to eight numbered frames; chapter: the card on the accent) and the fourth,
canvas, places pictures, boxes and text runs at explicit points on the 960 x 540 page,
so a composition that IS the idea gets composed by the project's own layout script off
this file's metrics instead of by adding a type here. mchero / mcseq / mcchapter /
mcfree stay as aliases, so a spec written before the rename keeps building.

NOTHING about a client is written in this file. The accent, the second accent, the ink
on the accent, the footer mark and the OSD face all arrive from the spec's `brand` block
through apply_brand(); the constants below are only the fallback.

Single source of truth: this script and deck.html BOTH read deck.spec.json, so the HTML
preview and the editable pptx cannot drift.

Type: Boldonse for every display tier over Space Grotesk for body, Poppins for micro copy
(running header, kicker, caption) and Space Mono for the OSD role (the
stamp, frame numbers, the chapter counter). All four are OFL Google Fonts and all four
are embedded by embed_fonts.py, so the deck reads right on a machine that has none of
them installed. Sizes come from the TYPE LADDER below, which is deck.html's -t-* ladder
in points.

Faces are a brand decision too (21 Oct 2026): brand.faces repoints display, body and micro and
adds an Arabic display face, staged from deck/assets/fonts/ (apply_faces()). Canvas elements may
turn (`rot`, degrees) and carry an html-only loop (`fx`); a canvas slide may draw no furniture
(`furn: false`); two poster tiers, `mega` and `giga`, sit above hero. A spec with none of these
builds exactly as it did before.

Requires: python-pptx, Pillow (uharfbuzz, optional: shapes Arabic under brand.faces).
Run:
    py make_pptx_editable.py                         # template example (deck.spec.json here)
    py make_pptx_editable.py path/to/deck.spec.json  # a project spec
    py make_pptx_editable.py <spec> -out "DECK (EDITABLE).pptx"
    py make_pptx_editable.py <spec> -google-safe    # DECK (GOOGLE SLIDES).pptx
    py make_pptx_editable.py <spec> -gif-stills     # every loop held on its chosen frame
    py make_pptx_editable.py <spec> -slides 11-33   # a straight cut, absolute numbering kept

-google-safe builds the SAME deck for the third surface a client opens it on.
Google Slides re-imports a pptx instead of rendering it and drops letter spacing,
animated GIFs, alpha fills and embedded fonts. The variant shares every line of
layout code with the shipped deck and only changes those four. See the GOOGLE
SLIDES SAFE MODE block below.
"""
import re
import sys
import time
import json
import hashlib
from pathlib import Path

from PIL import ImageFont
from pptx import Presentation
from pptx.util import Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN, MSO_AUTO_SIZE
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml import parse_xml
from pptx.oxml.ns import qn

# - paths (derived from THIS file, never hardcoded) -
DECK = Path(__file__).resolve().parent
LOGOS = DECK / "assets" / "logos"
FONTS = DECK / "assets" / "fonts"

# - BRAND palette (hex, no '#'). Mirrors deck.html :root. -
INK = "000000"
PAPER = "FFFFFF"
GREY1, GREY2, GREY3 = "CCCCCC", "B7B7B7", "5E5E5E"
# THE FOUR BRAND SLOTS, and every one of them is only a FALLBACK: apply_brand() prefers
# the spec's `brand` block, which is where a client's colours and mark belong. Nothing
# here names a client, so a deck scaffolded from this template starts in the house
# palette and is rethemed by editing deck.spec.json, never by editing this file.
ACCENT = "08FF87"          # the one pop.                        brand.accentHex
ACCENT2 = "5E5E5E"         # the second accent: the REC dot, a canvas token. brand.accent2Hex
ACC_INK = "000000"         # the ink on the accent slide.        brand.accentInkHex
MARK = {"dark": None, "accent": None, "h": 15}   # the client mark, footer left. brand.mark
LINE_L, LINE_D = "E8E8E8", "242424"
KV_DARK_A, KV_DARK_B = "222222", "050505"   # key-visual placeholder gradient

# - fonts: four ROLES, four families -
# Roles, not brands. Repointing the deck's type is four strings here, the matching files
# under assets/fonts/, and the same four names in embed_fonts.py.
#
#   display  Boldonse       one cut, OFL. Caps are 1.19em tall against Poppins' 0.70,
#                           which is the whole reason the ladder reads so much bigger.
#   body     Space Grotesk  Regular / Bold, OFL.
#   micro    Poppins        running header, footer, kicker, caption.
#   osd      Space Mono     the stamp, the frame numbers, the chapter counter: the one
#                           monospaced voice, OFL. A project swaps it with brand.osd.
DISPLAY, BODY, MICRO = "Boldonse", "Space Grotesk", "Poppins"
OSD = "Space Mono"
# BRAND FACES (21 Oct 2026, promoted from the Aujan Rani Gen Z deck). brand.json "faces" can
# repoint the display, body (and micro) roles and add an ARABIC display face:
#     "faces": {"display": {"family": "Lilita One", "file": "assets/fonts/LilitaOne-Regular.ttf", "lh": 1.08},
#               "arabic":  {"family": "Lalezar", "file": "assets/fonts/Lalezar-Regular.ttf"},
#               "body":    {"family": "Tajawal", "file": "assets/fonts/Tajawal-Regular.ttf",
#                           "bold": "assets/fonts/Tajawal-Bold.ttf"}}
# apply_faces() (below, called by apply_brand() and once at import) swaps them in. A deck with no
# "faces" keeps the four house faces, the 1.42 display leading and the historic integer-ppem
# measure, so every deck built before this date rebuilds byte for byte the same.
ARABIC_DISPLAY = None      # the Arabic display face; None = no Arabic routing (the house path)
FACES = None               # the brand.faces block in force, or None for the house faces
MEASURE_EM = None          # None = measure at the integer point size (house); 1000 under brand.faces
# The historic role names. verify_layout.py (G12) asks the builder that MADE a pptx which
# display face it is on by reading GILROY off the module, and falls back to LEXEND when a
# run names a family this builder does not stage, so these two are the gate's handle on
# this file and not decoration. Keep them pointing at the roles.
GILROY, LEXEND = DISPLAY, BODY
FONT_FILE = {
    ("Boldonse", True):       FONTS / "Boldonse-Regular.ttf",       # display, every tier
    ("Boldonse", False):      FONTS / "Boldonse-Regular.ttf",
    ("Space Grotesk", True):  FONTS / "SpaceGrotesk-Bold.ttf",      # body, emphasis
    ("Space Grotesk", False): FONTS / "SpaceGrotesk-Regular.ttf",   # body
    ("Poppins", True):        FONTS / "Poppins-Bold.ttf",           # micro copy
    ("Poppins", False):       FONTS / "Poppins-Regular.ttf",
    ("Space Mono", True):     FONTS / "SpaceMono-Regular.ttf",      # osd
    ("Space Mono", False):    FONTS / "SpaceMono-Regular.ttf",
}
# A face that ships ONE cut. Asking PowerPoint for bold on it gets a synthetic smear that
# no embedded outline backs, so the flag is dropped at emit time. measure() still resolves
# either key above, so nothing downstream has to know. apply_brand() adds a swapped-in OSD
# family here too, because brand.osd declares exactly one file.
SINGLE_WEIGHT = {"Boldonse", "Space Mono"}
_fc = {}
# Arabic letters (the Arabic, Arabic Supplement, Arabic Extended-A and both presentation-form
# blocks). A run that holds one is set in the Arabic display face, right to left, under brand.faces.
_AR = re.compile("[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]")


def is_arabic(t):
    """True when a run carries Arabic letters: it is then set in the Arabic face, right to left."""
    return bool(_AR.search(str(t or "")))


def face_for(fam, text):
    """The face a run is really set in: under brand.faces a display run holding Arabic goes to the
    Arabic display face. The house path (no faces) never re-routes."""
    return ARABIC_DISPLAY if (ARABIC_DISPLAY and fam == DISPLAY and is_arabic(text)) else fam

# - geometry (points; slide is 960 x 540 pt = 13.333 x 7.5 in) -
PW, PH = 960.0, 540.0
MX = 76.0
CW = PW - 2 * MX          # 808
LOGO_Y, LOGO_H = 30.0, 13.0
FOOT_Y = 500.0
CONTENT_TOP, CONTENT_BOT = 70.0, 476.0

# - THE TYPE LADDER -
# The SAME nine tiers deck.html declares as -t-* in :root, converted once. A tier is
# stored in cqw (percent of the page width) because that is the one unit both surfaces
# agree on: deck.html reads it straight, and this file multiplies it by CQW below.
#
# The ladder was measured off the reference deck, which was set on a 720 pt page where
# 1cqw = 7.2 pt. This page is 960 pt, so the same tier lands on a bigger point number
# and an IDENTICAL fraction of the slide. Both columns are printed so nobody has to
# re-derive it: change a tier here and change it in deck.html's :root, or G13 drift is
# the only thing left holding the two surfaces together.
#
#   tier         cqw     ref pt (720)   here pt (960)   role
#   hero         8.30      60             79.7          cover headline
#   statement    5.00      36             48.0          statement / divider / close
#   bigstat      4.40      31.7           42.2          the number on a stats slide
#   title        3.75      27             36.0          section title / content head
#   label        2.50      18             24.0          stat label, grid cell title
#   body-lead    1.67      12             16.0          the lead paragraph
#   body         1.53      11             14.7          body copy
#   note         1.25       9             12.0          annotation, column note
#   header       0.97       7              9.3          running header, footer, kicker
#   micro        0.83       6              8.0          smallest chip or caption
CQW = PW / 100.0                     # 9.6 pt per cqw on this 960 pt page
CQH = PH / 100.0                     # 5.4 pt per cqh (ported from the adidas x Strava builder)
LADDER_CQW = {
    "hero": 8.3, "statement": 5.0, "bigstat": 4.4, "title": 3.75, "label": 2.5,
    "body-lead": 1.67, "body": 1.4583333333, "note": 1.25, "header": 1.1458333333, "micro": 0.83,
    # two poster tiers above hero, for the word that IS the slide (the genz kit, Oct 2026). Canvas
    # text only: no fixed layout above uses them, so a house deck never sees them.
    "mega": 13.0, "giga": 16.5739648,
}
T_HERO      = LADDER_CQW["hero"] * CQW
T_STATEMENT = LADDER_CQW["statement"] * CQW
T_BIGSTAT   = LADDER_CQW["bigstat"] * CQW
T_TITLE     = LADDER_CQW["title"] * CQW
T_LABEL     = LADDER_CQW["label"] * CQW
T_BODY_LEAD = LADDER_CQW["body-lead"] * CQW
T_BODY      = LADDER_CQW["body"] * CQW
T_NOTE      = LADDER_CQW["note"] * CQW
T_HEADER    = LADDER_CQW["header"] * CQW
T_MICRO     = LADDER_CQW["micro"] * CQW
T_MEGA      = LADDER_CQW["mega"] * CQW       # 124.8 pt, a poster word
T_GIGA      = LADDER_CQW["giga"] * CQW       # 182.4 pt, the word that is the slide

# Boldonse sets caps 1.19em tall AND descends 0.40em, so two stacked display lines need
# about 1.4 between baselines before the cap of one touches the descender of the one above.
# Measured on the cover at 1.28: the N of line two ran into the dd of line one. This is
# deck.html's -lh-display and textbox() writes it as EXACT POINTS, so every box below is
# sized from the tier times this number rather than from a figure someone once eyeballed.
LH_DISPLAY = 1.42
LH_DISPLAY_HOUSE = LH_DISPLAY      # what apply_faces() puts back when a spec carries no faces


def _font(fam, bold, size):
    k = (fam, bool(bold), int(round(size)))
    if k not in _fc:
        _fc[k] = ImageFont.truetype(str(FONT_FILE[(fam, bool(bold))]), int(round(size)))
    return _fc[k]


_HB = {}


def _hb_width(text, fam, bold, size):
    """Shaped advance width of an Arabic run (brand.faces only). Pillow without raqm measures
    Arabic letter by letter in their isolated forms, about 40 percent wider than the joined word a
    browser, PowerPoint or Google Slides paints. HarfBuzz shapes it the way they do. None when
    uharfbuzz is not installed (measure() then falls back to Pillow)."""
    try:
        import uharfbuzz as hb
    except ImportError:
        return None
    key = (fam, bool(bold))
    if key not in _HB:
        blob = hb.Blob.from_file_path(str(FONT_FILE[key]))
        face = hb.Face(blob)
        _HB[key] = (hb.Font(face), face.upem)
    font, upem = _HB[key]
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(font, buf, {})
    adv = sum(p.x_advance for p in buf.glyph_positions)
    return adv * size / upem


def measure(text, fam, bold, size, tracking=0.0):
    """Advance width at the REAL (fractional) point size, plus the run's tracking.

    _font() rasterises at an integer ppem, so the body tier (14.688) measured at 15
    over-wrapped by 2.1 percent; advances scale linearly with ppem, so scaling back
    recovers it. `tracking` is the run's spc in POINTS: PowerPoint adds it after every
    character, so a tracked headline measured without it fits in the box here and wraps
    one row wider in the file. G12 passes it in, so size a tracked line with it too.

    Under brand.faces (MEASURE_EM = 1000) the face is measured at a 1000 unit em and scaled:
    at a small integer ppem Pillow rounds every advance to a whole pixel, so a 12 pt Space Mono
    label measured 7.0 pt a glyph against its true 7.34 and every mono pill wrapped its last word
    (measured on the Rani deck, 19 Oct 2026). An Arabic run is shaped with HarfBuzz there too.
    The house path keeps the integer-ppem measure so old decks wrap exactly as they did."""
    text = str(text)
    if FACES is not None:
        fam = face_for(fam, text)
        if is_arabic(text):
            w = _hb_width(text, fam, bold, size)
            if w is not None:
                return (w + tracking * len(text)) if tracking else w
    if MEASURE_EM:
        w = _font(fam, bold, MEASURE_EM).getlength(text) * (size / float(MEASURE_EM))
    else:
        n = max(1, int(round(size)))
        w = _font(fam, bold, size).getlength(text) * (size / n)
    return (w + tracking * len(text)) if tracking else w


def wrap(text, fam, bold, size, max_w, tracking=0.0):
    lines, cur = [], ""
    for word in str(text).split(" "):
        t = (cur + " " + word).strip()
        if not cur or measure(t, fam, bold, size, tracking) <= max_w:
            cur = t
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines or [""]


def natural_lh(fam, bold, size):
    a, d = _font(fam, bold, size).getmetrics()
    return a + d


def font_em(fam, bold):
    """(ascent, descent) as a fraction of the em. Boldonse is 1.52 / 0.40."""
    a, d = _font(fam, bold, 1000).getmetrics()
    return a / 1000.0, d / 1000.0


def nlines(runs, max_w):
    """How many lines this run list wraps to inside max_w, counting the tracking.

    measure() reads glyph advances only, so a tracked caption (spc=1.4 on a 7.9 pt
    line) measures narrower than PowerPoint paints it and the count comes back one
    line short. Tracking adds spc points after every character, so shrinking the box
    by that same ratio gives the real count without a second wrapping routine.
    """
    if not runs:
        return 0
    fam, bold, size = runs[0]["fam"], runs[0]["bold"], runs[0]["sz"]
    spc = runs[0].get("spc", 0.0)
    text = "".join(r["t"] for r in runs)
    w = max_w
    if spc and text:
        plain = measure(text, fam, bold, size)
        if plain > 0:
            w = max_w * plain / (plain + spc * len(text))
    return len(wrap(text, fam, bold, size, w))


def para_h(runs, max_w, ls):
    """Height of a wrapped paragraph, at the SAME leading textbox() writes into the pptx.

    `ls` is a multiple of the FONT SIZE, exactly what CSS line-height means in deck.html,
    and textbox() emits it as a:spcPts. It used to be a multiple of the font's own natural
    line height, which was a third number that neither surface used, and which would now
    be 1.92 x size on Boldonse against 1.28 x size on the slide.
    """
    if not runs:
        return 0.0
    fam, bold, size = runs[0]["fam"], runs[0]["bold"], runs[0]["sz"]
    text = "".join(r["t"] for r in runs)
    n = len(wrap(text, fam, bold, size, max_w))
    return n * size * ls


# =========================================================================
# GOOGLE SLIDES SAFE MODE  (-google-safe)
# =========================================================================
# Google Slides RE-INTERPRETS a pptx instead of rendering it, and drops exactly
# the things this deck leans on. The variant shares every line of layout code
# with the real builder (same archetype functions, same geometry), and only
# changes what Google cannot carry:
#
#   1. letter spacing Google throws `spc` away, so chips and pills are sized off
#                     the UNTRACKED text width plus padding. The runs keep their
#                     spc (PowerPoint and Keynote stay correct); the chip is
#                     airy-tracked in PowerPoint, snug in Google, aligned in both.
#                     This is the biggest single cause of "it looks broken".
#   2. animation      every GIF becomes ONE chosen still frame (mid-loop, sharp,
#                     away from cuts and camera moves), never frame 0.
#   3. transparency   every alpha fill is BAKED into the imagery at encode time,
#                     so the slide carries opaque JPEGs and zero <a:alpha>.
#   4. embedded fonts ignored on import, so gs_finalise() repoints the theme at the
#                     display face and gates every run on declaring one of the three
#                     house typefaces (Boldonse, Space Grotesk, Poppins) by name. All
#                     three are Google Fonts, so Slides resolves them from its own
#                     library instead of falling back to Arial.
#
# Text is NEVER outlined and slides are NEVER flattened into pictures: only the
# background imagery under the copy is composited. Every word stays a real run.
GOOGLE_SAFE = False
GS_DIR = DECK / "build" / "google-safe"
GS_PX = 2.0            # px per pt for composited plates -> 1920 x 1080
GS_PLATE_Q = 88        # JPEG quality for a full-slide plate
GS_STILL_Q = 85        # JPEG quality for an inline still
GS_STILL_MAX = 720     # longest side of an inline still (ref cells place at ~294 px)
GS_UNDER = "141418"    # the dark plate a glass chip sits on, for opaque blending
_FLAT = None           # active flatten collector (ordered ops) or None
_GS_PICK = {}          # gif path -> (frame index, frame count)
_GS_STILLS = {}        # gif name -> (index, count, jpg path)  for the contact sheet
# -gif-stills on its own: hold every loop on the SAME chosen frame google-safe would
# pick, but ship the deck otherwise untouched. The html preview keeps playing the loop;
# the pptx is calmer, lighter and safe to email. Off by default, so a plain build embeds
# the loop exactly as before.
SWAP_STILLS = False
GIF_STILL_MAX = 1600   # longest side of a -gif-stills swap (google-safe uses GS_STILL_MAX)


def _gs_score_frames(path):
    """Per-frame measurements for a GIF, taken on 160px thumbnails.

    sharp    stddev of the edge map. LOCAL contrast: high on a crisp frame, low on a
             motion-blurred one, but also high on an empty, hard-lit wall, which is
             why it can never be the whole score on its own.
    motion   neighbour-to-neighbour delta: a hard cut or a whip pan spikes it.
    content  MEAN of the edge map, i.e. edge density: how much is actually IN the
             shot. A populated frame beats an empty room on this one.
    ent      histogram entropy: the same question asked a second way, tonally.
    lluma    mean luminance of the LEFT THIRD, which is the slide's text zone. White
             headline and body copy sit there, so a bright left third is a defect.
    """
    from PIL import Image, ImageSequence, ImageChops, ImageFilter, ImageStat
    thumbs = []
    with Image.open(path) as im:
        for fr in ImageSequence.Iterator(im):
            t = fr.convert("L")
            w0, h0 = t.size
            t = t.resize((160, max(1, int(round(160 * h0 / max(1, w0))))), Image.BILINEAR)
            thumbs.append(t)
    n = len(thumbs)
    sharp, content, ent, lluma = [], [], [], []
    for t in thumbs:
        st = ImageStat.Stat(t.filter(ImageFilter.FIND_EDGES))
        sharp.append(st.stddev[0])
        content.append(st.mean[0])
        ent.append(t.entropy())
        w, h = t.size
        lluma.append(ImageStat.Stat(t.crop((0, 0, max(1, w // 3), h))).mean[0])
    diff = [0.0] * n
    for i in range(1, n):
        diff[i] = ImageStat.Stat(ImageChops.difference(thumbs[i], thumbs[i - 1])).mean[0]
    motion = [max(diff[i], diff[i + 1] if i + 1 < n else diff[i]) for i in range(n)]
    return n, sharp, motion, content, ent, lluma


# text-zone luminance: below the floor a frame is fully dark behind white type, above
# floor+span it is fully washed out. Absolute (not pool-relative) on purpose: a loop
# that is dark all the way through must not have its darkest frames "punished" by
# normalisation, and a loop that is bright all the way through must not be told one of
# its bright frames is dark.
GS_DARK_FLOOR, GS_DARK_SPAN = 72.0, 120.0
# weights: content, entropy, sharpness, text-zone darkness
GS_PICK_W = (0.34, 0.22, 0.10, 0.60)
GS_BLUR_KEEP = 0.72        # a frame under this share of the pool's best sharpness is blurred


def gs_pick_frame(path):
    """Choose the frame that best REPRESENTS the loop as one still.

    Not frame 0 (which is what PowerPoint and Google both freeze on, and which is
    routinely a fade-in or a cut). Candidates are drawn from the middle of the loop;
    frames whose neighbour-to-neighbour delta is high are dropped (that is a hard cut
    or a fast camera move); frames well under the pool's best sharpness are dropped
    (that is motion blur).

    What wins from what is left is NOT the sharpest frame. Sharpness alone rewards a
    static, empty, hard-lit room, which is exactly backwards for reference footage: a
    reference has to read as the concept standalone (house RULE 5), so it has to have
    the subject in it, and the copy has to stay legible on top of it. So the pick is
    scored on edge density and entropy (is anything in shot) plus how dark the LEFT
    THIRD is (the headline and body sit there in white). Returns (index, frame count)."""
    key = str(path)
    if key in _GS_PICK:
        return _GS_PICK[key]
    n, sharp, motion, content, ent, lluma = _gs_score_frames(path)
    if n <= 1:
        pick = 0
    else:
        lo = max(1, int(n * 0.30))
        hi = max(lo + 1, int(n * 0.72))
        cand = list(range(lo, min(hi, n))) or list(range(n))
        calm_order = sorted(motion)
        thr = calm_order[max(0, int(len(calm_order) * 0.55) - 1)]
        pool = [i for i in cand if motion[i] <= thr] or cand
        smax = max(sharp[i] for i in pool)
        crisp = [i for i in pool if sharp[i] >= GS_BLUR_KEEP * smax] or pool

        def nrm(vals):
            a = min(vals[i] for i in crisp)
            b = max(vals[i] for i in crisp)
            r = (b - a) or 1.0
            return {i: (vals[i] - a) / r for i in crisp}

        C, E, S = nrm(content), nrm(ent), nrm(sharp)
        wc, we, ws, wd = GS_PICK_W

        def score(i):
            dark = 1.0 - min(1.0, max(0.0, (lluma[i] - GS_DARK_FLOOR) / GS_DARK_SPAN))
            return wc * C[i] + we * E[i] + ws * S[i] + wd * dark
        pick = max(crisp, key=score)
    _GS_PICK[key] = (pick, n)
    return pick, n


def gs_still_image(path):
    """The chosen frame of a GIF (or the image itself) as a full-res RGB PIL image."""
    from PIL import Image
    p = Path(path)
    if p.suffix.lower() != ".gif":
        with Image.open(p) as im:
            return im.convert("RGB")
    idx, _ = gs_pick_frame(p)
    with Image.open(p) as im:
        im.seek(idx)
        return im.convert("RGB")


# -google-motion (11 Oct 2026, Youcef): the Google Slides file is THE client version, so everything that moves
# in deck.html moves in it too. It is the google-safe file (Google's leading, scrims baked, chips untracked) with
# every loop embedded as a real animated GIF, PRE-CROPPED to its frame so Slides never has to crop it, every film
# deck.html plays turned into a GIF the same way, and every plate with a moving layer rebuilt frame by frame
# with its scrims baked in. tools/gslides_pack.py splits it into equal parts under Google's upload cap.
GS_MOTION = False
# Quality, measured (Youcef, 11 Oct 2026: "the GIFs are very, very low quality"): 854 px / 10 fps / 160 colours read
# soft, choppy and wormy at full bleed. Films and plates are now 1600 px / 15 fps / 256 colours through
# tools/slides_animate.hq_gif (gifsicle's lossy pass keeps the cover at the old size); loops keep their own pixels.
GS_MOTION_FILM_W = 1600  # px width of a film or moving plate turned GIF
GS_MOTION_FPS = 15
GS_MOTION_GIF_FPS = 25   # a GIF moving inside a plate keeps the house loop rate, not the film rate
GS_MOTION_MAX_S = 8.0    # seconds of a film kept in its GIF
GS_MOTION_Q = "q2"       # recipe tag in every cached file name: a new recipe never reuses an old GIF


def _gs_sig(src):
    st = Path(src).stat()
    return f"{st.st_size}:{st.st_mtime_ns}"


def _gs_cached(out, src):
    """A cached motion GIF is reused only if it was made from THIS source: its `.src` sidecar holds the source's
    size and mtime. An mtime comparison alone is fooled by a replaced loop synced with its old timestamp (shutil.copy2
    keeps it), which shipped four stale precedent loops on 11 Oct 2026."""
    sc = Path(str(out) + ".src")
    return out.exists() and sc.exists() and sc.read_text() == _gs_sig(src)


def _gs_mark(out, src):
    Path(str(out) + ".src").write_text(_gs_sig(src))
    return out


def _gs_anim():
    """tools/slides_animate.py (the house encoder: hq_gif, squeeze, gifsicle), found up the tree."""
    import os
    engine = Path(os.environ["ARLAB_ENGINE_ROOT"]) if os.environ.get("ARLAB_ENGINE_ROOT") else DECK
    root = next((d for d in [engine, DECK, *DECK.parents] if (d / "tools" / "slides_animate.py").exists()), None)
    if root is None:
        return None
    if str(root / "tools") not in sys.path:
        sys.path.insert(0, str(root / "tools"))
    import slides_animate as SA
    return SA


def _ffmpeg():
    import os
    if os.environ.get("ARLAB_PORTABLE") == "1" or os.name != "nt":
        return _gs_anim().ffmpeg()
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return "ffmpeg"


def gs_moving(path):
    """The moving source behind a picture: the GIF itself, or the MP4 a film poster stands in for."""
    p = Path(path)
    if not p.is_absolute():
        p = DECK / p
    if p.suffix.lower() == ".gif":
        return p
    mp4 = p.with_suffix(".mp4")
    if p.parent.name == "motion" and mp4.exists():
        return mp4
    return None


def gs_motion_gif(path, box_w, box_h):
    """An animated GIF cut to the box's exact aspect (centre, like every cover-crop in this builder), so the
    pptx places it uncropped. A GIF is NEVER re-quantised: within 1.5% of the box's aspect its own bytes ship; else
    gifsicle crops it losslessly (same palettes, frames and timing). A film becomes a GIF through hq_gif at
    GS_MOTION_FILM_W and GS_MOTION_FPS."""
    import shutil
    import subprocess
    from PIL import Image
    src = gs_moving(path)
    a = float(box_w) / float(box_h)
    out = GS_DIR / "motion" / f"{Path(path).stem}-{int(round(a * 1000))}-{GS_MOTION_Q}.gif"
    if _gs_cached(out, src):
        return out
    out.parent.mkdir(parents=True, exist_ok=True)
    SA = _gs_anim()
    if src.suffix.lower() == ".gif":
        with Image.open(src) as im:
            w, h = im.size
        cw, ch = (min(w, int(h * a)), min(h, int(w / a)))
        if abs((w / float(h)) - a) / a <= 0.015 or (cw, ch) == (w, h):
            shutil.copyfile(src, out)
        elif SA is not None and SA.gifsicle():
            x, y = (w - cw) // 2, (h - ch) // 2
            subprocess.run([SA.gifsicle(), "--no-warnings", "--crop", f"{x},{y}+{cw}x{ch}", "-o", str(out), str(src)],
                           check=True)
            # a lossless crop rewrites the LZW and throws away the source's lossy savings (ST.05's promise loop went
            # from 7.9 MB to 46 MB): the same light lossy pass brings it back, no new palette, no new dither
            if out.stat().st_size > 1.2 * src.stat().st_size:
                SA.squeeze(out)
        else:   # no gifsicle: crop with one 256-colour palette and no new dither (the source has at most 256)
            subprocess.run([_ffmpeg(), "-y", "-loglevel", "error", "-i", str(src), "-vf",
                            f"crop={cw}:{ch},split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];"
                            "[b][p]paletteuse=dither=none", "-loop", "0", str(out)], check=True)
        return _gs_mark(out, src)
    crop = f"crop='trunc(min(iw,ih*{a:.5f})/2)*2':'trunc(min(ih,iw/{a:.5f})/2)*2'"
    if SA is not None:
        SA.hq_gif(["-t", str(GS_MOTION_MAX_S), "-i", str(src)], out, f"fps={GS_MOTION_FPS},{crop}", GS_MOTION_FILM_W)
        return _gs_mark(out, src)
    vf = (f"fps={GS_MOTION_FPS},{crop},scale='min({GS_MOTION_FILM_W},iw)':-2:flags=lanczos,split[a][b];"
          "[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle")
    subprocess.run([_ffmpeg(), "-y", "-loglevel", "error", "-t", str(GS_MOTION_MAX_S), "-i", str(src), "-vf", vf,
                    "-loop", "0", str(out)], check=True)
    return _gs_mark(out, src)


def gs_media_for(path, box_w, box_h):
    """gs_media, unless this is the motion file and the picture moves: then its pre-cropped animated GIF."""
    if GS_MOTION and gs_moving(path) is not None:
        return gs_motion_gif(path, box_w, box_h)
    return gs_media(path)


def _gs_motion_plate(ops, canvas, out):
    """A plate whose background moves, rebuilt frame by frame (tools/slides_animate.py composites exactly as
    _gs_render_plate does). Returns the GIF, or None when nothing in the plate moves."""
    movers = [k for k, o in enumerate(ops) if o["op"] == "img" and o.get("img") and gs_moving(o["img"])]
    if not movers:
        return None
    gif = out.with_name(f"{out.stem}-{GS_MOTION_Q}.gif")
    src = gs_moving(ops[movers[0]]["img"])
    if _gs_cached(gif, src):
        return gif
    SA = _gs_anim()
    if SA is None:
        return None
    tmp = GS_DIR / "motion" / "tmp"
    fps = GS_MOTION_GIF_FPS if src.suffix.lower() == ".gif" else GS_MOTION_FPS
    frames = SA.moving_frames(src, fps, GS_MOTION_MAX_S, tmp / "frames")
    SA.plate_gif({"canvas": list(canvas), "ops": ops}, movers[0], frames, sys.modules[__name__], gif,
                 GS_MOTION_FILM_W, fps, tmp / "plate")
    return _gs_mark(gif, src)


def gs_media(path):
    """Resolve a media path for the current mode. In google-safe mode, or under
    -gif-stills, a GIF is replaced by a JPEG of its chosen frame (same aspect, so every
    cover-crop and contain-fit downstream is unchanged). Anything else passes straight
    through."""
    p = Path(path)
    if not (GOOGLE_SAFE or SWAP_STILLS) or p.suffix.lower() != ".gif":
        return p
    from PIL import Image
    GS_DIR.mkdir(parents=True, exist_ok=True)
    idx, n = gs_pick_frame(p)
    out = GS_DIR / f"{p.stem}-f{idx:03d}{'' if GOOGLE_SAFE else '-full'}.jpg"
    if not out.exists() or out.stat().st_mtime_ns < p.stat().st_mtime_ns:
        im = gs_still_image(p)
        w, h = im.size
        sc = min(1.0, (GS_STILL_MAX if GOOGLE_SAFE else GIF_STILL_MAX) / float(max(w, h)))
        if sc < 1.0:
            im = im.resize((max(1, int(round(w * sc))), max(1, int(round(h * sc)))), Image.LANCZOS)
        im.save(out, "JPEG", quality=GS_STILL_Q, subsampling=1, optimize=True)
    _GS_STILLS[p.name] = (idx, n, str(out))
    return out


def _gs_cover(im, w, h):
    """Cover-crop a PIL image to exactly w x h px (the PIL twin of _cover_crop)."""
    from PIL import Image
    iw, ih = im.size
    if iw < 1 or ih < 1:
        return Image.new("RGB", (w, h), (0, 0, 0))
    sc = max(w / float(iw), h / float(ih))
    nw, nh = max(w, int(round(iw * sc))), max(h, int(round(ih * sc)))
    im2 = im.resize((nw, nh), Image.LANCZOS)
    ox, oy = (nw - w) // 2, (nh - h) // 2
    return im2.crop((ox, oy, ox + w, oy + h))


def _gs_rgb(hex_):
    return tuple(int(hex_[i:i + 2], 16) for i in (0, 2, 4))


def _gs_ramp(stops, t):
    """Alpha percentage at position t (0..100) across a clamped stop list."""
    if t <= stops[0][0]:
        return stops[0][1]
    for (p0, a0), (p1, a1) in zip(stops, stops[1:]):
        if t <= p1:
            f = 0.0 if p1 == p0 else (t - p0) / float(p1 - p0)
            return a0 + (a1 - a0) * f
    return stops[-1][1]


def _gs_mask(w, h, stops, ang):
    """An L-mode alpha mask. ang 0 = left to right, ang 90 = top to bottom, which
    are the two DrawingML gradient directions this builder uses."""
    from PIL import Image
    n = max(1, w if int(ang) % 180 == 0 else h)
    vals = [int(round(_gs_ramp(stops, (i / float(n - 1) * 100.0) if n > 1 else 0.0) * 255.0 / 100.0))
            for i in range(n)]
    if int(ang) % 180 == 0:
        strip = Image.new("L", (n, 1))
        strip.putdata(vals)
    else:
        strip = Image.new("L", (1, n))
        strip.putdata(vals)
    return strip.resize((w, h), Image.BILINEAR)


def _gs_placeholder(w, h):
    """The KV dark gradient, drawn in PIL, for a layer whose asset is missing."""
    from PIL import Image
    a, b = _gs_rgb(KV_DARK_A), _gs_rgb(KV_DARK_B)
    strip = Image.new("RGB", (1, max(2, h)))
    strip.putdata([tuple(int(round(a[k] + (b[k] - a[k]) * (i / float(max(1, h - 1)))))
                         for k in range(3)) for i in range(max(2, h))])
    return strip.resize((w, h), Image.BILINEAR)


def _gs_plate_key(ops, canvas):
    blob = []
    for o in ops:
        if o["op"] == "img":
            p = o.get("img")
            if p and Path(p).exists():
                st = Path(p).stat()
                # the chosen frame is part of the key, so a cached plate can never
                # outlive a change to the frame-picking rule, and every loop in the
                # plate is logged to frames.json even on a cache hit
                frame = gs_pick_frame(p)[0] if Path(p).suffix.lower() == ".gif" else -1
                blob.append(["img", Path(p).name, st.st_mtime_ns, st.st_size, frame, o["box"]])
            else:
                blob.append(["ph", o["box"]])
        else:
            blob.append(["scrim", o["hex"], o["stops"], o.get("ang", 0), o["box"]])
    payload = json.dumps([canvas, GS_PX, GS_PLATE_Q, blob], sort_keys=True, default=str)
    return hashlib.sha1(payload.encode("utf-8")).hexdigest()[:16]


def _gs_render_plate(ops, canvas):
    """Composite the captured image layers and alpha scrims into ONE opaque JPEG.
    This is where the transparency stops being transparency."""
    from PIL import Image
    GS_DIR.mkdir(parents=True, exist_ok=True)
    key = _gs_plate_key(ops, canvas)
    out = GS_DIR / f"plate-{key}.jpg"
    # what went into the plate, so tools/slides_animate.py can rebuild it frame by frame when one of its layers
    # moves (a loop or a film): Slides then plays the plate with the same scrims baked into every frame
    rec = out.with_suffix(".json")
    if not rec.exists():
        rec.write_text(json.dumps({"canvas": list(canvas), "ops": ops}, default=str), encoding="utf-8")
    if GS_MOTION:
        moving = _gs_motion_plate(ops, canvas, out)
        if moving is not None:
            return moving
    if out.exists():
        return out
    cx0, cy0, cwp, chp = canvas
    W, H = int(round(cwp * GS_PX)), int(round(chp * GS_PX))
    plate = Image.new("RGB", (W, H), (0, 0, 0))
    for o in ops:
        bx, by, bw, bh = o["box"]
        x, y = int(round((bx - cx0) * GS_PX)), int(round((by - cy0) * GS_PX))
        w, h = max(1, int(round(bw * GS_PX))), max(1, int(round(bh * GS_PX)))
        if o["op"] == "img":
            src = o.get("img")
            tile = _gs_cover(gs_still_image(src), w, h) if (src and Path(src).exists()) \
                else _gs_placeholder(w, h)
            plate.paste(tile, (x, y))
        else:
            wash = Image.new("RGB", (w, h), _gs_rgb(o["hex"]))
            plate.paste(wash, (x, y), _gs_mask(w, h, o["stops"], o.get("ang", 0)))
    plate.save(out, "JPEG", quality=GS_PLATE_Q, subsampling=1, optimize=True)
    return out


class flatten_bg(object):
    """Context manager. Outside google-safe mode it is a pure no-op, so the shipped
    deck cannot drift by a single pixel. Inside it, every background image and every
    alpha scrim drawn in the block is CAPTURED instead of placed, baked into one
    opaque JPEG and dropped in as a single picture at the same z-position.

    Pass a `canvas` tighter than the slide whenever the block does not own the whole
    page. The plate lands ABOVE everything drawn before the block, so a full-slide
    canvas on a builder that already drew its heading would paint over the heading.
    """

    def __init__(self, slide, canvas=(0.0, 0.0, PW, PH)):
        self.slide, self.canvas, self.prev, self.mark = slide, canvas, None, 0

    def __enter__(self):
        global _FLAT
        if GOOGLE_SAFE:
            self.prev, _FLAT = _FLAT, []
            self.mark = len(self.slide.shapes._spTree)
        return self

    def __exit__(self, *exc):
        global _FLAT
        if not GOOGLE_SAFE:
            return False
        ops, _FLAT = _FLAT, self.prev
        if exc[0] is not None or not ops:
            return False
        plate = _gs_render_plate(ops, self.canvas)
        x, y, w, h = self.canvas
        pic = self.slide.shapes.add_picture(str(plate), Pt(x), Pt(y), Pt(w), Pt(h))
        no_shadow(pic)
        # slot the plate back in at the z-position the captured imagery held, so
        # anything drawn on top inside the block (dots, captions) stays on top.
        self.slide.shapes._spTree.insert(self.mark, pic._element)
        return False


def _flat_img(img, x, y, w, h):
    """Record an image layer for the active plate. True if it was captured."""
    if _FLAT is None:
        return False
    _FLAT.append({"op": "img", "img": (str(img) if img else None), "box": (x, y, w, h)})
    return True


def _flat_scrim(x, y, w, h, hex_, stops, ang=0):
    if _FLAT is None:
        return False
    _FLAT.append({"op": "scrim", "hex": hex_, "stops": list(stops), "ang": ang, "box": (x, y, w, h)})
    return True


def _gs_blend(fg_hex, bg_hex, alpha_pct):
    f, b = _gs_rgb(fg_hex), _gs_rgb(bg_hex)
    a = alpha_pct / 100.0
    return "".join(f"{int(round(f[i] * a + b[i] * (1 - a))):02X}" for i in range(3))


GS_CHIP_MINPAD = 5.0   # the air a tracked run must still have inside its own chip


def gs_pad(pad2, spc, n, minpad=GS_CHIP_MINPAD):
    """Total horizontal padding for a chip.

    Outside google-safe mode this is the designed padding, untouched. Inside it, the
    chip is sized off the UNTRACKED text (Google drops `spc`, so an untracked-sized
    chip is what keeps a row aligned there) but the padding is floored so the run,
    which KEEPS its spc, still fits with `minpad` a side in PowerPoint and Keynote.
    Without the floor a 22 character label at 1.2pt tracking needs 26.4pt more than
    its untracked width and walks straight out of an 11pt-padded pill into the next
    one, which is exactly the collision this variant exists to prevent."""
    if not GOOGLE_SAFE:
        return pad2
    return max(pad2, spc * n + 2 * minpad)


def _gs_write_stills_manifest():
    """Record which frame of which loop was chosen, so the pick is auditable and a
    contact sheet can be assembled and LOOKED at (house reference standard, RULE 5)."""
    if not _GS_PICK:
        return
    GS_DIR.mkdir(parents=True, exist_ok=True)
    rows = {}
    for path, (idx, n) in sorted(_GS_PICK.items()):
        name = Path(path).name
        still = _GS_STILLS.get(name)
        rows[name] = {"frame": idx, "frames": n, "at": round(idx / max(1, n - 1), 3),
                      "still": (Path(still[2]).name if still else None)}
    (GS_DIR / "frames.json").write_text(json.dumps(rows, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    print(f"  google-safe stills: {len(rows)} loops frozen, picks logged to build/google-safe/frames.json")


# - run model -
def R(t, fam=None, sz=12.0, color=GREY3, bold=False, spc=0.0, caps=False, hl=None):
    # fam=None is the BODY role read at call time, so a body face swapped in by apply_faces()
    # is the default too (a default argument bound at import would keep the house face)
    return dict(t=(t.upper() if caps else t), fam=fam or BODY, sz=sz, color=color, bold=bold, spc=spc, hl=hl)


def _emit_runs(p, runs):
    for r in runs:
        run = p.add_run()
        run.text = r["t"]
        f = run.font
        fam = face_for(r["fam"], r["t"])
        f.name = fam
        f.size = Pt(r["sz"])
        if FACES is not None and is_arabic(r["t"]):
            # Arabic is a complex script: PowerPoint and Google Slides set it from a:cs, not a:latin.
            rPr = run._r.get_or_add_rPr()
            rPr.set("lang", "ar-SA")
            rPr.append(parse_xml(f'<a:cs {A_NS} typeface="{fam}"/>'))
        # a single-cut face (Boldonse) has no bold outline to embed, so the flag would
        # only buy a synthetic smear that the html does not show.
        f.bold = bool(r["bold"]) and r["fam"] not in SINGLE_WEIGHT
        f.italic = False
        f.color.rgb = RGBColor.from_string(r["color"])
        if r["spc"]:
            run._r.get_or_add_rPr().set("spc", str(int(round(r["spc"] * 100))))
        if r.get("hl"):
            # the html paints .mark as a coloured plate behind the words. A native run cannot
            # carry a plate, so the pptx has always coloured the emphasis text instead, which
            # reads everywhere except the accent slide, where the mark colour IS the title
            # colour. a:highlight is the one run-level fill PowerPoint and Google Slides both
            # honour. Insert it in schema order: it sits after the solidFill that f.color wrote
            # and before the a:latin that f.name wrote, or PowerPoint reports a repair.
            rPr = run._r.get_or_add_rPr()
            rPr.insert_element_before(
                parse_xml(f'<a:highlight {A_NS}><a:srgbClr val="{r["hl"]}"/></a:highlight>'),
                "a:uLnTx", "a:uLn", "a:uFillTx", "a:uFill", "a:latin", "a:ea", "a:cs",
                "a:sym", "a:hlinkClick", "a:hlinkMouseOver", "a:rtl", "a:extLst")


PPT_TIGHT_LEADING_PULL = 0.20      # em, measured on the adidas x Strava deck's PowerPoint renders


def _first_baseline_corr(paras, ls):
    """How far down the first line has to be nudged so the pptx paints it where CSS does.
    DISPLAY RUNS ONLY: PowerPoint pulls the first line up by about 0.20 em whenever the leading
    is tighter than the face (Boldonse is 1.92 em under the 1.42 display leading)."""
    best = 0.0
    for runs in paras or []:
        if not runs:
            continue
        r = max(runs, key=lambda q: q["sz"])
        if r["fam"] != DISPLAY:
            continue
        try:
            a, d = font_em(r["fam"], r["bold"])
        except Exception:
            continue
        if ls < a + d:
            best = max(best, r["sz"] * PPT_TIGHT_LEADING_PULL)
    return best


def textbox(slide, x, y, w, h, paras, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP,
            ls=1.1, space=0.0, wrap_text=True):
    tb = slide.shapes.add_textbox(Pt(x), Pt(y), Pt(w), Pt(h))
    tf = tb.text_frame
    tf.word_wrap = wrap_text
    tf.auto_size = MSO_AUTO_SIZE.NONE
    tf.vertical_anchor = anchor
    for m in ("margin_left", "margin_right", "margin_top", "margin_bottom"):
        setattr(tf, m, 0)
    # Google Slides sets the first line the CSS way (half-leading), so the PowerPoint nudge
    # below would push every Google headline down by 0.2 em: it is PowerPoint-only.
    corr = _first_baseline_corr(paras, ls) if (anchor == MSO_ANCHOR.TOP and not GOOGLE_SAFE) else 0.0
    if corr > 0.05:
        tf.margin_top = Pt(corr)
    for i, runs in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        # EXACT POINTS, never a percentage. PowerPoint reads a:spcPct as a multiple of the
        # FONT'S own line height, and Boldonse carries 1.92em of it against Poppins' 1.50,
        # so the 1.0 that used to mean "one line" would now mean nearly two and every
        # headline would walk out of its box. CSS line-height is a multiple of the FONT
        # SIZE, so a:spcPts = size * ls makes the pptx read the number deck.html already
        # means, and makes G12 measure what PowerPoint actually paints.
        # GOOGLE SLIDES IS THE EXCEPTION (measured 11 Oct 2026, tools/gslides_text.py): it has
        # no exact spacing, turns a:spcPts into the multiple pts/size and applies it to its own
        # single line of 1.2 x size, so 1.10 em would land at 1.32 em. Its file therefore gets
        # the percentage ls / GS_NORMAL, which Google turns back into exactly ls.
        if GOOGLE_SAFE:
            p.line_spacing = ls / GS_NORMAL
        else:
            p.line_spacing = Pt(max(r["sz"] for r in runs) * ls) if runs else ls
        if space:
            p.space_after = Pt(space)
        _emit_runs(p, runs)
        if FACES is not None and runs and all(is_arabic(r["t"]) or not r["t"].strip() for r in runs):
            p._p.get_or_add_pPr().set("rtl", "1")    # an Arabic paragraph reads right to left
    return tb


# - low-level fills -
A_NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"'


def _replace_fill(shape, xml):
    spPr = shape._element.spPr
    for tag in ("a:noFill", "a:solidFill", "a:gradFill", "a:blipFill", "a:pattFill", "a:grpFill"):
        for e in spPr.findall(qn(tag)):
            spPr.remove(e)
    el = parse_xml(xml)
    ln = spPr.find(qn("a:ln"))
    if ln is not None:
        ln.addprevious(el)
    else:
        spPr.append(el)


def gradient(shape, stops, ang_deg):
    gs = "".join(f'<a:gs pos="{int(p*1000)}"><a:srgbClr val="{c}"/></a:gs>' for p, c in stops)
    xml = (f'<a:gradFill {A_NS} rotWithShape="1"><a:gsLst>{gs}</a:gsLst>'
           f'<a:lin ang="{int(ang_deg*60000)}" scaled="0"/></a:gradFill>')
    _replace_fill(shape, xml)


def no_shadow(shape):
    shape._element.spPr.append(parse_xml(f'<a:effectLst {A_NS}/>'))


def rect(slide, x, y, w, h, fill_hex, line_hex=None, line_w=0.75, rounded=False, adj=None):
    kind = MSO_SHAPE.ROUNDED_RECTANGLE if rounded else MSO_SHAPE.RECTANGLE
    sh = slide.shapes.add_shape(kind, Pt(x), Pt(y), Pt(w), Pt(h))
    if rounded and adj is not None:
        sh.adjustments[0] = adj
    if fill_hex is None:
        sh.fill.background()
    else:
        sh.fill.solid()
        sh.fill.fore_color.rgb = RGBColor.from_string(fill_hex)
    if line_hex is None:
        sh.line.fill.background()
    else:
        sh.line.color.rgb = RGBColor.from_string(line_hex)
        sh.line.width = Pt(line_w)
    no_shadow(sh)
    return sh


# - theme -
def theme_colors(theme):
    if theme == "dark":
        return dict(bg=INK, title=PAPER, body=GREY1, kicker=GREY2, foot=GREY3, line=LINE_D, mark=ACCENT)
    if theme == "accent":
        # every slot on the accent card is ACC_INK, so brand.accentInkHex is the one number
        # that makes type legible on a light accent (black) or a dark one (paper).
        return dict(bg=ACCENT, title=ACC_INK, body=ACC_INK, kicker=ACC_INK, foot=ACC_INK,
                    line=ACC_INK, mark=ACC_INK)
    return dict(bg=PAPER, title=INK, body=GREY3, kicker=GREY3, foot=GREY2, line=LINE_L, mark=ACCENT)


def background(slide, theme):
    rect(slide, 0, 0, PW, PH, theme_colors(theme)["bg"])


def _lum(hex_):
    """Relative luminance, 0 to 1, of a 6 digit hex. sRGB weights, no gamma: this only has to
    answer "is this ink light or dark", and it is asked of flat brand colours."""
    h = str(hex_ or "").lstrip("#")
    if not re.fullmatch(r"[0-9A-Fa-f]{6}", h):
        return 0.0
    r, g, b = (int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def on_dark(theme):
    """Does this slide carry LIGHT type? The dark slides always do. The ACCENT card does when
    its own ink is light, which is what a navy, maroon or forest client accent produces:
    brand.accentInkHex goes white and the black ar|lab mark, the one thing on the slide this
    file still hardcodes, disappears into the panel. Ask the INK, not the accent: the ink is
    the one value that says which way round the card reads, and it is already in the spec."""
    return theme == "dark" or (theme == "accent" and _lum(ACC_INK) > 0.5)


def logo_path(theme):
    return LOGOS / ("arlab-logo-white.png" if on_dark(theme) else "arlab-logo-black.png")


def add_logo(slide, x, y, height, theme):
    p = logo_path(theme)
    if p.exists():
        slide.shapes.add_picture(str(p), Pt(x), Pt(y), height=Pt(height))
    else:
        textbox(slide, x, y, 160, height + 4,
                [[R("ar|lab", DISPLAY, height * 0.9, theme_colors(theme)["title"], bold=True)]],
                anchor=MSO_ANCHOR.MIDDLE)


# brand.clientLockup / brand.clientLockupOnLight, read by apply_brand(). The V3 footer mark
# device is brand.mark (see add_arches), so nothing in THIS file draws the lockup; it is kept
# because deck.html reads the same brand block and still places one on its cover.
CLIENT_MARK = {}
CLIENT_MARK_H = 20.0
# brand.footerLabel: what the running foot says when a slide does not name its own. The studio
# name used to be typed into _mc_furn, which is one more place a rebrand has to be remembered.
FOOTER_LABEL = "theARlab"


# - key-visual panel -
def _cover_crop(pic, box_w, box_h, iw, ih):
    at = box_w / box_h
    ai = iw / ih
    if ai > at:
        crop = (1 - at / ai) / 2.0
        pic.crop_left = crop
        pic.crop_right = crop
    else:
        crop = (1 - ai / at) / 2.0
        pic.crop_top = crop
        pic.crop_bottom = crop


def add_bg_media(slide, img_path):
    """Full-bleed background picture (image or gif) with cover-crop."""
    from PIL import Image
    if _flat_img(img_path, 0, 0, PW, PH):
        return None
    moving = GS_MOTION and gs_moving(img_path) is not None
    img_path = gs_media_for(img_path, PW, PH)
    with Image.open(img_path) as im:
        iw, ih = im.size
    pic = slide.shapes.add_picture(str(img_path), Pt(0), Pt(0), Pt(PW), Pt(PH))
    if not moving:
        _cover_crop(pic, PW, PH, iw, ih)
    no_shadow(pic)
    return pic


def gradient_alpha(shape, stops, ang_deg):
    """gradient() with per-stop alpha. stops = [(pos, hex, alpha_pct), ...]."""
    if _FLAT is not None:
        # google-safe: bake the wash into the plate and drop the shape entirely.
        x, y = shape.left / 12700.0, shape.top / 12700.0
        w, h = shape.width / 12700.0, shape.height / 12700.0
        _flat_scrim(x, y, w, h, stops[0][1], [(p, a) for p, _c, a in stops], ang_deg)
        shape._element.getparent().remove(shape._element)
        return
    gs = "".join(f'<a:gs pos="{int(p*1000)}"><a:srgbClr val="{c}"><a:alpha val="{int(a*1000)}"/></a:srgbClr></a:gs>'
                 for p, c, a in stops)
    xml = (f'<a:gradFill {A_NS} rotWithShape="1"><a:gsLst>{gs}</a:gsLst>'
           f'<a:lin ang="{int(ang_deg*60000)}" scaled="0"/></a:gradFill>')
    _replace_fill(shape, xml)


def rect_alpha(slide, x, y, w, h, fill_hex, alpha_pct):
    """A solid rect at reduced opacity, for fading a background image toward the theme colour."""
    if _flat_scrim(x, y, w, h, fill_hex, [(0, alpha_pct), (100, alpha_pct)], 0):
        return None
    sh = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Pt(x), Pt(y), Pt(w), Pt(h))
    sh.line.fill.background()
    _replace_fill(sh, f'<a:solidFill {A_NS}><a:srgbClr val="{fill_hex}"><a:alpha val="{int(alpha_pct*1000)}"/></a:srgbClr></a:solidFill>')
    no_shadow(sh)
    return sh


def _round_pic(pic, adj=0.05):
    """Clip a placed picture to a rounded rectangle (matches the HTML overflow:hidden
    + border-radius on media cells), so the pptx image corners round like the deck.
    adj is the corner radius as a fraction of the shorter side."""
    spPr = pic._element.spPr
    val = int(round(max(0.0, min(0.5, adj)) * 100000))
    geom = parse_xml(f'<a:prstGeom {A_NS} prst="roundRect"><a:avLst>'
                     f'<a:gd name="adj" fmla="val {val}"/></a:avLst></a:prstGeom>')
    old = spPr.find(qn("a:prstGeom"))
    if old is not None:
        old.addprevious(geom)
        spPr.remove(old)
    else:
        xfrm = spPr.find(qn("a:xfrm"))
        if xfrm is not None:
            xfrm.addnext(geom)
        else:
            spPr.insert(0, geom)
    return pic


def _place_img(slide, path, x, y, w, h, round_adj=None):
    from PIL import Image
    # a rounded cell cannot be baked flat: the plate is one rectangle, so a captured
    # round_adj tile would come back square. Those keep their own picture shape.
    if round_adj is None and _flat_img(path, x, y, w, h):
        return None
    moving = GS_MOTION and gs_moving(path) is not None
    path = gs_media_for(path, w, h)
    with Image.open(path) as im:
        iw, ih = im.size
    pic = slide.shapes.add_picture(str(path), Pt(x), Pt(y), Pt(w), Pt(h))
    if not moving:          # a motion GIF is already cut to this box: no crop left for Google to redo
        _cover_crop(pic, w, h, iw, ih)
    no_shadow(pic)
    if round_adj is not None:
        _round_pic(pic, round_adj)
    return pic


def _dot(slide, x, y, d, hex_):
    o = slide.shapes.add_shape(MSO_SHAPE.OVAL, Pt(x), Pt(y), Pt(d), Pt(d))
    o.fill.solid(); o.fill.fore_color.rgb = RGBColor.from_string(hex_)
    o.line.fill.background(); no_shadow(o)


# =========================================================================
# THE FOUR HOUSE LAYOUTS
#   hero     one picture, one hook.    full | cine | left | right
#   seq      2 to 8 frames at one aspect, numbered, captioned, optionally joined
#   chapter  the chapter card on the accent, with the collect-all row of formats
#   canvas   pictures, boxes and text runs at explicit points on the page
# The geometry is the SAME points deck.html's SLIDE_RENDERERS place (x / 9.6 = cqw,
# y / 5.4 = cqh), so the preview and the file share one page. Pre-crop pictures in source
# pixels to their slot's ratio, and the centre cover-crop here, in the browser and in the
# Google Slides plate all keep the same composition.
# The MC_ prefix is kept on the layout constants below because the whole family of _mc_*
# helpers carries it; they are house numbers, nothing client about them.
# =========================================================================
MC_CELL, MC_CELL_LINE, MC_RULE = "141414", "2A2A2A", "2E2E2E"
MC_LITE = "E6E6E6"
MC_TIER = {"hero": T_HERO, "statement": T_STATEMENT, "title": T_TITLE, "label": T_LABEL}
MC_ASP = {"4:3": 4 / 3.0, "3:4": 0.75, "9:16": 0.5625, "4:5": 0.8, "1:1": 1.0, "16:9": 16 / 9.0, "2:3": 2 / 3.0,
          "7:3": 7 / 3.0, "3:2": 1.5}
MC_JOIN = {"arrow": "→", "plus": "+", "equal": "=", "times": "×"}
MC_CINE_H = PW * 3.0 / 7.0
# the cine kicker sits ON the picture at y 52, so its band has to carry that line over neon
MC_CINE_BAND = (140.0, [(0, "000000", 78), (50, "000000", 38), (100, "000000", 0)])


def _mc_lines(t):
    return str("" if t is None else t).split("\n")


def _mc_disp(slide, x, y, w, text, size, color, align=PP_ALIGN.LEFT):
    """A display block whose line count is the AUTHORED count (explicit \\n), exactly what the
    renderer assumes. G12 re-wraps it at real metrics, so a line that does not fit fails there."""
    lines = _mc_lines(text)
    h = len(lines) * size * LH_DISPLAY
    textbox(slide, x, y, w, h + 2.0, [[R(ln, DISPLAY, size, color, bold=True)] for ln in lines],
            align=align, ls=LH_DISPLAY)
    return h


def _mc_kicker(slide, x, y, w, text, theme, color=None):
    c = theme_colors(theme)
    textbox(slide, x, y, w, 14.0, [[R(text, MICRO, T_HEADER, color or c["kicker"], spc=T_HEADER * 0.32, caps=True)]],
            ls=14.0 / T_HEADER)


def _mc_stamp(slide, st, theme):
    """The camcorder stamp top right: a drawn red dot (REC) or triangle (PLAY), then OSD text.
    Neither glyph exists in any of the four faces, so both are shapes on both surfaces."""
    if not st or st.get("k") != "play":
        return  # no REC stamp, no year: slide numbers and the REC stamp are purged (house rule, 10 Oct 2026)
    k = "play"
    t = str(st.get("t") or "")
    label = "PLAY" + (("  " + t) if t and not any(ch.isdigit() for ch in t) else "")  # a word, never a year
    # the stamp is the accent card's ink too, never a flat black: on a dark client accent the
    # ink is white and a black stamp is a smudge nobody can read from the back of the room.
    col = ACC_INK if theme == "accent" else PAPER
    tw = measure(label, OSD, False, T_BODY_LEAD)
    right = PW - MX
    textbox(slide, right - 240.0, 27.5, 240.0, 18.0, [[R(label, OSD, T_BODY_LEAD, col)]],
            align=PP_ALIGN.RIGHT, anchor=MSO_ANCHOR.MIDDLE)
    ix = right - tw - 7.0 - (9.0 if k == "play" else 8.8)
    tag = st.get("tag")
    if tag:
        # the chip: 12 pt clear of the drawn glyph, 20 pt tall on the stamp's centre line (36.5)
        tagw = measure(str(tag), OSD, False, T_BODY_LEAD) + 16.0
        tx = ix - 12.0 - tagw
        if k == "rec":
            rect(slide, tx, 26.5, tagw, 20.0, ACCENT)
        else:
            rect(slide, tx, 26.5, tagw, 20.0, None, line_hex=ACCENT, line_w=1.0)
        textbox(slide, tx, 26.5, tagw, 20.0, [[R(str(tag), OSD, T_BODY_LEAD, INK if k == "rec" else ACCENT)]],
                align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, wrap_text=False)
    if k == "play":
        tri = slide.shapes.add_shape(MSO_SHAPE.ISOSCELES_TRIANGLE, Pt(ix), Pt(32.0), Pt(9.0), Pt(9.0))
        tri.rotation = 90.0
        tri.fill.solid()
        tri.fill.fore_color.rgb = RGBColor.from_string(col)
        tri.line.fill.background()
        no_shadow(tri)
    else:
        _dot(slide, ix, 32.1, 8.8, ACCENT2)


MC_ARCH_GAP = 11.0        # clear air between the mark and the chapter label


def _img_size(path):
    """(width, height) in source pixels."""
    from PIL import Image
    with Image.open(str(path)) as im:
        return im.size


def add_arches(slide, theme, y_center=508.0):
    """The client's official mark as the footer device. Reads MARK set by apply_brand(); returns
    the x where the chapter label starts (mark width + 11) or MX when no mark is configured.

    A repeated client mark on the footer baseline is the one piece of client furniture the
    house layouts carry, and it is a PATH IN THE SPEC, never a file named in this builder:
    brand.mark = {dark, accent, h}. `dark` rides the dark slides, `accent` the accent cards,
    because a mark that reads on black usually dies on the accent. A missing file is not an
    error, it just gives the foot label the margin back."""
    key = "accent" if theme == "accent" else "dark"
    rel = MARK.get(key)
    p = (DECK / rel) if rel else None
    if not rel or not p.exists():
        return MX
    mh = float(MARK.get("h") or 15)
    w, h = _img_size(p)
    mw = mh * w / h
    _place_img(slide, p, MX, y_center - mh / 2.0, mw, mh)
    return MX + mw + MC_ARCH_GAP


def _mc_furn(slide, s, theme, idx, total):
    """furniture(), except an EMPTY foot ("") draws no foot label. deck.html's FURN asks the same."""
    c = theme_colors(theme)
    add_logo(slide, MX, LOGO_Y, LOGO_H, theme)
    fx = add_arches(slide, theme)
    foot = s.get("foot")
    if foot != "":
        textbox(slide, fx, FOOT_Y, 420, 16,
                [[R(foot or FOOTER_LABEL, MICRO, T_HEADER, c["foot"], spc=1.6, caps=True)]], anchor=MSO_ANCHOR.MIDDLE)
    # no page number: slide numbers and the REC stamp are purged (house rule, 10 Oct 2026)


def _mc_head(slide, d, theme):
    c = theme_colors(theme)
    y = 76.0
    if d.get("kicker"):
        _mc_kicker(slide, MX, y, CW, d["kicker"], theme)
        y += 24.0
    else:
        y += 8.0
    return y + _mc_disp(slide, MX, y, CW, d["line"], T_TITLE, c["title"])


def _mc_foot(slide, d):
    if d.get("foot"):
        textbox(slide, MX, 452.0, CW, 24.0, [[R(d["foot"], BODY, T_BODY_LEAD, GREY1)]], ls=1.5)


def _mc_credit(slide, d):
    if d.get("credit"):
        textbox(slide, PW - MX - 320.0, 474.0, 320.0, 14.0,
                [[R(d["credit"], MICRO, T_MICRO, GREY2, spc=T_MICRO * 0.15, caps=True)]],
                align=PP_ALIGN.RIGHT, anchor=MSO_ANCHOR.MIDDLE)


def _mc_mark_h(d):
    """The height a mark above the head will REALLY take, 0 when its file is not there.

    The stack under a hero mark used to be sized from the declared height whether the
    picture existed or not, so a spec that names a mark it has not staged yet opened a
    54 pt hole above the headline that no gate could see. Ask this, never the spec."""
    m = d.get("mark")
    if not m or not m.get("img") or not (DECK / m["img"]).exists():
        return 0.0
    return float(m.get("h", 34.0))


def _mc_mark(slide, d, x, y):
    """A brand mark above the head. Returns the height it took, 0 when there is none."""
    h = _mc_mark_h(d)
    if not h:
        return 0.0
    iw, ih = _img_size(DECK / d["mark"]["img"])
    pic = slide.shapes.add_picture(str(DECK / d["mark"]["img"]), Pt(x), Pt(y), Pt(h * iw / ih), Pt(h))
    no_shadow(pic)
    return h


def _mc_scrim(slide, x, y, w, h, stops, ang):
    sh = rect(slide, x, y, w, h, None)
    gradient_alpha(sh, stops, ang)


def build_hero(prs, s, idx, total):
    d = s["data"]
    theme = s.get("theme", "dark")
    c = theme_colors(theme)
    slide = new_slide(prs, theme)
    lay = d.get("layout", "full")
    tier = d.get("tier", "statement")
    size = MC_TIER.get(tier, T_STATEMENT)
    line_h = len(_mc_lines(d["line"])) * size * LH_DISPLAY
    media = DECK / d["media"]

    if lay in ("left", "right"):
        rw, rh = [float(v) for v in str(d.get("ratio", "3:4")).split(":")]
        pw = PH * rw / rh
        px = PW - pw if lay == "right" else 0.0
        cx = MX if lay == "right" else pw + 56.0
        cw = (px - 56.0 - MX) if lay == "right" else (PW - MX - (pw + 56.0))
        with flatten_bg(slide, canvas=(px, 0.0, pw, PH)):
            _place_img(slide, media, px, 0.0, pw, PH)
            # split panel shade: the logo, stamp and date sit on the picture
            _mc_scrim(slide, px, 0.0, pw, 120.0, [(0, "000000", 45), (100, "000000", 0)], 90)
            _mc_scrim(slide, px, 420.0, pw, 120.0, [(0, "000000", 0), (100, "000000", 45)], 90)
        y = 250.0 - ((26.0 if d.get("kicker") else 0.0) + line_h) / 2.0
        if d.get("kicker"):
            _mc_kicker(slide, cx, y, cw, d["kicker"], theme)
            y += 26.0
        _mc_disp(slide, cx, y, cw, d["line"], size, c["title"])
        y += line_h
        if d.get("sub"):
            y += 14.0
            runs = [R(d["sub"], BODY, T_BODY_LEAD, MC_LITE)]
            textbox(slide, cx, y, cw, nlines(runs, cw) * T_BODY_LEAD * 1.5 + 2.0, [runs], ls=1.5)
        if d.get("date"):
            textbox(slide, px + pw - 24.0 - 300.0, 452.0, 300.0, 26.0, [[R(d["date"], OSD, T_LABEL, ACCENT)]],
                    align=PP_ALIGN.RIGHT, anchor=MSO_ANCHOR.MIDDLE)
        _mc_stamp(slide, d.get("stamp"), theme)
        _mc_furn(slide, s, theme, idx, total)
        return slide

    if lay == "cine":
        with flatten_bg(slide, canvas=(0.0, 0.0, PW, MC_CINE_H)):
            _place_img(slide, media, 0.0, 0.0, PW, MC_CINE_H)
            _mc_scrim(slide, 0.0, 0.0, PW, MC_CINE_BAND[0], MC_CINE_BAND[1], 90)
        if d.get("kicker"):
            _mc_kicker(slide, MX, 52.0, CW, d["kicker"], theme, MC_LITE)
        yl = max(MC_CINE_H + 8.0, MC_CINE_H + (476.0 - MC_CINE_H - line_h) / 2.0)
        _mc_disp(slide, MX, yl, CW, d["line"], size, c["title"])
        _mc_credit(slide, d)
        _mc_stamp(slide, d.get("stamp"), theme)
        _mc_furn(slide, s, theme, idx, total)
        return slide

    scrim = d.get("scrim", "bottom")
    with flatten_bg(slide):
        add_bg_media(slide, media)
        if scrim == "bottom":
            _mc_scrim(slide, 0.0, 0.0, PW, PH, [(0, "000000", 0), (45, "000000", 22), (100, "000000", 90)], 90)
        elif scrim == "left":
            _mc_scrim(slide, 0.0, 0.0, PW, PH, [(0, "000000", 90), (50, "000000", 55), (92, "000000", 0)], 0)
        elif scrim == "full":
            rect_alpha(slide, 0.0, 0.0, PW, PH, "000000", 55)
        if scrim != "none":
            _mc_scrim(slide, 0.0, 0.0, PW, 120.0, [(0, "000000", 50), (100, "000000", 0)], 90)
    sub = d.get("sub")
    sub_runs = [R(sub, BODY, T_BODY_LEAD, MC_LITE)] if sub else None
    sub_h = nlines(sub_runs, 520.0) * T_BODY_LEAD * 1.5 if sub else 0.0
    mark_h = (_mc_mark_h(d) + 20.0) if _mc_mark_h(d) else 0.0
    block = mark_h + (26.0 if d.get("kicker") else 0.0) + line_h + ((14.0 + sub_h) if sub else 0.0)
    y = 92.0 if d.get("align") == "tl" else 470.0 - block
    if mark_h:
        y += _mc_mark(slide, d, MX, y) + 20.0
    if d.get("kicker"):
        _mc_kicker(slide, MX, y, 700.0, d["kicker"], theme, MC_LITE)
        y += 26.0
    _mc_disp(slide, MX, y, CW, d["line"], size, PAPER)
    y += line_h
    if sub:
        y += 14.0
        textbox(slide, MX, y, 520.0, sub_h + 2.0, [sub_runs], ls=1.5)
    _mc_credit(slide, d)
    _mc_stamp(slide, d.get("stamp"), theme)
    _mc_furn(slide, s, theme, idx, total)
    return slide


def build_seq(prs, s, idx, total):
    d = s["data"]
    theme = s.get("theme", "dark")
    c = theme_colors(theme)
    slide = new_slide(prs, theme)
    head_bot = _mc_head(slide, d, theme)
    frames = d["frames"]
    n = len(frames)
    a = MC_ASP.get(d.get("aspect", "3:4"), 0.75)
    has_cap = any(f.get("t") or f.get("n") for f in frames)
    has_d = any(f.get("d") for f in frames)
    cap_h = 10.0 + (20.0 if has_cap else 0.0) + (22.0 if has_d else 0.0)
    foot_h = 38.0 if d.get("foot") else 0.0
    top = head_bot + 24.0
    avail = 476.0 - top - cap_h - foot_h
    gap = 48.0 if d.get("join") else 14.0
    fw = min((CW - (n - 1) * gap) / n, avail * a)
    fh = fw / a
    # A row limited by the COLUMN rather than by the page height is shorter than the space it was
    # given, and top anchoring drops that whole remainder into one void under the captions. Three
    # 7:3 frames leave 109 pt of it. Centre the frames-plus-captions block in the free space
    # instead; a height bound row has fh == avail, so this is a no-op for it and fw never moves.
    # deck.html's seq renderer carries the same two lines.
    top += max(0.0, avail - fh) / 2.0
    span = n * fw + (n - 1) * gap
    with flatten_bg(slide, canvas=(MX, top, span, fh)):
        x = MX
        for f in frames:
            _place_img(slide, DECK / f["img"], x, top, fw, fh)
            x += fw + gap
    x = MX
    for i, f in enumerate(frames):
        cy = top + fh + 10.0
        if has_cap:
            runs = []
            if f.get("n"):
                runs.append(R(str(f["n"]), OSD, T_BODY_LEAD, ACCENT))
            if f.get("t"):
                runs.append(R(("  " if f.get("n") else "") + str(f["t"]), OSD, T_BODY_LEAD, c["title"]))
            if runs:
                textbox(slide, x, cy, fw, 20.0, [runs], anchor=MSO_ANCHOR.MIDDLE)
            cy += 20.0
        if f.get("d"):
            textbox(slide, x, cy + 4.0, fw, 18.0, [[R(f["d"], BODY, T_NOTE, GREY1)]], ls=1.4)
        if d.get("join") and i < n - 1:
            join_at = (d["join"][i] if i < len(d["join"]) else "") if isinstance(d["join"], list) else d["join"]
            textbox(slide, x + fw, top + fh / 2.0 - 26.0, gap, 52.0,
                    [[R(MC_JOIN.get(join_at, join_at) or " ", BODY, T_TITLE, ACCENT)]],
                    align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
        x += fw + gap
    _mc_foot(slide, d)
    _mc_stamp(slide, d.get("stamp"), theme)
    _mc_furn(slide, s, theme, idx, total)
    return slide


# a = the Arabic display face, t = the body face at the kit's tighter leading (both genz, Oct 2026).
# "d" is rewritten by apply_faces() when a brand face changes the display leading.
MCF_LH = {"d": LH_DISPLAY, "b": 1.45, "o": 1.25, "m": 1.5, "a": 1.5, "t": 1.35}


def _mcf_col(c, dflt=None):
    """A colour token (or a 6-digit hex). ACCENT is read at call time, after apply_brand()."""
    if not c:
        return dflt
    named = {"accent": ACCENT, "accent2": ACCENT2, "red": ACCENT2, "accentink": ACC_INK,
             "paper": PAPER, "ink": INK, "grey1": GREY1, "grey2": GREY2, "grey3": GREY3,
             "lite": MC_LITE, "cell": MC_CELL, "rule": MC_RULE, "line": MC_CELL_LINE}
    return named.get(c, str(c))


def _mcf_fam(f):
    # a = the Arabic display face (the display face when the brand declares none), t = body
    return {"d": DISPLAY, "b": BODY, "o": OSD, "m": MICRO, "a": ARABIC_DISPLAY or DISPLAY,
            "t": BODY}.get(f or "b", BODY)


def _mcf_size(t):
    return {"hero": T_HERO, "statement": T_STATEMENT, "bigstat": T_BIGSTAT, "title": T_TITLE, "label": T_LABEL,
            "lead": T_BODY_LEAD, "body": T_BODY, "note": T_NOTE, "header": T_HEADER, "micro": T_MICRO,
            "mega": T_MEGA, "giga": T_GIGA}.get(t or "body", T_BODY)


def _mcf_paras(runs, fam, size, color, bold, spc):
    """Runs split on \n into paragraphs: the same breaks deck.html draws as <br>."""
    paras = [[]]
    for r in runs:
        for i, part in enumerate(str(r.get("t", "")).split("\n")):
            if i:
                paras.append([])
            if part:
                paras[-1].append(R(part, fam, size, _mcf_col(r.get("c"), color), bold=bold, spc=spc))
    return [p if p else [R(" ", fam, size, color, bold=bold, spc=spc)] for p in paras]


_LINKS = []

def build_canvas(prs, s, idx, total):
    """A canvas: pictures, boxes and text runs at explicit points, in order, then stamp and furniture."""
    d = s["data"]
    theme = s.get("theme", "dark")
    slide = new_slide(prs, theme)
    for e in d.get("els") or []:
        k = e.get("k")
        x, y, w, h = float(e["x"]), float(e["y"]), float(e["w"]), float(e["h"])
        rot = float(e.get("rot") or 0.0)      # degrees, clockwise, about the box centre (deck.html: rotate)
        made = []
        if k == "pic":
            rnd = float(e["rnd"]) if e.get("rnd") else None
            picture = e["img"] if GS_MOTION else e.get("poster", e["img"])
            made.append(_place_img(slide, DECK / picture, x, y, w, h, round_adj=rnd))
            if e.get("ln"):
                ring = rect(slide, x, y, w, h, None, line_hex=_mcf_col(e["ln"]), line_w=float(e.get("lw", 1.0)))
                if rnd is not None:
                    _round_pic(ring, rnd)
                made.append(ring)
        elif k == "box":
            # a box may be rounded (rnd, the corner as a share of the short side, deck.html border-radius)
            rnd = float(e["rnd"]) if e.get("rnd") else None
            made.append(rect(slide, x, y, w, h, _mcf_col(e.get("fill")), line_hex=_mcf_col(e.get("ln")),
                             line_w=float(e.get("lw", 1.0)), rounded=rnd is not None, adj=rnd))
        elif k == "txt":
            f = e.get("f", "b")
            fam, size = _mcf_fam(f), _mcf_size(e.get("s"))
            color = _mcf_col(e.get("c"), PAPER)
            bold = (f in ("d", "a")) or bool(e.get("bold"))
            runs = e.get("runs") or [{"t": e.get("t", "")}]
            paras = _mcf_paras(runs, fam, size, color, bold, size * float(e.get("sp", 0.0)))
            made.append(textbox(slide, x, y, w, h, paras,
                        align={"l": PP_ALIGN.LEFT, "c": PP_ALIGN.CENTER, "r": PP_ALIGN.RIGHT}[e.get("al", "l")],
                        anchor={"t": MSO_ANCHOR.TOP, "m": MSO_ANCHOR.MIDDLE, "b": MSO_ANCHOR.BOTTOM}[e.get("an", "t")],
                        ls=float(e.get("lh", MCF_LH.get(f, 1.45))),
                        wrap_text=not (e.get("s")=="header" and e.get("href", "").startswith("#"))))
        if e.get("href"):
            for shp in made:
                if shp is not None:_LINKS.append((shp, e["href"]))
        if rot:
            for shp in made:
                if shp is not None:
                    shp.rotation = rot
        # `fx` (a deck.html loop) and `delay` are html-only: the pptx carries its motion in its GIFs
    _mc_stamp(slide, d.get("stamp"), theme)
    if s.get("furn", True) is not False:      # furn: false = a slide with no furniture at all (twin of FURN)
        _mc_furn(slide, s, theme, idx, total)
    return slide


def build_chapter(prs, s, idx, total):
    d = s["data"]
    theme = s.get("theme", "accent")
    c = theme_colors(theme)
    ink = c["title"]
    slide = new_slide(prs, theme)
    tot = int(d.get("total", 5))
    n = int(d["n"])
    counter = f"{tot:02d} / {tot:02d}" if d.get("all") else f"{n:02d} / {tot:02d}"
    textbox(slide, MX, 150.0, CW, 26.0, [[R(counter, OSD, T_LABEL, ink)]], anchor=MSO_ANCHOR.MIDDLE)
    y = 186.0
    y += _mc_disp(slide, MX, y, CW, d["name"], T_HERO, ink) + 10.0
    if d.get("hook"):
        _mc_disp(slide, MX, y, CW, d["hook"], T_LABEL, ink)
    labels = d.get("labels") or []
    if labels:
        # formatLabel is OPTIONAL and its default is NOTHING. A label invented here rides
        # every chapter card in the deck, and it is the one line nobody proofreads because
        # nobody wrote it. deck.html defaults it to "" too, so both surfaces stay silent.
        textbox(slide, MX, 404.0, CW, 20.0, [[R(d.get("formatLabel", ""), OSD, T_BODY_LEAD, ink)]], anchor=MSO_ANCHOR.MIDDLE)
        bw = (CW - (tot - 1) * 10.0) / tot
        for k in range(tot):
            on = True if d.get("all") else (k == n - 1)
            bx = MX + k * (bw + 10.0)
            rect(slide, bx, 430.0, bw, 34.0, ink if on else None, line_hex=ink, line_w=1.5)
            lab = str(labels[k]).upper() if k < len(labels) else ""
            textbox(slide, bx, 430.0, bw, 34.0, [[R(lab, OSD, T_BODY_LEAD, ACCENT if on else ink)]],
                    align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    _mc_stamp(slide, d.get("stamp"), theme)
    _mc_furn(slide, s, theme, idx, total)
    return slide


def new_slide(prs, theme):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    background(s, theme)
    return s


# The whole type system. Four names, and a deck that wants a fifth composition writes it
# as a `canvas` from its own layout script rather than adding a builder here. The aliases
# are the names these four shipped under first (tools/lib/deck-schema.mjs carries the same
# four plus the same four aliases), so a spec written then still builds now.
BUILDERS = {"hero": build_hero, "seq": build_seq, "chapter": build_chapter, "canvas": build_canvas}
BUILDERS.update({"mchero": build_hero, "mcseq": build_seq, "mcchapter": build_chapter,
                 "mcfree": build_canvas})


# - dash guard -
BANNED = ()  # copy law purged 2026-08-17


def assert_no_dashes(where, text):
    bad = [ch for ch in text if ch in BANNED]
    if bad:
        raise SystemExit(f"DASH GATE FAILED: em/en dash found in {where}: {text!r}")


# - main -
def parse_range(text, total):
    """Parse a 1-based inclusive "A-B" slide range against a deck of `total` slides."""
    bits = str(text).split("-")
    if len(bits) != 2:
        raise SystemExit(f"--slides wants an inclusive range like 11-33, got {text!r}")
    try:
        start, end = int(bits[0]), int(bits[1])
    except ValueError:
        raise SystemExit(f"--slides wants two integers like 11-33, got {text!r}")
    if start < 1 or end > total or start > end:
        raise SystemExit(f"--slides {start}-{end} is out of range for a {total} slide deck")
    return start, end


def load_spec(argv):
    global GOOGLE_SAFE, LH_DISPLAY, SWAP_STILLS, GS_MOTION
    spec_path = DECK / "deck.spec.json"
    out = None
    rng = None
    args = argv[1:]
    i = 0
    while i < len(args):
        if args[i] == "--out":
            out = args[i + 1]
            i += 2
        elif args[i] == "--slides":
            rng = args[i + 1]
            i += 2
        elif args[i] == "--gif-stills":
            SWAP_STILLS = True
            i += 1
        elif args[i] == "--google-motion":
            GOOGLE_SAFE = True
            GS_MOTION = True
            i += 1
        elif args[i] == "--google-safe":
            GOOGLE_SAFE = True
            # No leading override any more: the extra display leading this used to set was
            # compensating, by eye, for Google loosening every exact spacing by 1.2x. With the
            # spacing written the way Google reads it (textbox, GS_NORMAL) the designed
            # leading lands as designed, and a looser one would overrun boxes compose measured.
            i += 1
        elif not args[i].startswith("--"):
            spec_path = Path(args[i]).resolve()
            i += 1
        else:
            i += 1
    if not spec_path.exists():
        raise SystemExit(f"spec not found: {spec_path}. Author deck.spec.json first.")
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    # The build hash is always the hash of the WHOLE spec file, never of a slice, so a part
    # carries the same provenance stamp as the full deck it was cut from.
    build_hash = hashlib.sha256(spec_path.read_bytes()).hexdigest()
    default_name = "DECK (GOOGLE SLIDES).pptx" if GOOGLE_SAFE else "DECK (EDITABLE).pptx"
    out_path = Path(out).resolve() if out else (spec_path.parent / default_name)
    slide_range = parse_range(rng, len(spec.get("slides", []))) if rng else None
    return spec, spec_path, build_hash, out_path, slide_range


# - google-safe finalise + gate -
# The house type, by NAME, as Google Slides has to resolve it. All four are Google Fonts,
# so Slides finds them in its own library even with no embedded outline. It is a FUNCTION
# because apply_brand() can repoint OSD from the spec, and a tuple frozen at import time
# would gate the file on a face the deck no longer uses.
def gs_fonts():
    # brand.faces may add an Arabic display face, set per run (a Google Font Slides serves by name)
    return (DISPLAY, BODY, MICRO, OSD) + ((ARABIC_DISPLAY,) if ARABIC_DISPLAY else ())


def gs_finalise(pptx_path):
    """Repoint the theme fonts at the display face, then GATE the file on what Google
    Slides gets wrong. Any failure halts the build: a variant that quietly ships an alpha
    fill or a GIF is worse than no variant.

    The gate used to demand the literal string "Poppins" on every run, which is exactly
    the kind of hardcoded brand that outlives the brand. It now asks for the house set
    (gs_fonts() below), so repointing the deck's type is one edit at the top of this file."""
    import zipfile

    with zipfile.ZipFile(str(pptx_path)) as z:
        data = {n: z.read(n) for n in z.namelist()}

    # 1. theme fonts -> the display face, so nothing inherits Calibri and lands on Arial
    themed = 0
    for name in list(data):
        if re.match(r"ppt/theme/theme\d+\.xml$", name):
            xml = data[name].decode("utf-8")
            new = re.sub(r'<a:latin typeface="[^"]*"', f'<a:latin typeface="{DISPLAY}"', xml)
            if new != xml:
                data[name] = new.encode("utf-8")
                themed += 1
    if themed:
        tmp = str(pptx_path) + ".gs.tmp"
        with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as z:
            for n, blob in data.items():
                z.writestr(n, blob)
        import os
        os.replace(tmp, str(pptx_path))

    # 2. the gate
    fails = []
    slide_names = sorted(n for n in data if re.match(r"ppt/slides/slide\d+\.xml$", n))
    alpha_slides, runs, bad_runs = [], 0, []
    for n in slide_names:
        xml = data[n].decode("utf-8")
        if "<a:alpha" in xml:
            alpha_slides.append(n.rsplit("/", 1)[-1])
        for r in re.findall(r"<a:r>.*?</a:r>", xml, re.S):
            runs += 1
            if not any(f'typeface="{fam}"' in r for fam in gs_fonts()):
                bad_runs.append((n, r[:120]))
    if alpha_slides:
        fails.append(f"{len(alpha_slides)} slide(s) still carry an alpha fill: {', '.join(alpha_slides[:6])}")
    if bad_runs:
        fails.append(f"{len(bad_runs)} text run(s) declare none of {', '.join(gs_fonts())}, "
                     f"e.g. {bad_runs[0][1]!r}")
    gifs = [n for n in data if n.startswith("ppt/media/") and n.lower().endswith(".gif")]
    if gifs and not GS_MOTION:
        fails.append(f"{len(gifs)} animated GIF(s) still embedded: {', '.join(g.rsplit('/', 1)[-1] for g in gifs[:6])}")
    if fails:
        for f in fails:
            print(f"  X {f}")
        raise SystemExit("GOOGLE-SAFE GATE FAILED: the variant would not survive a Google Slides import.")

    media = [n for n in data if n.startswith("ppt/media/")]
    print(f"  google-safe gate: {runs} runs on {'/'.join(gs_fonts())}, 0 alpha fills, 0 GIFs, "
          f"{len(media)} media parts, {themed} theme(s) repointed at {DISPLAY}")


GS_PAGE_K = 0.75        # 960 x 540 pt -> 720 x 405 pt, Google Slides' own widescreen page
GS_LH_DISPLAY = None    # retired 11 Oct 2026: the google-safe variant keeps the designed leading
GS_NORMAL = 1.2         # Google Slides' single line, as a multiple of the font size (tools/gslides_text.py)


def gs_scale_page(pptx_path, k=GS_PAGE_K):
    """Rebuild the saved file on Google Slides' native 10 x 5.625 in page.

    Measured on the Vichy V3 upload (8 Sept 2026): Google Slides imports a 13.33 x 7.5 in
    pptx onto its own 10 x 5.625 in page and scales every position and font size by 0.75,
    but keeps the exact line spacing (a:spcPts) in unscaled points. Every stack then renders
    about a third looser than PowerPoint shows it, titles walk into the copy beneath them,
    and the deck reads as "overlapping and tight". Shipping the variant already at Google's
    page size, with every point and EMU scaled by the same 0.75, makes the import 1:1, so
    the leading Google applies is the leading the layout was computed for.

    Scales: shape offsets and extents (groups included), the slide size, run sizes and
    tracking, exact line spacing and paragraph spacing, line widths, text insets and any
    custom-geometry points. Colours, percentages and picture pixels are untouched.
    """
    import zipfile
    import os

    with zipfile.ZipFile(str(pptx_path)) as z:
        data = {n: z.read(n) for n in z.namelist()}

    def scaled(m):
        return f"{m.group(1)}{int(round(int(m.group(2)) * k))}{m.group(3)}"

    def attr(tags, names):
        return [(re.compile(rf'(<(?:{tags})\b[^>]*?\b{n}=")(-?\d+)(")'), scaled) for n in names]

    rules = (attr("a:off|a:chOff", ["x", "y"])
             + attr("a:ext|a:chExt", ["cx", "cy"])
             + attr("a:rPr|a:defRPr|a:endParaRPr", ["sz", "spc"])
             + attr("a:spcPts", ["val"])
             + attr("a:ln", ["w"])
             + attr("a:bodyPr", ["lIns", "tIns", "rIns", "bIns"])
             + attr("a:pt", ["x", "y"])
             + attr("a:path", ["w", "h"]))
    part_re = re.compile(r"ppt/(slides/slide\d+|slideLayouts/slideLayout\d+|slideMasters/slideMaster\d+)\.xml$")
    touched = 0
    for name in list(data):
        if part_re.match(name):
            xml = data[name].decode("utf-8")
            for rx, fn in rules:
                xml = rx.sub(fn, xml)
            data[name] = xml.encode("utf-8")
            touched += 1
    pres = data["ppt/presentation.xml"].decode("utf-8")
    for rx, fn in attr("p:sldSz", ["cx", "cy"]):
        pres = rx.sub(fn, pres)
    data["ppt/presentation.xml"] = pres.encode("utf-8")
    m = re.search(r"<p:sldSz\b[^>]*>", pres)
    tmp = str(pptx_path) + ".gs.tmp"
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as z:
        for n, blob in data.items():
            z.writestr(n, blob)
    os.replace(tmp, str(pptx_path))
    print(f"  google-safe page: {touched} parts scaled by {k} onto Google's 10 x 5.625 in page  "
          f"{m.group(0) if m else '<p:sldSz MISSING>'}")


GS_MEDIA_PPI = 300      # pixels per placed inch kept after optimisation (print-safe, 2x a 1080p show)
GS_MEDIA_FLOOR = 900    # never resample a picture below this many pixels on its long side
GS_MEDIA_JPEG_Q = 85    # re-encode quality for JPEG media that is resampled or heavier than the floor
GS_MEDIA_REENCODE_KB = 300  # JPEGs above this size are re-encoded at GS_MEDIA_JPEG_Q even if not resampled


def gs_optimise_media(pptx_path, ppi=GS_MEDIA_PPI, floor=GS_MEDIA_FLOOR, q=GS_MEDIA_JPEG_Q):
    """Shrink every embedded picture to what its placement can actually show.

    The deck places 1672 px renders into 3.9 in tiles and 1080 x 1920 UI screens into
    1.6 in phone frames, so most media carries three to six times the pixels any surface
    can display. This pass reads every picture's placed width (and its crop, so a picture
    shown at 40 percent of its width keeps enough pixels for that 40 percent), takes the
    largest placement across the deck, and resamples anything above ppi pixels per placed
    inch, never below the floor. JPEG stays JPEG, PNG stays PNG (alpha kept), names and
    relationships are untouched, so nothing downstream has to know it happened.
    """
    import zipfile
    import os
    import io
    from PIL import Image as _Im

    with zipfile.ZipFile(str(pptx_path)) as z:
        data = {n: z.read(n) for n in z.namelist()}
    before = sum(len(b) for n, b in data.items() if n.startswith("ppt/media/"))
    pres = data["ppt/presentation.xml"].decode("utf-8")
    m = re.search(r'<p:sldSz\b[^>]*\bcx="(\d+)"', pres)
    page_in = int(m.group(1)) / 914400 if m else 10.0

    need = {}
    for name in data:
        sm = re.match(r"ppt/slides/(slide\d+)\.xml$", name)
        if not sm:
            continue
        rels = data.get(f"ppt/slides/_rels/{sm.group(1)}.xml.rels", b"").decode("utf-8")
        rid2media = {}
        for rel in re.findall(r"<Relationship\b[^>]*/>", rels):
            rid = re.search(r'\bId="([^"]+)"', rel)
            tgt = re.search(r'\bTarget="[^"]*?/media/([^"]+)"', rel)
            if rid and tgt:
                rid2media[rid.group(1)] = "ppt/media/" + tgt.group(1)
        xml = data[name].decode("utf-8")
        seen = set()
        for pic in re.findall(r"<p:pic>.*?</p:pic>", xml, re.S):
            emb = re.search(r'r:embed="([^"]+)"', pic)
            ext = re.search(r'<a:ext\b[^>]*\bcx="(\d+)"', pic)
            if not emb or not ext or emb.group(1) not in rid2media:
                continue
            media = rid2media[emb.group(1)]
            seen.add(emb.group(1))
            frac = 1.0
            sr = re.search(r"<a:srcRect\b([^>]*)/>", pic)
            if sr:
                l = re.search(r'\bl="(-?\d+)"', sr.group(1)); r = re.search(r'\br="(-?\d+)"', sr.group(1))
                frac = max(0.05, 1.0 - (int(l.group(1)) if l else 0) / 100000 - (int(r.group(1)) if r else 0) / 100000)
            px = (int(ext.group(1)) / 914400) * ppi / frac
            need[media] = max(need.get(media, 0.0), px)
        for emb in re.findall(r'r:embed="([^"]+)"', xml):
            if emb not in seen and emb in rid2media:
                media = rid2media[emb]
                need[media] = max(need.get(media, 0.0), page_in * ppi)

    resampled, reencoded = 0, 0
    for name in list(data):
        if not name.startswith("ppt/media/"):
            continue
        ext = name.rsplit(".", 1)[-1].lower()
        if ext not in ("jpg", "jpeg", "png"):
            continue
        try:
            im = _Im.open(io.BytesIO(data[name])); im.load()
        except Exception:
            continue
        target = max(need.get(name, page_in * ppi), float(floor))
        long_side = max(im.width, im.height)
        scale = target / im.width if im.width >= im.height else target / im.height
        changed = False
        if long_side > target * 1.05 and scale < 1.0:
            im = im.resize((max(1, int(round(im.width * scale))), max(1, int(round(im.height * scale)))), _Im.LANCZOS)
            changed = True; resampled += 1
        buf = io.BytesIO()
        if ext == "png":
            if not changed:
                continue
            im.save(buf, "PNG", optimize=True)
        else:
            if not changed and len(data[name]) < GS_MEDIA_REENCODE_KB * 1024:
                continue
            if im.mode not in ("RGB", "L"):
                im = im.convert("RGB")
            im.save(buf, "JPEG", quality=q, optimize=True, progressive=True)
            if not changed:
                reencoded += 1
        if len(buf.getvalue()) < len(data[name]):
            data[name] = buf.getvalue()

    after = sum(len(b) for n, b in data.items() if n.startswith("ppt/media/"))
    tmp = str(pptx_path) + ".gs.tmp"
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as z:
        for n, blob in data.items():
            z.writestr(n, blob)
    os.replace(tmp, str(pptx_path))
    print(f"  google-safe media: {resampled} resampled, {reencoded} re-encoded, "
          f"{before / 1048576:.1f} MB -> {after / 1048576:.1f} MB of pictures at {ppi} ppi placed")


def _hex6(v):
    """A 6 digit hex, with or without the #, uppercased. None when it is not one."""
    h = str(v or "").strip().lstrip("#")
    return h.upper() if re.fullmatch(r"[0-9A-Fa-f]{6}", h) else None


def apply_brand(spec):
    """Take the whole brand from the spec, and keep the constants only as the fallback.

    This is the single seam between a client and this file. The accent is written in three
    places (brand.accentHex here, -accent in deck.html, ACCENT above) and nothing synced
    them, so a project that recoloured its spec once shipped an html in gold and a pptx in
    green; verify_assets.py (G13) fails the build on that drift. The same trap applies to
    the second accent, the ink on the accent card, the footer mark and the OSD face, so all
    five come from the spec too. A spec that declares none of them keeps the house values.
    """
    global ACCENT, ACCENT2, ACC_INK, OSD, MARK, FOOTER_LABEL
    b = spec.get("brand") or {}
    if _hex6(b.get("accentHex")):
        ACCENT = _hex6(b["accentHex"])
    if _hex6(b.get("accent2Hex")):
        ACCENT2 = _hex6(b["accent2Hex"])
    if _hex6(b.get("accentInkHex")):
        ACC_INK = _hex6(b["accentInkHex"])
    osd = b.get("osd") or {}
    if osd.get("family"):
        OSD = osd["family"]
        f = osd.get("file")
        if f:
            FONT_FILE[(OSD, True)] = FONT_FILE[(OSD, False)] = DECK / f
        elif (OSD, False) not in FONT_FILE:
            # fail here, with the field name, rather than three hundred lines later inside
            # Pillow with an empty path and no clue which spec key wrote it
            raise SystemExit(f'BUILD BLOCKED: brand.osd.family "{OSD}" has no brand.osd.file '
                             f'and is not staged in FONT_FILE. Stage the ttf and name it.')
        # a face declared by ONE file has one cut, so the bold flag would only buy a smear
        SINGLE_WEIGHT.add(OSD)
    if b.get("mark"):
        MARK = {**MARK, **b["mark"]}
    FOOTER_LABEL = b.get("footerLabel") or b.get("studio") or FOOTER_LABEL
    CLIENT_MARK.clear()
    if b.get("clientLockup"):
        CLIENT_MARK["dark"] = b["clientLockup"]
        CLIENT_MARK["light"] = b.get("clientLockupOnLight") or b["clientLockup"]
    # the faces: the spec is the source at build time, and a spec with none puts the house back,
    # so the pptx is always set in the faces deck.html reads out of the same spec
    apply_faces(b.get("faces"))
    return ACCENT


_HOUSE_ROLES = (DISPLAY, BODY, MICRO)


def _face_file(rel):
    p = Path(str(rel))
    return p if p.is_absolute() else DECK / p


def _stage_face(faces, role):
    """Stage one brand face in FONT_FILE and return its family, or None when the role is absent.
    A role is {"family", "file", "bold"?} (paths relative to deck/, like brand.osd.file), or a bare
    family name that FONT_FILE already stages. One file means one cut: the face joins SINGLE_WEIGHT
    so a bold flag never buys a synthetic smear."""
    fc = faces.get(role)
    if not fc:
        return None
    if isinstance(fc, str):
        fc = {"family": fc}
    fam = str(fc.get("family") or "").strip()
    if not fam:
        raise SystemExit(f'BUILD BLOCKED: brand.faces.{role} names no "family".')
    reg = fc.get("file")
    bold = None if fc.get("singleWeight") else fc.get("bold")
    if reg:
        rp = _face_file(reg)
        bp = _face_file(bold) if bold else rp
        for p, key in ((rp, "file"), (bp, "bold")):
            if not p.exists():
                raise SystemExit(f'BUILD BLOCKED: brand.faces.{role}.{key} "{p}" is not staged. '
                                 f'Copy the ttf under deck/assets/fonts/ and name it.')
        FONT_FILE[(fam, False)] = rp
        FONT_FILE[(fam, True)] = bp
        if not bold:
            SINGLE_WEIGHT.add(fam)
        else:
            SINGLE_WEIGHT.discard(fam)
    elif (fam, False) not in FONT_FILE:
        raise SystemExit(f'BUILD BLOCKED: brand.faces.{role}.family "{fam}" has no file and is not '
                         f'staged in FONT_FILE. Stage the ttf and name it.')
    return fam


def apply_faces(faces):
    """Swap the display / body / micro roles and the Arabic display face for brand.faces, or put the
    house faces back when `faces` is empty. Everything that reads a role at import time (GILROY and
    LEXEND for G12, the canvas display leading) is refreshed here too. Under brand.faces the measure
    runs at a 1000 unit em and an Arabic run is shaped with HarfBuzz; with no faces both stay exactly
    as they were, so a house deck rebuilt on this engine is unchanged."""
    global DISPLAY, BODY, MICRO, ARABIC_DISPLAY, FACES, MEASURE_EM, LH_DISPLAY, GILROY, LEXEND
    if not faces:
        DISPLAY, BODY, MICRO = _HOUSE_ROLES
        ARABIC_DISPLAY, FACES, MEASURE_EM, LH_DISPLAY = None, None, None, LH_DISPLAY_HOUSE
    else:
        if not isinstance(faces, dict):
            raise SystemExit("BUILD BLOCKED: brand.faces must be an object of roles (display, arabic, body, micro).")
        d, a = _stage_face(faces, "display"), _stage_face(faces, "arabic")
        b, m = _stage_face(faces, "body"), _stage_face(faces, "micro")
        _stage_face(faces, "bodyAr")
        DISPLAY, BODY, MICRO = d or _HOUSE_ROLES[0], b or _HOUSE_ROLES[1], m or _HOUSE_ROLES[2]
        ARABIC_DISPLAY = a
        disp = faces.get("display") if isinstance(faces.get("display"), dict) else {}
        # the display leading is the face's: Lilita One sits at ascent 0.92 em / descent 0.23 em and
        # wants 1.08 between baselines where Boldonse wants 1.42. deck.html reads the same number.
        LH_DISPLAY = float(disp.get("lh") or LH_DISPLAY_HOUSE)
        FACES, MEASURE_EM = faces, 1000
    GILROY, LEXEND = DISPLAY, BODY
    MCF_LH["d"] = LH_DISPLAY
    _fc.clear()
    _HB.clear()
    return FACES


def _boot_faces():
    """Faces at IMPORT, for the code that loads this module without building: the kit layouts
    (research/kits/genz.py measures with it), lint_spec.py and G12's verify_layout.py. The project's
    brand.json is the source when there is one; a bare deck folder falls back to its spec. A face
    that cannot be staged here is left to apply_brand() to report, by name, at build time."""
    for src, pick in ((DECK.parent / "brand.json", lambda j: j.get("faces")),
                      (DECK / "deck.spec.json", lambda j: (j.get("brand") or {}).get("faces"))):
        if not src.exists():
            continue
        try:
            apply_faces(pick(json.loads(src.read_text(encoding="utf-8"))))
        except (Exception, SystemExit):
            apply_faces(None)
        return


_boot_faces()


def set_widescreen(prs):
    """Declare the page 16:9 in the XML, not just in cx/cy.

    Presentation() with no argument starts from python-pptx's default 4:3 template.
    Assigning slide_width / slide_height rewrites cx and cy but leaves the sldSz
    type attribute reading screen4x3. PowerPoint trusts cx/cy so it renders right,
    but importers that trust the declared type (Google Slides) lay the page out 4:3
    and wreck every composition. Say 16:9 explicitly.
    """
    el = prs._element
    sldSz = el.get_or_add_sldSz() if hasattr(el, "get_or_add_sldSz") else el.find(qn("p:sldSz"))
    if sldSz is None:
        raise SystemExit("BUILD BLOCKED: presentation.xml has no <p:sldSz> to set.")
    sldSz.set("type", "screen16x9")


def assert_widescreen_xml(pptx_path):
    """Read back the file that was actually written and prove the page is 16:9."""
    import re
    import zipfile

    with zipfile.ZipFile(str(pptx_path)) as z:
        xml = z.read("ppt/presentation.xml").decode("utf-8")
    m = re.search(r"<p:sldSz\b[^>]*>", xml)
    sldSz = m.group(0) if m else "<p:sldSz MISSING>"
    if 'cx="12192000"' not in sldSz or 'cy="6858000"' not in sldSz:
        raise SystemExit(f"BUILD BLOCKED: slide size is not 16:9 widescreen: {sldSz}")
    if "screen4x3" in sldSz:
        raise SystemExit(f"BUILD BLOCKED: <p:sldSz> still declares 4:3: {sldSz}")
    return sldSz


def atomic_save(prs, out_path):
    tmp = out_path.with_suffix(out_path.suffix + ".tmp")
    prs.save(str(tmp))
    print(f"  sldSz  {assert_widescreen_xml(tmp)}")
    for attempt in range(2):
        try:
            import os
            os.replace(str(tmp), str(out_path))
            return
        except PermissionError:
            if attempt == 0:
                print(f"! {out_path.name} is locked (open in PowerPoint?). Close it; retrying in 2s.")
                time.sleep(2)
            else:
                tmp.unlink(missing_ok=True)
                raise SystemExit(f"BUILD BLOCKED: {out_path.name} is open in PowerPoint. Close it and rebuild.")


def main():
    spec, spec_path, build_hash, out_path, slide_range = load_spec(sys.argv)
    deck = spec.get("deck", {})
    slides = spec.get("slides", [])
    print(f"  accent #{apply_brand(spec)}  osd {OSD}")
    if FACES is not None:
        print(f"  faces  display {DISPLAY}  body {BODY}  micro {MICRO}"
              + (f"  arabic {ARABIC_DISPLAY}" if ARABIC_DISPLAY else "") + f"  display leading {LH_DISPLAY}")

    prs = Presentation()
    prs.slide_width = Emu(12192000)
    prs.slide_height = Emu(6858000)
    set_widescreen(prs)

    # `total` stays the FULL deck count and `i` the slide's absolute number, so a part built
    # from a range is a straight cut: the same slides, still footed "34 / 46". Nothing is
    # added, removed or renumbered.
    total = len(slides)
    first, last = slide_range if slide_range else (1, total)
    built = 0
    for i, s in enumerate(slides, 1):
        if i < first or i > last:
            continue
        built += 1
        t = s.get("type")
        if t not in BUILDERS:
            raise SystemExit(f"unknown slide type at index {i}: {t}")
        # Speaker notes are purged from the house process (Sept 2026): nothing emits them and
        # nothing writes them. A legacy spec may still carry `speakerNote`; it is ignored here
        # rather than rejected, and no notes slide is ever created.
        BUILDERS[t](prs, s, i, total)
        print(f"  slide {i:02d}  {t}")

    for shp, href in _LINKS:
        if href.startswith("#"):
            target=int(href[1:])
            if first <= target <= last:shp.click_action.target_slide=prs.slides[target-first]
            else:shp.click_action.hyperlink.address="https://torabika-arlab-experiences.netlify.app/"
        else:shp.click_action.hyperlink.address=href

    # dash + placeholder guard across every run
    for si, slide in enumerate(prs.slides, 1):
        for sh in slide.shapes:
            if sh.has_text_frame:
                for para in sh.text_frame.paragraphs:
                    for run in para.runs:
                        assert_no_dashes(f"slide {si}", run.text)
                        if "{{" in run.text:
                            raise SystemExit(f"UNRESOLVED PLACEHOLDER in slide {si}: {run.text!r}")

    # provenance in core properties (verify_pptx.py reads keywords for the hash)
    cp = prs.core_properties
    cp.title = deck.get("title") or f"{deck.get('client', '')} {deck.get('campaign', '')}".strip()
    cp.author = spec.get("brand", {}).get("studio", "theARlab")
    cp.category = deck.get("client", "")
    cp.subject = deck.get("campaign", "")
    cp.keywords = f"build:{build_hash}"
    cp.comments = deck.get("confidential", True) and "Confidential" or ""

    atomic_save(prs, out_path)
    if GOOGLE_SAFE:
        gs_finalise(out_path)
        gs_scale_page(out_path)
        gs_optimise_media(out_path)
    if GOOGLE_SAFE or SWAP_STILLS:
        _gs_write_stills_manifest()
    mb = out_path.stat().st_size / 1_048_576
    flavour = "native/editable, google-safe" if GOOGLE_SAFE else "native/editable"
    if SWAP_STILLS:
        flavour += ", loops held"
    scope = f"{built} slides, {first} to {last} of {total}" if slide_range else f"{total} slides"
    print(f"\nSaved {out_path.name}  ({scope}, {flavour}, {mb:.1f} MB)")
    print(f"  build:{build_hash[:16]}  spec:{spec_path.name}")
    print(f"  -> {out_path}")


if __name__ == "__main__":
    main()
