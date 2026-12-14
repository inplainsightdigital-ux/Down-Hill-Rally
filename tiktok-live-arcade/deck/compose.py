"""compose.py, the measured house composition library.

Every project's `research/make_spec.py` imports this file, feeds it copy and pictures, and gets
back slides for `deck/deck.spec.json`. Nothing here knows a client: the twenty compositions take
their words and their art as arguments, and the four house types (hero, seq, chapter, canvas) are
the only things they emit.

WHY A LIBRARY AND NOT TWENTY COPIES. A canvas slide is points on a 960 x 540 page, so a headline
that does not fit its column, or a caption block one line taller than its box, is invisible until
somebody renders the pptx and looks. This file measures every text element AS IT IS PLACED, with
the builder's own font metrics, and records what it finds in PROBLEMS instead of raising. A run
prints the list and fixes the copy before a single slide is built.

WHAT IT CHECKS
  width      a display line is authored, never wrapped, so a line wider than its column is a
             problem. Body copy wraps, so its box is grown to the measured height instead.
  height     a box smaller than the text it holds is grown to fit, and a body block that was
             under-sized by more than a point is reported as well, because the author meant
             something by the number they wrote.
  maxlines   an explicit line budget, for the captions that share a baseline across a row.
  z order    an opaque box or a picture placed AFTER a text element, over the same rectangle,
             paints the words out. This is the failure no gate can see: G12 reads text frames
             and finds them perfectly placed, under a picture. A picture drawn BEFORE the text
             is a background and is never flagged, and every text a rectangle lands on is
             reported, not just the first.
  the floor  CONTENT_BOT is 476 pt and the footer band (running foot, client mark; no page number, RULE 7)
             starts at 500. Any text or box that ends below the floor is a problem. Only a
             picture may bleed past it.

USE
    import compose as X
    X.init(Path(__file__).resolve().parents[1] / "deck")
    slides = [X.cover("assets/kv/hero.jpg", "ONE LINE."), ...]
    if X.problems():
        print("\\n".join(X.problems()))

The geometry is house geometry, ported from the house reference deck (Sept 2026), whose
research/make_spec.py was the first of these and is the read-only source for the nine ports.
"""
import importlib.util
import sys
from pathlib import Path

# - set by init(), never at import time -
M = None                       # the builder module, loaded by path
DECK = None                    # the deck directory it came from
PW = PH = MX = CW = 0.0
SIZE = {}                      # ladder tier name -> points
FAM = {}                       # family code -> font family
LHD = {}                       # family code -> default line height multiple
ASPECT = {}                    # "16:9" -> 1.777...

PROBLEMS = []

REF_HEAD = "REFERENCE / CREATIVE CONNECTION"
CONTENT_TOP, CONTENT_BOT = 70.0, 476.0
# lint_spec.py warns from 0.92 of the box and fails at 1.0. compose has one severity, so it takes
# the warn line: the eight percent between them is where PowerPoint's wider wrap lives.
SEQ_BEAT_FIT = 0.92


def init(deck_dir):
    """Load the builder that sits next to the spec and take the page, the ladder and the metrics
    from it. Called once, before any composition. The builder's main() is guarded by __main__, but
    sys.argv is swapped anyway so that importing it can never read this process's arguments."""
    global M, DECK, PW, PH, MX, CW, SIZE, FAM, LHD, ASPECT
    DECK = Path(deck_dir).resolve()
    src = DECK / "make_pptx_editable.py"
    if not src.exists():
        raise FileNotFoundError("no builder at %s" % src)
    spec = importlib.util.spec_from_file_location("compose_builder", src)
    mod = importlib.util.module_from_spec(spec)
    argv, sys.argv = sys.argv, [sys.argv[0]]
    try:
        spec.loader.exec_module(mod)
    finally:
        sys.argv = argv
    M = mod
    PW, PH, MX, CW = float(M.PW), float(M.PH), float(M.MX), float(M.CW)
    SIZE = {"hero": M.T_HERO, "statement": M.T_STATEMENT, "bigstat": M.T_BIGSTAT, "title": M.T_TITLE,
            "label": M.T_LABEL, "lead": M.T_BODY_LEAD, "body": M.T_BODY, "note": M.T_NOTE,
            "header": M.T_HEADER, "micro": M.T_MICRO}
    FAM = {"d": M.DISPLAY, "b": M.BODY, "o": M.OSD, "m": M.MICRO}
    LHD = {"d": M.LH_DISPLAY, "b": 1.45, "o": 1.25, "m": 1.5}
    ASPECT = dict(M.MC_ASP)
    return M


def _ready():
    if M is None:
        raise RuntimeError("compose.init(deck_dir) has not been called")


def reset():
    """Empty the problem list. A run that composes twice starts clean."""
    del PROBLEMS[:]


def problems():
    return list(PROBLEMS)


def r(v):
    return round(float(v), 2)


def aspect(a, dflt=16 / 9.0):
    """A ratio as a number, from a float or a house string like 16:9."""
    if a is None:
        return dflt
    if isinstance(a, (int, float)):
        return float(a)
    if a in ASPECT:
        return float(ASPECT[a])
    w, h = str(a).split(":")
    return float(w) / float(h)


def measure(t, f, s, sp=0.0, bold=False):
    """Advance width of one line, in points, including the run's tracking.

    `sp` is the house tracking unit: a fraction of the font size, exactly what the canvas
    renderer multiplies by the size before it writes spc into the file."""
    _ready()
    size = SIZE[s]
    return M.measure(str(t), FAM[f], bold or f == "d", size) + len(str(t)) * size * sp


def tier_pt(s):
    _ready()
    return SIZE[s]


def display_h(text, s):
    """The height an authored display block takes: its OWN line count, at the display leading."""
    _ready()
    return len(str(text).split("\n")) * SIZE[s] * M.LH_DISPLAY


def _flag(where, msg):
    PROBLEMS.append("%s: %s" % (where or "(no foot)", msg))


def _check_display(where, text, w, s, sp=0.0):
    """Every authored line of a display block, measured against the column it was written for."""
    _ready()
    for line in str(text).split("\n"):
        m = measure(line, "d", s, sp)
        if m > w * 0.97:
            _flag(where, "display line measures %.0f pt, wider than its %.0f pt column: %s"
                  % (m, w, line))


# ================================================================================================
# the stamps
# ================================================================================================
def STAMP_REC(t="2026", tag="OUR IDEA"):
    """Retired: slide numbers and the REC stamp are purged (house rule, 10 Oct 2026). Kept so old calls still compose; it
    returns no stamp."""
    return None


def STAMP_PLAY(t, tag="REFERENCE"):
    """The PLAY stamp: this picture is somebody else's, and the tag says what it is."""
    s = {"k": "play", "t": str(t)}
    if tag:
        s["tag"] = tag
    return s


# ================================================================================================
# the canvas
# ================================================================================================
class Canvas(object):
    """A canvas slide under construction. Points on a 960 x 540 page, in paint order.

    Every text element is measured as it is placed. Every opaque element is checked against the
    text already on the page, because a box drawn last is a box drawn over the words."""

    def __init__(self, foot, theme="dark", stamp=None):
        _ready()
        self.els = []
        self.label = foot or ""
        self.theme = theme
        self.stamp = stamp
        self._order = []          # (kind, x, y, w, h, opaque, text)

    # - the z-order check -
    def _covers(self, kind, x, y, w, h):
        """Report EVERY text this opaque rectangle lands on, not the first one. A box dropped over
        a row of captions covers all of them, and a list that stopped at the first would send the
        author back for a second run per caption."""
        hits = 0
        for k, ex, ey, ew, eh, opaque, text in list(self._order):
            if k != "txt":
                continue
            if x < ex + ew and x + w > ex and y < ey + eh and y + h > ey:
                _flag(self.label, "%s at (%.0f,%.0f,%.0f,%.0f) covers earlier text '%s'"
                      % (kind, x, y, w, h, text))
                hits += 1
        return hits

    # - the content floor -
    def _floor(self, kind, x, y, w, h, text=""):
        """Nothing but a picture may cross CONTENT_BOT. Below it is the footer band: the running
        foot and the client mark live at FOOT_Y 500, and a caption that ends
        at 502 pt reads as a collision in the room even when every gate is green, because G12
        measures painted ink and the two miss each other by a point."""
        if y + h > CONTENT_BOT + 0.01:
            _flag(self.label, "%s at (%.0f,%.0f) ends at %.0f pt, past the %.0f pt content "
                              "floor: %s" % (kind, x, y, y + h, CONTENT_BOT, text))
            return True
        return False

    # - the three primitives -
    def pic(self, img, x, y, w, h, ln=None, lw=1.0, rnd=0.0):
        x, y, w, h = float(x), float(y), float(w), float(h)
        self._covers("pic", x, y, w, h)
        e = {"k": "pic", "img": img, "x": r(x), "y": r(y), "w": r(w), "h": r(h)}
        if rnd:
            e["rnd"] = round(float(rnd), 4)
        if ln:
            e["ln"] = ln
            e["lw"] = float(lw or 1.0)
        self.els.append(e)
        self._order.append(("pic", x, y, w, h, True, ""))
        return self

    def box(self, x, y, w, h, fill=None, ln=None, lw=1.0):
        x, y, w, h = float(x), float(y), float(w), float(h)
        if fill:
            self._covers("box", x, y, w, h)
        self._floor("box", x, y, w, h)
        e = {"k": "box", "x": r(x), "y": r(y), "w": r(w), "h": r(h)}
        if fill:
            e["fill"] = fill
        if ln:
            e["ln"] = ln
            e["lw"] = float(lw or 1.0)
        self.els.append(e)
        self._order.append(("box", x, y, w, h, bool(fill), ""))
        return self

    def txt(self, t=None, x=None, y=0.0, w=None, h=None, f="b", s="body", c="paper",
            al="l", an="t", lh=None, sp=0.0, bold=False, maxlines=None, runs=None):
        """Place a text element and return the bottom of the box it really took.

        A display block keeps its authored line breaks, so its height is arithmetic and only its
        WIDTH can be wrong. Body copy wraps, so the box is grown to the measured height and an
        under-sized box is reported as well."""
        x = MX if x is None else float(x)
        w = CW if w is None else float(w)
        y = float(y)
        text = t if t is not None else "".join(str(q.get("t", "")) for q in (runs or []))
        size, lhm = SIZE[s], (float(lh) if lh else LHD[f])
        n = 0
        for para in str(text).split("\n"):
            if f == "d":
                n += 1
                m = measure(para, f, s, sp, bold)
                if m > w * 0.97:
                    _flag(self.label, "display line measures %.0f pt, wider than its %.0f pt "
                                      "column: %s" % (m, w, para))
            else:
                # WITH the tracking. PowerPoint adds spc points after every character, so a
                # tracked kicker or credit measured without it fits here and wraps one row wider
                # in the file, which is exactly the drift G12's nlines() was written to catch.
                n += max(1, len(M.wrap(para, FAM[f], bold, size, w * 0.95, size * sp)))
        need = n * size * lhm
        if maxlines and n > maxlines:
            _flag(self.label, "%d lines where %d fit at %.0f pt wide: %s"
                  % (n, maxlines, w, str(text)[:60]))
        want = need + (2.0 if f == "d" else 0.0)
        if h is None:
            hh = want
        else:
            hh = max(float(h), want)
            if f != "d" and need > float(h) + 1.0:
                _flag(self.label, "text needs %.0f pt in a %.0f pt box: %s"
                      % (need, float(h), str(text)[:60]))
        e = {"k": "txt", "x": r(x), "y": r(y), "w": r(w), "h": r(hh), "f": f, "s": s}
        if runs:
            e["runs"] = runs
        else:
            e["t"] = "" if t is None else t
        for k, v in (("c", c), ("al", al if al != "l" else None), ("an", an if an != "t" else None),
                     ("lh", lh), ("sp", sp or None), ("bold", bold or None)):
            if v:
                e[k] = v
        self._floor("text", x, y, w, hh, str(text)[:60])
        self.els.append(e)
        self._order.append(("txt", x, y, w, hh, False, str(text)[:44]))
        return y + hh

    # - the pieces every canvas shares -
    def kicker(self, t, x=None, y=76.0, w=None):
        """The micro running kicker, tracked, in the same box _mc_kicker writes."""
        return self.txt(str(t).upper(), MX if x is None else x, y, CW if w is None else w, 14.0,
                        f="m", s="header", c="grey2", sp=0.32, lh=1.5, maxlines=1)

    def head(self, kicker, line, x=None, y=76.0, w=None, tier="title", c=None):
        """The house head: micro kicker, then the display line. Returns the bottom."""
        x = MX if x is None else float(x)
        w = CW if w is None else float(w)
        if kicker:
            self.kicker(kicker, x, y, w)
            y += 24.0
        else:
            y += 8.0
        return self.txt(line, x, y, w, display_h(line, tier) + 2.0, f="d", s=tier, c=c or "paper")

    def foot(self, t, y=452.0, x=None, w=None):
        """One line of body copy on the bottom rule, the canvas answer to hero's `foot`."""
        return self.txt(t, MX if x is None else x, y, CW if w is None else w, 24.0,
                        f="b", s="lead", c="grey1", maxlines=1)

    def chip(self, x, y, t, fill=None, c="paper", ln=None, s="lead", pad=8.0, h=20.0):
        """A small OSD chip: a box sized off its own text, then the text centred in it.
        Returns the width, so a row of chips can step along."""
        w = measure(t, "o", s) + 2 * float(pad)
        self.box(x, y, w, h, fill=fill, ln=ln, lw=1.0)
        self.txt(t, x, y, w, h, f="o", s=s, c=c, al="c", an="m")
        return w

    def credit(self, x, y, w, t):
        """The source line under a borrowed picture. Always one line, always tracked micro."""
        return self.txt(str(t).upper(), x, y, w, 12.0, f="m", s="micro", c="grey2",
                        sp=0.15, maxlines=1)

    # - the emitter -
    def slide(self):
        data = {"els": self.els}
        if self.stamp:
            data["stamp"] = self.stamp
        return {"type": "canvas", "theme": self.theme, "foot": self.label, "data": data}


def _slide(kind, theme, foot, data):
    return {"type": kind, "theme": theme, "foot": foot or "", "data": data}


# ================================================================================================
# 01  cover                 hero, full bleed, the client mark over the line
# ================================================================================================
def cover(media, line, kicker=None, sub=None, date=None, mark=None, credit=None, tier="hero",
          scrim="left", align=None, stamp=None, foot=""):
    """The first slide. One picture, the campaign line, and the client's own mark above it.

    `date` is the campaign date, and it rides in the camcorder stamp, not in `data.date`: the
    split layout is the only one that paints a date, and a cover is always full bleed."""
    _ready()
    _check_display(foot or "cover", line, CW, tier)
    mh = float(mark.get("h", 44.0)) if isinstance(mark, dict) else (44.0 if mark else 0.0)
    if align != "tl":
        _hero_block(foot or "cover", line, tier, kicker, sub, mh)
    if date and stamp:
        _flag(foot or "cover", "a cover date is the stamp's own text, and this one has both: "
                               "%s" % date)
    d = {"media": media, "line": line, "layout": "full", "scrim": scrim, "tier": tier,
         "stamp": stamp or STAMP_REC(date or "2026", tag="")}
    if mark:
        d["mark"] = mark if isinstance(mark, dict) else {"img": mark, "h": 44.0}
    for k, v in (("kicker", kicker), ("sub", sub), ("credit", credit),
                 ("align", align)):
        if v:
            d[k] = v
    return _slide("hero", "dark", foot, d)


# ================================================================================================
# 02  idea_line             hero, full bleed, the idea in three words over the archive
# ================================================================================================
def idea_line(media, line, sub=None, credit=None, tier="hero", scrim="bottom", stamp=None,
              foot=""):
    """The idea, said once, over the picture it came from. PLAY / ARCHIVE by default, because
    the frame under this line is usually somebody else's and the room should be told so."""
    _ready()
    _check_display(foot or "idea", line, CW, tier)
    _hero_block(foot or "idea", line, tier, None, sub)
    d = {"media": media, "line": line, "layout": "full", "scrim": scrim, "tier": tier,
         "stamp": stamp or STAMP_PLAY("", "ARCHIVE")}
    for k, v in (("sub", sub), ("credit", credit)):
        if v:
            d[k] = v
    return _slide("hero", "dark", foot, d)


# ================================================================================================
# 03  statement_over_reference   hero, the argument over the evidence that proves it
# ================================================================================================
def statement_over_reference(media, line, kicker=None, why=None, credit=None, tier="statement",
                             layout="full", scrim="bottom", stamp=None, foot=""):
    """The strategy statement, over the reference picture that earns it.

    The default is the full-bleed layout, where the kicker, the statement and the WHY IT WORKS
    line (`why`, which lands in `data.sub`) all paint, with the credit and the PLAY stamp naming
    whose picture it is. `layout="cine"` puts the picture in a 7:3 band with the statement under
    it, which is the tighter, more cinematic read for a ONE line statement and paints no sub on
    either surface, so a `why` passed with it is reported rather than silently dropped."""
    _ready()
    _check_display(foot or "statement", line, CW, tier)
    d = {"media": media, "line": line, "layout": layout, "tier": tier,
         "stamp": stamp or STAMP_PLAY("", "REFERENCE")}
    if layout == "full":
        d["scrim"] = scrim
    for k, v in (("kicker", kicker), ("sub", why), ("credit", credit)):
        if v:
            d[k] = v
    if why and layout == "cine":
        _flag(foot or "statement", "the cine layout paints no sub, so the why line is invisible: "
                                   "%s" % str(why)[:60])
    if layout == "cine":
        # the band takes the top 411 pt, so the headline lives in what is left above the foot.
        # A second line at the statement tier walks straight off the page, and G12 sees it only
        # after the file exists.
        lh = display_h(line, tier)
        yl = max(M.MC_CINE_H + 8.0, M.MC_CINE_H + (CONTENT_BOT - M.MC_CINE_H - lh) / 2.0)
        if yl + lh > 496.0:
            _flag(foot or "statement", "the cine band leaves %.0f pt for the headline and this "
                                       "one needs %.0f pt: %s"
                  % (496.0 - yl, lh, str(line).replace("\n", " / ")))
        if credit and yl + lh > 468.0:
            # the credit is right-aligned on the same baseline band as the last headline line,
            # so the two meet in the middle of the page and no gate sees it before the build
            room = CW - measure(str(credit).upper(), "m", "micro", 0.15) - 24.0
            last = str(line).split("\n")[-1]
            if measure(last, "d", tier) > room:
                _flag(foot or "statement", "the headline runs into the credit: %.0f pt of line "
                                           "in the %.0f pt the credit leaves: %s"
                      % (measure(last, "d", tier), room, last))
    elif layout == "full":
        _hero_block(foot or "statement", line, tier, kicker, why)
    return _slide("hero", "dark", foot, d)


def _hero_block(where, line, tier, kicker=None, sub=None, mark_h=0.0):
    """A bottom-aligned hero stacks mark, kicker, line and sub UP from 470 pt. When the stack is
    taller than the page allows, the top of it climbs over the logo and nothing says so."""
    _ready()
    sub_h = 0.0
    if sub:
        sub_h = max(1, len(M.wrap(str(sub), FAM["b"], False, SIZE["lead"], 520.0))) \
            * SIZE["lead"] * 1.5
    block = (mark_h + 20.0 if mark_h else 0.0) + (26.0 if kicker else 0.0) \
        + display_h(line, tier) + ((14.0 + sub_h) if sub else 0.0)
    top = 470.0 - block
    if top < 76.0:
        _flag(where, "the hero stack is %.0f pt tall and starts at %.0f pt, over the logo"
              % (block, top))
    return top


# ================================================================================================
# 04  collision             canvas: two worlds, one composition, the seam eating the photograph
# ================================================================================================
# The archive bleeding into the photograph, one square at a time: for each column stepping LEFT
# from the seam, the rows that carry a pixel. Hand-set, not random, so the two renderers agree.
BLEED = [(0, (1, 3, 4, 6, 7, 9, 10, 12, 13)), (1, (2, 4, 7, 9, 11, 13)), (2, (1, 5, 8, 12)),
         (3, (3, 6, 10)), (4, (4, 9)), (5, (7,)), (6, (2,))]
BLEED_IN = [(0, (2, 5, 8, 11)), (1, (6, 10))]     # and a little of it left standing inside THEN


def collision(kicker, line, now, then, now_label="NOW", then_label="THEN", now_credit="",
              then_credit="", foot_line="", stamp=None, foot=""):
    """Two worlds in one picture. The left plate is today, photographic; the right plate is the
    thing being brought back; and at the seam the right one eats the left in chunky pixels, so
    the slide demonstrates the proposition instead of explaining it."""
    c = Canvas(foot, stamp=stamp or STAMP_PLAY("", "REFERENCE"))
    bot = c.head(kicker, line)
    y, h, ov, px = 206.0, 222.0, 40.0, 13.0
    if bot > y:
        _flag(foot, "the head runs to %.0f pt and the plates start at %.0f pt" % (bot, y))
    w_now, w_then = h * aspect("4:3"), h * aspect("16:9")
    x_now = MX + (CW - (w_now + w_then - ov)) / 2.0
    x_then = x_now + w_now - ov
    c.pic(now, x_now, y, w_now, h)
    for k, rows in BLEED:                                   # the bleed, over the photograph
        for j in rows:
            c.box(x_then - (k + 1) * px, y + j * px, px, px,
                  fill="accent" if (k + j) % 3 else "accent2")
    c.pic(then, x_then, y, w_then, h, ln="accent", lw=2.0)
    for k, rows in BLEED_IN:                                # and a few squares left inside
        for j in rows:
            c.box(x_then + k * px, y + j * px, px, px,
                  fill="accent" if (k + j) % 2 else "accent2")
    c.chip(x_now + 12.0, y + h - 32.0, now_label, fill="ink", c="paper")
    c.chip(x_then + 12.0, y + h - 32.0, then_label, fill="accent", c="accentink")
    if now_credit:
        c.credit(x_now, y + h + 8.0, w_now - ov, now_credit)
    if then_credit:
        c.credit(x_then, y + h + 8.0, w_then, then_credit)
    if foot_line:
        c.foot(foot_line)
    return c.slide()


# ================================================================================================
# 05  system_portals        canvas: one world, N ways in, each a fragment of a chapter
# ================================================================================================
def system_portals(kicker, line, portals, foot_line="", gap=17.0, top=214.0, stamp=None,
                   foot=""):
    """Portals cut into the page, one per chapter, each a fragment of something the room has not
    been shown yet. `portals` is a list of (img, label) or {"img":..., "label":...}."""
    c = Canvas(foot, stamp=stamp or STAMP_REC())
    bot = c.head(kicker, line)
    items = [p if isinstance(p, dict) else {"img": p[0], "label": p[1]} for p in portals]
    n = max(1, len(items))
    d = (CW - (n - 1) * gap) / n
    if bot > top:
        _flag(foot, "the head runs to %.0f pt and the portals start at %.0f pt" % (bot, top))
    for i, p in enumerate(items):
        x = MX + i * (d + gap)
        c.pic(p["img"], x, top, d, d, ln="accent", lw=1.5, rnd=0.5)
        c.txt(None, x, top + d + 16.0, d, 20.0, f="o", s="lead", al="c", maxlines=1,
              runs=[{"t": "%02d" % (i + 1), "c": "accent"}, {"t": "  " + str(p["label"])}])
    if foot_line:
        c.foot(foot_line)
    return c.slide()


# ================================================================================================
# 06  chapter               the accent divider, with the whole ladder along the bottom
# ================================================================================================
def chapter(n, total, name, hook="", labels=None, formatLabel="", all=False, stamp=None,
            foot=""):
    """The chapter card. The name is set at the hero tier across the full column, so it has to be
    ONE line: a second line would land on the hook and no gate would see it."""
    _ready()
    m = measure(name, "d", "hero")
    if m > CW * 0.98:
        _flag(foot, "chapter name must fit one line, and measures %.0f pt in a %.0f pt column: %s"
              % (m, CW * 0.98, name))
    if "\n" in str(name):
        _flag(foot, "chapter name must fit one line and carries an authored break: %s" % name)
    if hook:
        _check_display(foot, hook, CW, "label")
    d = {"n": int(n), "total": int(total), "name": name, "labels": list(labels or [])}
    if stamp:                       # no default stamp on a chapter card (RULE 7: no REC, no year)
        d["stamp"] = stamp
    if hook:
        d["hook"] = hook
    if formatLabel:
        d["formatLabel"] = formatLabel
    if all:
        d["all"] = True
    return _slide("chapter", "accent", foot, d)


# ================================================================================================
# 07  concept_with_reference   canvas: the key visual, the copy, and the reference that earns it
# ================================================================================================
def concept_with_reference(kicker, line, body, kv, ref, tier="title", stamp=None, foot="",
                           ):
    """One concept: the head across the top, the key visual at 16:9 down the left, and one column
    on the right that runs copy, rule, REFERENCE / CREATIVE CONNECTION, the loop with its source,
    and the one sentence of what we take from it.

    The house rule this composition exists to enforce is that no concept ships without a real,
    sourced precedent, so the reference strip is ANCHORED rather than floated under the copy:
    every concept slide in a deck carries it on the same line, and a reader comparing four
    concepts compares four strips in the same place.

    `ref` is {loop, maker, title, year, borrow}. The head is one line at this tier; two lines
    would land on the key visual and the composition says so."""
    c = Canvas(foot, stamp=stamp or STAMP_REC())
    ref = dict(ref or {})
    bot = c.head(kicker, line, tier=tier)
    top, kvw = 184.0, 470.0
    kvh = kvw / aspect("16:9")
    if bot > top - 4.0:
        _flag(foot, "the head runs to %.0f pt and the key visual starts at %.0f pt; a concept "
                    "head is one line at this tier" % (bot, top))
    c.pic(kv, MX, top, kvw, kvh)
    bx, bw = 580.0, 304.0
    if body:
        c.txt(body, bx, top, bw, None, f="b", s="lead", c="lite", maxlines=5)
    rule_y = 326.0
    c.box(bx, rule_y, bw, 1.0, fill="rule")
    c.txt(REF_HEAD, bx, rule_y + 10.0, bw, 12.0, f="m", s="micro", c="accent", sp=0.15,
          maxlines=1)
    ly, lw_ = rule_y + 28.0, 76.0
    if ref.get("loop"):
        c.pic(ref["loop"], bx, ly, lw_, lw_)
    tx, tw = bx + lw_ + 14.0, bw - lw_ - 14.0
    src = " / ".join(str(v) for v in (ref.get("maker"), ref.get("title")) if v)
    if src:
        c.txt(src, tx, ly, tw, 18.0, f="m", s="note", c="paper", maxlines=1)
    if ref.get("year"):
        c.txt(str(ref["year"]), tx, ly + 20.0, tw, 18.0, f="m", s="note", c="grey2", maxlines=1)
    if ref.get("borrow"):
        # the borrow sentence runs UNDER the loop, on the column's full measure: it is the line
        # the room actually reads, and it does not deserve the 214 pt gutter beside a thumbnail
        c.txt(ref["borrow"], bx, ly + 82.0, bw, 36.0, f="b", s="note", c="grey1", maxlines=2)
    return c.slide()


# ================================================================================================
# 08  how_it_works_row      seq: the film, frame by frame, at one aspect across the page
# ================================================================================================
def how_it_works_row(kicker, line, frames, aspect_="3:4", join=None, foot_line="", stamp=None,
                     foot=""):
    """The house sequence: N frames in a row at one ratio, each with its number, its beat and one
    line of what happens. `frames` is a list of (img, n, t, d) or the same keys as a dict."""
    _ready()
    _check_display(foot or "how it works", line, CW, "title")
    fs = []
    for i, f in enumerate(frames, 1):
        if not isinstance(f, dict):
            f = dict(zip(("img", "n", "t", "d"), list(f) + [None] * 4))
        fr = {"img": f["img"], "n": str(f.get("n") or "%02d" % i)}
        for k in ("t", "d"):
            if f.get(k):
                fr[k] = f[k]
        fs.append(fr)
    n = max(1, len(fs))
    a = aspect(aspect_, 0.75)
    head_bot = 76.0 + (24.0 if kicker else 8.0) + display_h(line, "title")
    cap_h = 10.0 + (20.0 if any(f.get("t") or f.get("n") for f in fs) else 0.0) \
        + (22.0 if any(f.get("d") for f in fs) else 0.0)
    foot_h = 38.0 if foot_line else 0.0
    gap = 48.0 if join else 14.0
    avail = CONTENT_BOT - (head_bot + 24.0) - cap_h - foot_h
    fw = min((CW - (n - 1) * gap) / n, avail * a)
    if fw < 60.0:
        _flag(foot, "%d frames leave only %.0f pt each at this aspect" % (n, fw))
    for f in fs:
        if f.get("d") and len(M.wrap(f["d"], FAM["b"], False, SIZE["note"], fw)) > 1:
            _flag(foot, "frame caption wraps past its %.0f pt frame: %s" % (fw, f["d"]))
        # The beat line under each frame is ONE row of OSD caps: the number, two spaces, the beat
        # name. Neither renderer wraps it, so a beat that outruns its frame paints straight into
        # the frame beside it. compose measured the DESCRIPTION and never the beat sitting above
        # it, which is how a four-up 9:16 row composes clean here and fails lint_spec on the file.
        # Measured as lint_spec measures it, to the character, and flagged from the same 0.92 of
        # the frame, because PowerPoint wraps a little wider than the measure and compose has no
        # warn tier to put the last eight percent in.
        if f.get("t"):
            beat = ((f.get("n") or "") + "  " + str(f["t"])).upper()
            bw = measure(beat, "o", "lead")
            if bw > fw * SEQ_BEAT_FIT:
                _flag(foot, "frame beat measures %.0f pt, past %.0f percent of its %.0f pt "
                            "frame: %s" % (bw, SEQ_BEAT_FIT * 100, fw, beat))
    d = {"kicker": kicker, "line": line, "aspect": aspect_ if isinstance(aspect_, str) else "3:4",
         "frames": fs, "stamp": stamp or STAMP_REC("2026", "HOW IT WORKS")}
    if join:
        d["join"] = join
    if foot_line:
        d["foot"] = foot_line
    if not kicker:
        del d["kicker"]
    return _slide("seq", "dark", foot, d)


# ================================================================================================
# 09  storyboard_2x2        canvas: a copy column and four beats at the chapter's own aspect
# ================================================================================================
def storyboard_2x2(kicker, rule, sub, beats, aspect_="16:9", stamp=None, foot=""):
    """A rule on the left, four beats on the right. The grid is centred on what the beats really
    need rather than padded out to a cell that would crop their edge away.
    `beats` is four (img, caption) pairs."""
    c = Canvas(foot, stamp=stamp or STAMP_REC("2026", "HOW IT WORKS"))
    cw = 268.0
    if kicker:
        c.kicker(kicker, MX, 96.0, cw)
    y = c.txt(rule, MX, 120.0, cw, display_h(rule, "label") + 2.0, f="d", s="label")
    if sub:
        c.txt(sub, MX, y + 16.0, cw, None, f="b", s="body", c="grey1", maxlines=8)
    gx, gw, gap, pitch = 366.0, 518.0, 16.0, 56.0
    cellw = (gw - gap) / 2.0
    cellh = cellw / aspect(aspect_)
    y0 = 96.0 + max(0.0, (380.0 - (2 * cellh + pitch + 20.0)) / 2.0)
    for i, b in enumerate(beats):
        img, cap = (b["img"], b.get("t", "")) if isinstance(b, dict) else (b[0], b[1])
        x = gx + (i % 2) * (cellw + gap)
        yy = y0 + (i // 2) * (cellh + pitch)
        c.pic(img, x, yy, cellw, cellh)
        c.txt(None, x, yy + cellh + 10.0, cellw, 20.0, f="o", s="lead",
              runs=[{"t": "%02d" % (i + 1), "c": "accent"}, {"t": "  " + str(cap)}])
    return c.slide()


# ================================================================================================
# 10  mechanic_beats        canvas: three beats of one fixed architecture, across the page
# ================================================================================================
def mechanic_beats(kicker, line, beats, foot_line="", aspect_="7:3", top=216.0, gap=18.0,
                   stamp=None, foot=""):
    """The mechanic, as beats of ONE thing rather than three different pictures. Each beat is an
    (img, caption, description) triple, and the arrow between them is the whole argument."""
    c = Canvas(foot, stamp=stamp or STAMP_REC("2026", "HOW IT WORKS"))
    bot = c.head(kicker, line)
    n = max(1, len(beats))
    w = (CW - (n - 1) * gap) / n
    h = w / aspect(aspect_)
    if bot > top:
        _flag(foot, "the head runs to %.0f pt and the beats start at %.0f pt" % (bot, top))
    for i, b in enumerate(beats):
        img, cap, desc = (b[0], b[1], b[2] if len(b) > 2 else "")
        x = MX + i * (w + gap)
        c.pic(img, x, top, w, h)
        c.txt(None, x, top + h + 12.0, w, 20.0, f="o", s="lead",
              runs=[{"t": "%02d" % (i + 1), "c": "accent"}, {"t": "  " + str(cap)}])
        if desc:
            c.txt(desc, x, top + h + 36.0, w, 38.0, f="b", s="note", c="grey1", maxlines=2)
        if i < n - 1:
            c.txt("→", x + w, top, gap, h, f="b", s="title", c="accent", al="c", an="m")
    if foot_line:
        c.foot(foot_line)
    return c.slide()


# ================================================================================================
# 11  contact_sheet         canvas: a photographer's roll, edge codes, the pick ringed
# ================================================================================================
def _sprockets(c, sx, sy, sw, sh):
    for row in (sy + 6.0, sy + sh - 14.0):
        x = sx + 12.0
        while x + 12.0 <= sx + sw - 12.0:
            c.box(x, row, 12.0, 8.0, fill="ink")
            x += 24.0


def contact_sheet(kicker, line, shots, foot_line="", stamp=None, foot=""):
    """Four sightings as one roll, which is the one place a grid earns itself: the format IS a
    contact sheet. `shots` is (img, code, label, pick); the picked frame is ringed in accent."""
    c = Canvas(foot, stamp=stamp or STAMP_REC())
    bot = c.head(kicker, line)
    # the sheet is sized from the content floor DOWNWARD: the foot line owns the last 36 pt and
    # nothing, sheet or frame or ring, may cross 476 into the footer band.
    sx, sw = MX, CW
    sy = max(160.0, bot + 8.0)
    sheet_bot = (CONTENT_BOT - 36.0) if foot_line else CONTENT_BOT
    sh = sheet_bot - sy
    if bot > sy:
        _flag(foot, "the head runs to %.0f pt and the sheet starts at %.0f pt" % (bot, sy))
    c.box(sx, sy, sw, sh, fill="cell")
    _sprockets(c, sx, sy, sw, sh)
    n = max(1, len(shots))
    # 38 pt of sheet above the frame for the edge code, and enough below it that the grease
    # pencil ring (7 pt proud of the frame) still clears the lower sprocket row
    fh, gap = sh - 64.0, 16.0
    fw = fh * 0.75
    if fh < 90.0:
        _flag(foot, "the sheet is only %.0f pt tall, which is not a contact sheet" % sh)
    x0 = sx + (sw - (n * fw + (n - 1) * gap)) / 2.0
    if x0 < sx:
        _flag(foot, "%d frames at %.0f pt overflow the %.0f pt sheet" % (n, fw, sw))
    for i, sh_ in enumerate(shots):
        img, code, label, pick = (list(sh_) + [False])[:4]
        x = x0 + i * (fw + gap)
        c.txt(None, x, sy + 12.0, fw, 16.0, f="o", s="note",
              runs=[{"t": str(code), "c": "accent" if pick else "grey2"},
                    {"t": "  " + str(label), "c": "paper" if pick else "grey2"}])
        c.pic(img, x, sy + 38.0, fw, fh)
        if pick:
            # the ring clears its own edge code, or it reads as a strike-through
            c.box(x - 7.0, sy + 31.0, fw + 14.0, fh + 14.0, ln="accent", lw=3.0)
    if foot_line:
        c.foot(foot_line, y=CONTENT_BOT - 24.0)
    return c.slide()


# ================================================================================================
# 12  film_strip            canvas: vertical frames in a strip, because the film is 9:16 first
# ================================================================================================
def film_strip(kicker, line, frames, stamp=None, foot=""):
    """The film as a strip of native 9:16 frames. Each frame is (img, chip, beat, description);
    the chip is the one thing that changes across the beats, so it rides ON the picture."""
    c = Canvas(foot, stamp=stamp or STAMP_REC("2026", "HOW IT WORKS"))
    bot = c.head(kicker, line)
    # the caption and description rows hang UNDER the strip, so the strip's height is whatever is
    # left once they have taken their share of the page above the 476 pt content floor.
    sx, sw = MX, CW
    sy = max(160.0, bot + 8.0)
    has_d = any(len(list(f)) > 3 and f[3] for f in frames)
    cap_gap, cap_h, desc_h = 10.0, 22.0, (36.0 if has_d else 0.0)
    sh = CONTENT_BOT - sy - cap_gap - (cap_h + desc_h if has_d else 20.0)
    if bot > sy:
        _flag(foot, "the head runs to %.0f pt and the strip starts at %.0f pt" % (bot, sy))
    c.box(sx, sy, sw, sh, fill="cell")
    _sprockets(c, sx, sy, sw, sh)
    n = max(1, len(frames))
    fh = sh - 44.0
    fw = fh * 9.0 / 16.0
    # the caption column is the whole PITCH, not the frame: a 9:16 frame is narrower than the
    # sentence under it, and a two-line beat description needs the gap either side of it. At the
    # pitch the columns tile exactly, so no two of them can ever paint into each other.
    gap = 48.0
    if fh < 90.0:
        _flag(foot, "the strip is only %.0f pt tall, which is not a 9:16 frame" % sh)
    x0 = sx + (sw - (n * fw + (n - 1) * gap)) / 2.0
    if x0 < sx:
        _flag(foot, "%d frames at %.0f pt overflow the %.0f pt strip" % (n, fw, sw))
    for i, f in enumerate(frames):
        img, chip, beat, desc = (list(f) + ["", "", ""])[:4]
        x = x0 + i * (fw + gap)
        c.pic(img, x, sy + 22.0, fw, fh)
        if chip:
            c.chip(x + 7.0, sy + 22.0 + fh - 25.0, chip, fill="ink", c="accent", s="note",
                   pad=6.0, h=18.0)
        if i < n - 1:
            c.txt("→", x + fw, sy + 22.0, gap, fh, f="b", s="title", c="accent",
                  al="c", an="m")
        cx, cw_ = x - gap / 2.0, fw + gap
        c.txt(None, cx, sy + sh + cap_gap, cw_, 20.0, f="o", s="lead",
              runs=[{"t": "%02d" % (i + 1), "c": "accent"}, {"t": "  " + str(beat)}])
        if desc:
            c.txt(desc, cx, sy + sh + cap_gap + cap_h, cw_, desc_h, f="b", s="note",
                  c="grey1", maxlines=2)
    return c.slide()


# ================================================================================================
# 13  phone_916             canvas: the copy on the left, the vertical cut in a phone on the right
# ================================================================================================
def phone_916(kicker, line, body, media, tags=(), tier="statement", stamp=None, foot=""):
    """One idea and its native 9:16 cut, at the size a phone really is on a 960 pt page. The OSD
    tags beside the frame name the format, so nobody has to ask what they are looking at."""
    c = Canvas(foot, stamp=stamp or STAMP_REC())
    fx, fy, fh = 520.0, 76.0, 396.0
    fw = fh * 9.0 / 16.0
    c.pic(media, fx, fy, fw, fh)
    cw = 420.0
    if kicker:
        c.kicker(kicker, MX, 100.0, cw)
    y = c.txt(line, MX, 128.0, cw, display_h(line, tier) + 2.0, f="d", s=tier)
    if body:
        c.txt(body, MX, y + 24.0, cw, None, f="b", s="lead", c="grey1", maxlines=7)
    tags = list(tags or [])
    if tags:
        tx = fx + fw + 20.0
        tw = PW - MX - tx
        ty = fy + (fh - len(tags) * 30.0) / 2.0
        for i, t in enumerate(tags):
            c.txt(str(t), tx, ty + i * 30.0, tw, 30.0, f="o", s="label", c="accent", maxlines=1)
    return c.slide()


# ================================================================================================
# 14  three_steps           canvas: one picture, three numbered steps beside it
# ================================================================================================
def three_steps(kicker, line, kv, steps, stamp=None, foot=""):
    """How a thing is used, in the order a person does it. The picture carries the idea and the
    steps carry the mechanic. `steps` is (label, body) pairs, three of them."""
    c = Canvas(foot, stamp=stamp or STAMP_REC())
    c.pic(kv, MX, 176.0, 516.0, 290.0)
    bot = c.head(kicker, line)
    if bot > 172.0:
        _flag(foot, "the head runs to %.0f pt and the key visual starts at 176 pt" % bot)
    sx, sw = 616.0, 268.0
    n = max(1, len(steps))
    pitch = min(98.0, (CONTENT_BOT - 184.0) / n)
    for i, st in enumerate(steps):
        label, text = (st["label"], st.get("body", "")) if isinstance(st, dict) else (st[0], st[1])
        y = 184.0 + i * pitch
        c.txt(None, sx, y, sw, 20.0, f="o", s="lead",
              runs=[{"t": "%02d / " % (i + 1), "c": "accent"},
                    {"t": str(label), "c": "accent"}])
        if text:
            c.txt(text, sx, y + 24.0, sw, 48.0, f="b", s="body", c="grey1", maxlines=3)
    return c.slide()


# ================================================================================================
# 15  takeaway              canvas: the thing people carry home, as a product shot with its anatomy
# ================================================================================================
def takeaway(kicker, line, media, items, tier="statement", stamp=None, foot=""):
    """The keepsake, given a proper product shot rather than a footnote. The picture runs full
    height on the right; the left column names what is on it, one numbered line each."""
    c = Canvas(foot, stamp=stamp or STAMP_REC("2026", "HOW IT WORKS"))
    c.pic(media, 555.0, 0.0, 405.0, PH)
    x, w, y = MX, 423.0, 112.0
    if kicker:
        c.kicker(kicker, x, y, w)
    y = c.txt(line, x, y + 26.0, w, display_h(line, tier) + 2.0, f="d", s=tier)
    for i, it in enumerate(items, 1):
        c.txt(None, x, y + 20.0 + (i - 1) * 24.0, w, 22.0, f="o", s="lead",
              runs=[{"t": "%02d" % i, "c": "accent"}, {"t": "  " + str(it)}])
    if y + 20.0 + len(items) * 24.0 > CONTENT_BOT:
        _flag(foot, "%d items run past the bottom of the column" % len(items))
    return c.slide()


# ================================================================================================
# 16  split_hero            hero, half picture half copy
# ================================================================================================
def split_hero(media, line, side="right", kicker=None, sub=None, date=None, ratio="3:4",
               tier="statement", stamp=None, foot=""):
    """A picture down one half of the page and the copy in the other. `side` is where the PICTURE
    goes. The column is whatever the picture's ratio leaves, so the line is measured against it."""
    _ready()
    rw, rh = [float(v) for v in str(ratio).split(":")]
    pw = PH * rw / rh
    cw = (PW - pw - 56.0 - MX) if side == "right" else (PW - MX - (pw + 56.0))
    _check_display(foot or "split", line, cw, tier)
    d = {"media": media, "line": line, "layout": "right" if side == "right" else "left",
         "tier": tier, "ratio": ratio, "stamp": stamp or STAMP_REC()}
    for k, v in (("kicker", kicker), ("sub", sub), ("date", date)):
        if v:
            d[k] = v
    return _slide("hero", "dark", foot, d)


# ================================================================================================
# 17  roles                 canvas: one world, N distinct jobs, one column each
# ================================================================================================
def roles(kicker, line, items, top=200.0, gap=12.0, stamp=None, foot=""):
    """What each part of the system is FOR. One column per part: its picture, its name, the verb
    it owns, and two lines of what it does. `items` is (img, label, verb, description)."""
    c = Canvas(foot, stamp=stamp or STAMP_REC())
    bot = c.head(kicker, line)
    n = max(1, len(items))
    w = (CW - (n - 1) * gap) / n
    h = w * 3.0 / 4.0
    if bot > top:
        _flag(foot, "the head runs to %.0f pt and the columns start at %.0f pt" % (bot, top))
    for i, it in enumerate(items):
        img, label, verb, desc = (list(it) + ["", "", ""])[:4]
        x = MX + i * (w + gap)
        c.pic(img, x, top, w, h)
        cy = top + h + 12.0
        c.txt(str(label).upper(), x, cy, w, 18.0, f="m", s="note", c="accent", maxlines=1)
        c.txt(str(verb), x, cy + 22.0, w, 20.0, f="o", s="body", maxlines=1)
        if desc:
            c.txt(desc, x, cy + 50.0, w, 54.0, f="b", s="note", c="grey1", maxlines=3)
    return c.slide()


# ================================================================================================
# 18  audience_split        canvas: what happens in the feed, what happens in the street
# ================================================================================================
def audience_split(kicker, line, left, right, rule_label="", rule_body="", stamp=None, foot="",
                   ):
    """The two halves of an audience experience, side by side, and one rule across the bottom for
    the layer that is optional. `left` and `right` are {img, label, lines, note}."""
    c = Canvas(foot, stamp=stamp or STAMP_REC())
    bot = c.head(kicker, line)
    top = 180.0
    if bot > top:
        _flag(foot, "the head runs to %.0f pt and the halves start at %.0f pt" % (bot, top))
    for x, half in ((MX, dict(left or {})), (MX + 420.0, dict(right or {}))):
        if half.get("img"):
            c.pic(half["img"], x, top, 212.0, 159.0)
        tx, tw = x + 232.0, 156.0
        if half.get("label"):
            c.txt(str(half["label"]).upper(), tx, top + 12.0, tw, 20.0, f="o", s="lead",
                  c="accent", maxlines=1)
        if half.get("lines"):
            lines = half["lines"]
            lines = "\n".join(lines) if not isinstance(lines, str) else lines
            c.txt(lines, tx, top + 42.0, tw, None, f="b", s="lead", lh=1.5)
        if half.get("note"):
            c.txt(half["note"], x, 348.0, 388.0, 36.0, f="b", s="note", c="grey1", maxlines=2)
    # the optional band sits ABOVE the content floor with its two lines whole: 424 + 44 = 468
    if rule_label or rule_body:
        c.box(MX, 404.0, CW, 1.0, fill="rule")
        if rule_label:
            c.txt(str(rule_label).upper(), MX, 428.0, 180.0, 12.0, f="m", s="micro", c="accent",
                  sp=0.15, maxlines=1)
        if rule_body:
            c.txt(rule_body, 266.0, 424.0, 618.0, 44.0, f="b", s="body", c="grey1", maxlines=2)
    return c.slide()


# ================================================================================================
# 19  recommendation        canvas: the cascade, phase by phase, carrying the work
# ================================================================================================
def recommendation(kicker, line, cols, top=172.0, gap=24.0, stamp=None, foot=""):
    """What to do, in what order, with a picture of each phase. One column per phase:
    (when, phase, [thumbs], bullets). The first column is the live one and carries the accent."""
    c = Canvas(foot, stamp=stamp or STAMP_REC("2026", "HOW IT WORKS"))
    bot = c.head(kicker, line)
    if bot > top:
        _flag(foot, "the head runs to %.0f pt and the cascade starts at %.0f pt" % (bot, top))
    n = max(1, len(cols))
    colw = (CW - (n - 1) * gap) / n
    tw = (colw - 8.0) / 2.0
    for i, col in enumerate(cols):
        when, phase, thumbs, bullets = (list(col) + ["", "", [], ""])[:4]
        x = MX + i * (colw + gap)
        for j, t in enumerate(list(thumbs or [])[:2]):
            c.pic(t, x + j * (tw + 8.0), top, tw, tw)
        c.box(x, top + tw + 16.0, colw, 2.0 if i == 0 else 1.0,
              fill="accent" if i == 0 else "rule")
        yy = top + tw + 30.0
        c.txt(str(when), x, yy, colw, 20.0, f="o", s="lead", c="accent" if i == 0 else "grey2",
              maxlines=1)
        c.txt(str(phase), x, yy + 26.0, colw, display_h(phase, "label") + 2.0, f="d", s="label")
        if bullets:
            bullets = "\n".join(bullets) if not isinstance(bullets, str) else bullets
            c.txt(bullets, x, yy + 26.0 + 2 * SIZE["label"] * M.LH_DISPLAY + 12.0, colw, None,
                  f="b", s="note", c="grey1", lh=1.6)
    return c.slide()


# ================================================================================================
# 20  thanks                hero, full bleed, one line and nothing else
# ================================================================================================
def thanks(media, line, tier="hero", scrim="bottom", sub=None, stamp=None, foot=""):
    """The close. One picture, one line, no furniture the room has to read."""
    _ready()
    _check_display(foot or "thanks", line, CW, tier)
    _hero_block(foot or "thanks", line, tier, None, sub)
    d = {"media": media, "line": line, "layout": "full", "scrim": scrim, "tier": tier,
         "stamp": stamp or STAMP_REC()}
    if sub:
        d["sub"] = sub
    return _slide("hero", "dark", foot, d)


# ================================================================================================
# the demo: every composition once, on the shipped placeholder art
# ================================================================================================
KV169 = "assets/kv/placeholder-169.jpg"
KV43 = "assets/kv/placeholder-43.jpg"
KV916 = "assets/kv/placeholder-916.jpg"
KV11 = "assets/kv/placeholder-11.jpg"


def demo_all():
    """Every composition once, with placeholder art and neutral copy: the showcase deck, and the
    fixture the tests measure. Twenty slides, zero problems, or this file is wrong."""
    _ready()
    ref = dict(loop=KV11, maker="A Studio", title="A Named Film", year="2025",
               borrow="The mechanic we take is the reveal, not the set dressing.")
    return [
        cover(KV169, "ONE IDEA.\nONE SYSTEM.", kicker="Example Client . Example Campaign",
              sub="The house template, composed by compose.py.", date="NOV.19 2026",
              foot=""),
        idea_line(KV169, "SAY IT\nONCE.", sub="If the room cannot repeat it, it is a format.",
                  credit="Placeholder art", foot="The idea"),
        statement_over_reference(KV169, "THE MEMORY IS\nALREADY THERE.",
                                 kicker="Strategy . 01",
                                 why="The audience already knows how to feel about this. The campaign only has "
                                     "to press play.",
                                 credit="Placeholder art", foot="Why it works"),
        collision("Strategy . 02", "TWO WORLDS.\nONE PICTURE.", KV43, KV169,
                  now_credit="Today", then_credit="The archive",
                  foot_line="One world breaking into the other.", foot="Why it works"),
        system_portals("The campaign system", "ONE WORLD. FIVE WAYS IN.",
                       [(KV11, "ONE"), (KV11, "TWO"), (KV11, "THREE"),
                        (KV11, "FOUR"), (KV11, "FIVE")],
                       foot_line="Five formats. One world behind all of them.",
                       foot="The campaign system"),
        chapter(1, 5, "CHAPTER ONE.", "The hook goes here.",
                ["ONE", "TWO", "THREE", "FOUR", "FIVE"], foot="Chapter one"),
        concept_with_reference("01 / CHAPTER ONE", "THE CONCEPT, IN ONE LINE.",
                               "Two or three sentences of what it is, what happens, and where a "
                               "person meets it. No mechanics yet.", KV169, ref,
                               foot="Chapter one"),
        how_it_works_row("How it works . frame by frame", "REVEAL. OPEN. GIFT. PROOF.",
                         [(KV43, "01", "REVEAL", "What happened here?"),
                          (KV43, "02", "OPEN", "Something is coming."),
                          (KV43, "03", "GIFT", "The payoff arrives."),
                          (KV43, "04", "PROOF", "The street filmed it.")],
                         aspect_="3:4", foot="Chapter one"),
        storyboard_2x2("How it works", "ONE RULE,\nFOUR BEATS.",
                       "The rule on the left is the thing every beat obeys.",
                       [(KV169, "SET UP"), (KV169, "TURN"), (KV169, "PAYOFF"), (KV169, "PROOF")],
                       foot="Chapter two"),
        mechanic_beats("How it works . the mechanic", "ONLY ONE THING MOVES.",
                       [(KV169, "CONTAINED", "The world sits inside the frame.\nNobody in it."),
                        (KV169, "MOVEMENT", "One element travels.\nNothing else changes."),
                        (KV169, "PAYOFF", "It reaches the edge\nand appears to leave.")],
                       foot_line="The architecture is fixed. Only the character moves.",
                       foot="Chapter two"),
        contact_sheet("Our idea . the sightings", "THE CITY SPOTS THEM FIRST.",
                      [(KV43, "12A", "FIRST", False), (KV43, "13", "SECOND", False),
                       (KV43, "13A", "THIRD", False), (KV43, "14", "THE PICK", True)],
                      foot_line="The world is real. The characters are not.", foot="Chapter three"),
        film_strip("How it works . the film", "BUILT FOR 9:16.",
                   [(KV916, "5% DRAWN", "TRIGGER", "One small thing happens.\nSomething follows."),
                    (KV916, "30% DRAWN", "ESCAPE", "It is out in the world now.\nNobody stops it."),
                    (KV916, "50% DRAWN", "TAKEOVER", "The street is still real.\nThe rest is not."),
                    (KV916, "25% DRAWN", "TOGETHER", "It did not come back.\nIt came with us.")],
                   foot="Chapter four"),
        phone_916("Chapter four . social extension", "IT CONTINUES\nIN THE FEED.",
                  "The same world, cut native for the phone, so the idea keeps running after the "
                  "spectacle is over.", KV916, tags=["9:16", "SOCIAL", "FILM"],
                  foot="Chapter four"),
        three_steps("Chapter four . scan to play", "SCAN. OPEN. UNBOX.", KV169,
                    [("SCAN THE FRAME", "Scan the code, open the experience and allow the camera."),
                     ("OPEN TODAY'S DOOR", "Point the phone at the frame and tap to reveal."),
                     ("REVEAL THE GIFT", "See the surprise. An offer can add a redemption step.")],
                    foot="Chapter four"),
        takeaway("How it works . take it", "TAKE\nIT\nHOME.", KV11,
                 ["YOU, ON THE PRINT", "THE CAMPAIGN MARK", "A SMALL CODE TO TODAY"],
                 foot="Chapter five"),
        split_hero(KV11, "THE PICTURE\nDOES THE\nWORK.", side="right",
                   kicker="Chapter five", sub="Half the page is the idea. Half is the reason.",
                   foot="Chapter five"),
        roles("Campaign roles", "ONE WORLD. DISTINCT ROLES.",
              [(KV169, "CHAPTER ONE", "INVITE A SWIPE.", "A world to explore and share."),
               (KV169, "CHAPTER TWO", "START THE TALK.", "A reveal people film."),
               (KV169, "CHAPTER THREE", "STOP THE STREET.", "Spectacle at real scale."),
               (KV169, "CHAPTER FOUR", "MAKE IT YOURS.", "One person, one keepsake."),
               (KV169, "CHAPTER FIVE", "TELL THE STORY.", "The whole thing, in one film.")],
              foot="Campaign roles"),
        audience_split("Audience experience", "WATCH IN THE FEED. PLAY IN PERSON.",
                       dict(img=KV43, label="ON SOCIAL",
                            lines=["Swipe the carousel.", "Watch the reveal.", "Share a favourite."],
                            note="Carousels for the feed. Vertical films with sound and a clear "
                                 "opening hook."),
                       dict(img=KV43, label="ON LOCATION",
                            lines=["Try the mirror.", "Take your print.", "Scan to unbox."],
                            note="The print is the keepsake. The code is a separate phone "
                                 "experience."),
                       rule_label="Optional offer layer",
                       rule_body="Connect selected links or physical codes to an agreed offer. "
                                 "Destination, offer and tracking to be confirmed.",
                       foot="Audience experience"),
        recommendation("How it works together", "TEASE. OPEN. PLAY. COME BACK.",
                       [("WEEK ONE", "TEASE", [KV11, KV11], ["Clues", "Sightings", "Speculation"]),
                        ("FROM WEEK TWO", "OPEN", [KV11, KV11], ["The reveal", "The hero film"]),
                        ("THROUGH THE MONTH", "PLAY", [KV11, KV11],
                         ["The world", "The mirror", "Creator visits"]),
                        ("EVERY DAY", "COME\nBACK", [KV11, KV11],
                         ["A new door", "An offer", "A reward", "A surprise"])],
                       foot="How it works together"),
        thanks(KV169, "THANK\nYOU.", foot=""),
    ]


if __name__ == "__main__":
    init(Path(__file__).resolve().parent)
    reset()
    S = demo_all()
    print("%d slides, %d problems" % (len(S), len(PROBLEMS)))
    for p in PROBLEMS:
        print("  " + p)
