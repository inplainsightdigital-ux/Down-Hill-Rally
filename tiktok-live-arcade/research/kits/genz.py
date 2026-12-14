"""The genz kit: the Gen Z composition primitives (promoted from the Aujan Rani "Hobaybat Files" deck,
19 to 20 Oct 2026, the house standard deck since 21 Oct 2026).

The look: one big line per slide, GIFs, stickers, tilted bold type, no headers, no corner text, no page
numbers, no furniture. Every slide is a house `canvas` (pictures, boxes and text at explicit points on the
960 x 540 page) with `furn: false`, so deck.html, the editable pptx and the Google Slides file all draw the
same primitives. deck.html adds the motion: every element pops in, and an element with `fx` loops.

Every text element is MEASURED here with the builder's own font metrics (deck/make_pptx_editable.py
measure / wrap, with the brand faces applied) as it is placed, and a misfit is recorded in PROBLEMS, so a
line can never walk out of its box in PowerPoint or Google Slides. Pictures may overlap anything; text
never overlaps text (gate G12 B).

THE BRAND, FROM brand.json AND NOWHERE ELSE
  faces    brand.json "faces" (display, arabic, body): the scaffold writes Lilita One, Lalezar and Tajawal.
           Applied to the builder here, so every measure below uses the faces the deck ships in.
  palette  brand.json "palette": colour NAMES the layouts use, resolved to hex here. Defaults are the
           Rani values; `accent` / `accent2` default to brand.accentHex / accent2Hex, and `blue` /
           `orange` are kept as aliases of them so older genz content keeps reading.

    S = Slide("accent")                     # a palette name or a bare hex
    S.word("Who are\\nthey?", 76, 96, 620, "mega", "white", rot=-4)
    S.arabic("...", 420, 300, 470, "hero", "accent2", rot=3)
    S.sticker("assets/emoji/eyes.gif", 820, 60, 72, rot=8, fx="wiggle")
    spec_slide = S.done()
"""
import importlib.util
import json
import math
import sys
from pathlib import Path

PROJ = Path(__file__).resolve().parents[2]
DECK = PROJ / "deck"
BRAND = json.loads((PROJ / "brand.json").read_text(encoding="utf-8"))

_spec = importlib.util.spec_from_file_location("mk", DECK / "make_pptx_editable.py")
MK = importlib.util.module_from_spec(_spec)
sys.modules["mk"] = MK
_argv, sys.argv = sys.argv, [sys.argv[0]]
try:
    _spec.loader.exec_module(MK)
finally:
    sys.argv = _argv
MK.apply_faces(BRAND.get("faces"))      # the faces this deck ships in, from brand.json


def _hex(v, dflt):
    s = str(v or "").replace("#", "").strip().upper()
    return s if len(s) == 6 and all(c in "0123456789ABCDEF" for c in s) else dflt


# - palette: names the layouts use -> hex. Rani's values are the defaults -
DEFAULT_PALETTE = {
    "accent": "1D34F1",      # the primary ground (Rani cobalt)
    "accent2": "FF6A1A",     # the second voice (Rani orange)
    "cream": "FFF4E8",       # the light ground
    "ink": "0B0B14",         # the dark ground and dark type
    "white": "FFFFFF",
    "peach": "FFC9A3", "sky": "B9C8FF", "navy": "0C1A8A", "lime": "D7FF5C", "grey": "8A8FA8",
    # hairlines on the ink ground (the wheel's orbits, spokes and leader lines)
    "hair": "2A2F4A", "spoke": "3A4066", "leader": "5A6190",
}
# the seven-step ramp from cold to warm (a season that builds, a meter from sleep to stay)
DEFAULT_RAMP = ["0C1A8A", "1D34F1", "4A5BF3", "8A6FD0", "C46A8A", "F06A3A", "FF6A1A"]

COL = dict(DEFAULT_PALETTE)
COL["accent"] = _hex(BRAND.get("accentHex"), COL["accent"])
COL["accent2"] = _hex(BRAND.get("accent2Hex"), COL["accent2"])
_pal = BRAND.get("palette") or {}
for _k, _v in _pal.items():
    if _k != "ramp" and isinstance(_v, str):
        COL[_k] = _hex(_v, COL.get(_k, _v))
# the Rani names, kept as aliases of the two accents unless the palette sets them itself
COL["blue"] = _hex(_pal.get("blue"), COL["accent"])
COL["orange"] = _hex(_pal.get("orange"), COL["accent2"])
RAMP = [_hex(c, "000000") for c in (_pal.get("ramp") or DEFAULT_RAMP)]


def col(c):
    return COL.get(c, c)


# - the type ladder, in points, read off the builder so both surfaces agree -
TIER = {"giga": MK.T_GIGA, "mega": MK.T_MEGA, "hero": MK.T_HERO, "statement": MK.T_STATEMENT,
        "bigstat": MK.T_BIGSTAT, "title": MK.T_TITLE, "label": MK.T_LABEL, "lead": MK.T_BODY_LEAD,
        "body": MK.T_BODY, "note": MK.T_NOTE, "header": MK.T_HEADER, "micro": MK.T_MICRO}
FAM = {"d": MK.DISPLAY, "a": MK.ARABIC_DISPLAY or MK.DISPLAY, "b": MK.BODY, "t": MK.BODY, "o": MK.OSD,
       "m": MK.MICRO}
LH = {"d": MK.LH_DISPLAY, "a": 1.5, "b": 1.35, "t": 1.35, "o": 1.25, "m": 1.5}
PW, PH = 960.0, 540.0


class Misfit(Exception):
    pass


def ink_bottom(e):
    """Where a placed text element's painted lines end: the y the next block can start from."""
    return e["y"] + e["_lines"] * TIER[e["s"]] * e.get("lh", LH[e["f"]])


PROBLEMS = []


def reset():
    del PROBLEMS[:]


def lines_of(text, f, tier, w, bold=False):
    """Wrap every authored line inside w with the builder's metrics. Returns the painted lines."""
    fam, size = FAM[f], TIER[tier]
    out = []
    for para in str(text).split("\n"):
        out += MK.wrap(para, fam, bold or f in ("d", "a"), size, w) if para else [""]
    return out


def width_of(text, f, tier, bold=False):
    fam, size = FAM[f], TIER[tier]
    return max(MK.measure(ln, fam, bold or f in ("d", "a"), size) for ln in str(text).split("\n"))


def glow(hex_=None):
    """A soft halo in the second accent (a disc blurred into alpha), cut once per colour into
    deck/assets/kit/: the light behind a hub or a finale. Returns its deck-relative path."""
    from PIL import Image, ImageDraw, ImageFilter
    hx = _hex(hex_ or COL["accent2"], "FF6A1A")
    rel = f"assets/kit/glow-{hx.lower()}.png"
    p = DECK / rel
    if not p.exists():
        p.parent.mkdir(parents=True, exist_ok=True)
        g = Image.new("RGBA", (900, 900), tuple(int(hx[i:i + 2], 16) for i in (0, 2, 4)) + (0,))
        core = Image.new("L", (900, 900), 0)
        ImageDraw.Draw(core).ellipse((250, 250, 650, 650), fill=150)
        g.putalpha(core.filter(ImageFilter.GaussianBlur(110)))
        g.save(p)
    return rel


class Slide:
    def __init__(self, bg="accent", label=""):
        self.els, self.label = [], label
        self.bg = col(bg)
        self.box(0, 0, PW, PH, fill=bg)

    # - primitives -
    def box(self, x, y, w, h, fill=None, ln=None, lw=1.0, rnd=None, rot=0, fx=None):
        e = dict(k="box", x=round(x, 2), y=round(y, 2), w=round(w, 2), h=round(h, 2))
        if fill:
            e["fill"] = col(fill)
        if ln:
            e["ln"], e["lw"] = col(ln), lw
        if rnd:
            e["rnd"] = rnd
        if rot:
            e["rot"] = rot
        if fx:
            e["fx"] = fx
        self.els.append(e)
        return e

    def pic(self, img, x, y, w, h, rnd=None, ln=None, lw=1.0, rot=0, fx=None):
        e = dict(k="pic", img=img, x=round(x, 2), y=round(y, 2), w=round(w, 2), h=round(h, 2))
        if rnd:
            e["rnd"] = rnd
        if ln:
            e["ln"], e["lw"] = col(ln), lw
        if rot:
            e["rot"] = rot
        if fx:
            e["fx"] = fx
        self.els.append(e)
        return e

    def text(self, t, x, y, w, tier, color="white", f="d", al="l", an="t", rot=0, fx=None, bold=False,
             h=None, runs=None, sp=0.0, lh=None):
        """One measured text block. Height is computed from the wrapped lines unless given, and a
        given height that is too short is a misfit."""
        src = "".join(r["t"] for r in runs) if runs else t
        if chr(0x2014) in src:                    # RULE 11 (CLAUDE.md): no em dash anywhere, quotes included
            PROBLEMS.append(f"[{self.label}] an em dash in {src[:28]!r}: RULE 11 bans it, quotes included")
        lines = lines_of(src, f, tier, w, bold)
        size = TIER[tier]
        need = len(lines) * size * (lh or LH[f])
        slack = size * 0.25 if f in ("d", "a") else 2.0     # PowerPoint's first-line nudge on display runs
        hh = h if h is not None else need + slack
        widest = max(MK.measure(ln, FAM[f], bold or f in ("d", "a"), size) for ln in lines)
        if hh < need - 0.5:
            PROBLEMS.append(f"[{self.label}] text {src[:28]!r} needs {need:.0f} pt, box {hh:.0f}")
        if widest > w + 0.5:
            PROBLEMS.append(f"[{self.label}] a word in {src[:28]!r} is {widest:.0f} pt, column {w:.0f}")
        if x < 0 or y < 0 or x + w > PW + 0.5 or y + hh > PH + 0.5:
            PROBLEMS.append(f"[{self.label}] text {src[:28]!r} leaves the page ({x:.0f},{y:.0f},{w:.0f},{hh:.0f})")
        e = dict(k="txt", x=round(x, 2), y=round(y, 2), w=round(w, 2), h=round(hh, 2), f=f, s=tier,
                 c=col(color), al=al, an=an)
        if lh:e["lh"] = lh
        if runs:
            e["runs"] = [dict(t=r["t"], c=col(r["c"])) if r.get("c") else dict(t=r["t"]) for r in runs]
        else:
            e["t"] = t
        if bold:
            e["bold"] = True
        if rot:
            e["rot"] = rot
        if fx:
            e["fx"] = fx
        if sp:
            e["sp"] = sp
        self.els.append(e)
        e["_lines"], e["_widest"] = len(lines), widest
        return e

    def rotate_group(self, i0, rot, cx=None, cy=None):
        """Turn every element added since index i0 by `rot` degrees (clockwise) about one centre,
        so a composite (a polaroid, a phone, a pill) turns as one object. Each element keeps its own
        box, its centre is carried round the group centre, and it takes the same rotation, which is
        exact for rectangles on both surfaces (CSS `rotate` and the pptx shape rotation both turn a
        shape about its own centre)."""
        if not rot:
            return
        els = self.els[i0:]
        if cx is None:
            x0 = min(e["x"] for e in els)
            y0 = min(e["y"] for e in els)
            x1 = max(e["x"] + e["w"] for e in els)
            y1 = max(e["y"] + e["h"] for e in els)
            cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        th = math.radians(rot)
        c, s = math.cos(th), math.sin(th)
        for e in els:
            ex, ey = e["x"] + e["w"] / 2, e["y"] + e["h"] / 2
            dx, dy = ex - cx, ey - cy
            nx, ny = cx + dx * c - dy * s, cy + dx * s + dy * c
            e["x"], e["y"] = round(nx - e["w"] / 2, 2), round(ny - e["h"] / 2, 2)
            e["rot"] = round((e.get("rot") or 0) + rot, 2)

    # - the kit -
    def word(self, t, x, y, w, tier="mega", color="white", rot=0, al="l", fx=None, runs=None):
        """Display type in the display face; Arabic lines fall to the Arabic display face on their own."""
        return self.text(t, x, y, w, tier, color, "d", al, "t", rot, fx, runs=runs)

    def arabic(self, t, x, y, w, tier="hero", color="white", rot=0, al="r", fx=None):
        return self.text(t, x, y, w, tier, color, "a", al, "t", rot, fx)

    def line(self, t, x, y, w, tier="lead", color="white", al="l", rot=0, bold=True, fx=None):
        """A short body line in the body face (both scripts)."""
        return self.text(t, x, y, w, tier, color, "t", al, "t", rot, fx, bold=bold)

    def pill(self, t, x, y, color="white", fill=None, ln=None, tier="note", rot=0, f="o", pad=10.0,
             h=None, al="l", fx=None):
        """A sticker label: a stadium box with one line of text inside. x is the LEFT edge unless
        al='c' (then x is the centre) or al='r' (then x is the right edge)."""
        size = TIER[tier]
        tw = width_of(t, f, tier) * 1.03 + 4      # a hair of air: a pill that wraps its last word is broken
        w = tw + 2 * pad
        hh = h or round(size * 2.1, 1)
        if al == "c":
            x = x - w / 2
        elif al == "r":
            x = x - w
        i0 = len(self.els)
        self.box(x, y, w, hh, fill=fill, ln=ln or (None if fill else color), lw=1.5, rnd=0.5, fx=fx)
        self.text(t, x + pad, y, tw, tier, color, f, "c", "m", 0, fx, h=hh)
        self.rotate_group(i0, rot)
        return x, y, w, hh

    def sticker(self, img, x, y, size, rot=0, fx="bob", h=None):
        return self.pic(img, x, y, size, h or size, rot=rot, fx=fx)

    def gif(self, img, x, y, w, h, rnd=0.06, ln=None, lw=3.0, rot=0, fx=None):
        return self.pic(img, x, y, w, h, rnd=rnd, ln=ln, lw=lw, rot=rot, fx=fx)

    def phone(self, img, x, y, h, rot=0, fx=None, frame="ink"):
        """A phone whose SCREEN is exactly 9:16, so a vertical loop is shown whole, never cropped:
        a rounded body, the screen picture, a small camera pill."""
        b = h * 0.022
        w = (h - 2 * b) * 9 / 16 + 2 * b
        i0 = len(self.els)
        self.box(x, y, w, h, fill=frame, rnd=0.16, fx=fx)
        sw, sh = w - 2 * b, h - 2 * b
        self.pic(img, x + b, y + b, sw, sh, rnd=0.14, fx=fx)
        self.box(x + w / 2 - w * 0.16, y + b + h * 0.012, w * 0.32, h * 0.022, fill="ink", rnd=0.5, fx=fx)
        self.rotate_group(i0, rot)
        return x, y, w, h

    def polaroid(self, img, x, y, w, ratio=1.0, cap="", rot=0, fx=None, cap_color="ink", tier="note"):
        pad = w * 0.06
        pw = w - 2 * pad
        ph = pw / ratio
        capH = (TIER[tier] * 2.2) if cap else pad
        H = pad + ph + capH
        i0 = len(self.els)
        self.box(x, y, w, H, fill="white", fx=fx)
        self.pic(img, x + pad, y + pad, pw, ph, fx=fx)
        if cap:
            self.text(cap, x + pad, y + pad + ph + 2, pw, tier, cap_color, "t", "c", "m", 0, fx,
                      bold=True, h=capH - 4)
        self.rotate_group(i0, rot)
        return x, y, w, H

    def bubble(self, t, x, y, w, fill="white", color="ink", tier="lead", al="l", rot=0, fx=None, f="t"):
        """A comment bubble, UGC style: a rounded box sized to its measured text."""
        pad = TIER[tier] * 0.8
        lines = lines_of(t, f, tier, w - 2 * pad, True)
        hh = len(lines) * TIER[tier] * LH[f] + 2 * pad
        i0 = len(self.els)
        self.box(x, y, w, hh, fill=fill, rnd=min(0.5, 22.0 / hh), fx=fx)
        self.text(t, x + pad, y + pad - 1, w - 2 * pad, tier, color, f, al, "t", 0, fx, bold=True,
                  h=hh - 2 * pad + 2)
        self.rotate_group(i0, rot)
        return hh

    def stat(self, num, label, x, y, w, color="white", sub="accent2", tier="mega", ltier="label", rot=0,
             al="l", fx=None):
        e = self.word(num, x, y, w, tier, color, rot, al, fx)
        y2 = y + e["h"] - TIER[tier] * 0.15
        self.text(label, x, y2, w, ltier, sub, "t", al, "t", rot, None, bold=True)
        return e

    def service(self, t, color="white", fill="ink"):
        """The one service tag an execution slide carries, bottom centre (Youcef, 11 Oct 2026)."""
        return self.pill(t.upper(), PW / 2, PH - 44, color=color, fill=fill, tier="note", al="c")

    def ref(self, img, x, y, w, h, credit, color="white", rot=0, chip="REFERENCE"):
        """A sourced moving reference: the loop, a REFERENCE chip on it, and its credit under it."""
        i0 = len(self.els)
        self.gif(img, x, y, w, h, rnd=0.05)
        self.pill(chip, x + 8, y + 8, color="ink", fill="white", tier="micro", pad=6)
        self.text(credit, x, y + h + 6, max(w, 150), "micro", color, "m", "l", "t", 0)
        self.rotate_group(i0, rot)

    def _ink(self, e):
        """The rectangle a text element's glyphs occupy, the way gate G12 reads it: the widest line,
        placed by alignment, and the painted lines at the element's line pitch."""
        size, f = TIER[e["s"]], e["f"]
        h = e["_lines"] * size * e.get("lh", LH[f])
        w = e["_widest"]
        x = e["x"] + {"l": 0, "c": (e["w"] - w) / 2, "r": e["w"] - w}[e.get("al", "l")]
        y = e["y"] + {"t": 0, "m": (e["h"] - h) / 2, "b": e["h"] - h}[e.get("an", "t")]
        return x, y, w, h

    def check(self):
        """Gate G12, run before the build: no text paints over other text, and nothing leaves the page."""
        texts = [e for e in self.els if e["k"] == "txt"]
        for i, a in enumerate(texts):
            ax, ay, aw, ah = self._ink(a)
            for b in texts[i + 1:]:
                bx, by, bw, bh = self._ink(b)
                ox = min(ax + aw, bx + bw) - max(ax, bx)
                oy = min(ay + ah, by + bh) - max(ay, by)
                if ox > 0.2 and oy > 0.2:
                    ta = (a.get("t") or "".join(r["t"] for r in a.get("runs", [])))[:22]
                    tb = (b.get("t") or "".join(r["t"] for r in b.get("runs", [])))[:22]
                    PROBLEMS.append(f"[{self.label}] text collides {ox:.0f}x{oy:.0f} pt: {ta!r} || {tb!r}")
        for e in self.els[1:]:
            if e["x"] < -0.5 or e["y"] < -0.5 or e["x"] + e["w"] > PW + 0.5 or e["y"] + e["h"] > PH + 0.5:
                PROBLEMS.append(f"[{self.label}] {e['k']} leaves the page at ({e['x']:.0f},{e['y']:.0f},"
                                f"{e['w']:.0f},{e['h']:.0f})")

    def done(self):
        self.check()
        els = [{k: v for k, v in e.items() if not k.startswith("_")} for e in self.els]
        if len(els) > 120:
            PROBLEMS.append(f"[{self.label}] {len(els)} elements, the canvas takes 120")
        return {"type": "canvas", "theme": "dark", "furn": False, "foot": "", "data": {"els": els}}
