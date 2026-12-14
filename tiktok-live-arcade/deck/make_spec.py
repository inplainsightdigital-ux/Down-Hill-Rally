"""Compose the supporting deck (RULE 20) from link/copy.js through plan/deck.json, in the link's TikTok look:
near-black ground, white type, pink and cyan accents, Bungee display, TikTok Sans body, offset glitch frames."""
import json
from pathlib import Path
import re
import subprocess
import sys

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DECK = ROOT / "deck"
sys.path.insert(0, str(ROOT / "research"))
from kits import genz as G

BRAND = G.BRAND
M = 42
PINK, CYAN, VIOLET, MUTE = "pink", "cyan", "violet", "mute"
ACCENTS = (PINK, CYAN, VIOLET)


def source():
    read_copy = """const fs = require('node:fs'), vm = require('node:vm');
    const scope = {window:{}};
    vm.runInNewContext(fs.readFileSync(process.argv[1], 'utf8'), scope);
    process.stdout.write(JSON.stringify(scope.window.COPY));"""
    return json.loads(subprocess.check_output(
        ["node", "-e", read_copy, ROOT / "link/copy.js"], encoding="utf-8"
    ))


def resolve(data, key):
    parts = re.split(r"\.(?![^\[]*\])", key)

    def walk(value, remaining):
        if not remaining:
            return value
        name, _, index = remaining[0].partition("[")
        value = value[name]
        tail = remaining[1:]
        if not index:
            return walk(value, tail)
        index = index[:-1]
        if not index:
            return [walk(item, tail) for item in value]
        return walk(value[int(index)], tail)
    try:
        return walk(data, parts)
    except (KeyError, IndexError, TypeError):
        return f"[[{key}]]"


def media(name):
    """The staged copy of a link picture: PNG when it carries alpha, JPG when it does not."""
    for ext in ("png", "jpg"):
        if (DECK / f"assets/m/{name}.{ext}").exists():
            return f"assets/m/{name}.{ext}"
    raise FileNotFoundError(f"{name} is not staged: run qa/prepare_deck.py")


class Page:
    def __init__(self, data, slide):
        self.data = data
        self.id = slide["id"]
        self.fields = [resolve(data, key) for key in slide["use"]]
        self.s = G.Slide("ground", self.id)
        self.pic("assets/arlab-logo.png", M, 24, 60, 18)
        self.text("x  TikTok LIVE", 108, 27, 120, "micro", MUTE, bold=True)

    # - primitives, measured -
    def text(self, value, x, y, width, tier="body", color="white", face="b", bold=False, al="l"):
        lh = 1.0 if face == "d" else 1.25
        lines = G.lines_of(value, face, tier, width - 4, bold)
        height = len(lines) * G.TIER[tier] * lh + max(3, G.TIER[tier] * .2)
        e = self.s.text("\n".join(lines), x, y, width, tier, color, face, al=al, bold=bold, h=height, lh=lh)
        return y + height, e

    def title(self, value, x=M, y=96, width=420, tier="statement", color="white"):
        return self.text(value, x, y, width, tier, color, "d")[0]

    def label(self, value, x=M, y=70, color=CYAN):
        return self.text(value.upper(), x, y, 400, "note", color, bold=True)[0]

    def pill(self, value, x, y, color="white", fill=None, tier="note", al="l"):
        return self.s.pill(value, x, y, color=color, fill=fill, tier=tier, f="b", pad=9, al=al)

    def fit(self, path, x, y, width, height):
        with Image.open(DECK / path) as image:
            aw, ah = image.size
        scale = min(width / aw, height / ah)
        return x + (width - aw * scale) / 2, y + (height - ah * scale) / 2, aw * scale, ah * scale

    def pic(self, path, x, y, width, height, rnd=None, rot=0):
        fx, fy, fw, fh = self.fit(path, x, y, width, height)
        return self.s.pic(path, fx, fy, fw, fh, rnd=rnd, rot=rot)

    def glitch(self, path, x, y, width, height, off=7, rnd=.04):
        """The link's frame: the picture over a pink and a cyan plate, pushed apart like the TikTok note."""
        fx, fy, fw, fh = self.fit(path, x, y, width, height)
        self.s.box(fx - off, fy - off, fw, fh, fill=PINK, rnd=rnd)
        self.s.box(fx + off, fy + off, fw, fh, fill=CYAN, rnd=rnd)
        return self.s.pic(path, fx, fy, fw, fh, rnd=rnd)

    def phone(self, name, x, y, h, off=8):
        """A phone at the game's own screen ratio (900 x 1948), never cropped."""
        path = media(name)
        with Image.open(DECK / path) as image:
            ratio = image.width / image.height
        b = h * .02
        w = (h - 2 * b) * ratio + 2 * b
        self.s.box(x - off, y + off, w, h, fill=PINK, rnd=.12)
        self.s.box(x + off, y - off, w, h, fill=CYAN, rnd=.12)
        self.s.box(x, y, w, h, fill="1E1E24", rnd=.12)
        self.s.pic(path, x + b, y + b, w - 2 * b, h - 2 * b, rnd=.1)
        return x, y, w, h

    # - layouts -
    def summary(self):
        label, title, lines = self.fields
        self.label(label)
        y = self.title(title, y=92, width=380) + 14
        for i, line in enumerate(lines):
            self.s.box(M, y + 4, 4, 13, fill=ACCENTS[i % 3])
            y = self.text(line, M + 14, y, 360, "body")[0] + 9
        self.glitch("build/shots-r1/intro.jpg", 452, 120, 466, 300, off=8)

    def lineup(self):
        label, title, cards = self.fields
        self.label(label)
        self.title(title, y=90, width=870, tier="title")
        for i, card in enumerate(cards):
            x, top = M + 297 * i, 140
            self.s.box(x, top, 276, 376, fill="paper", rnd=.06)
            if card["id"] == "soon":
                self.s.box(x + 12, top + 12, 252, 150, fill="ground", rnd=.06)
                self.text("?", x + 12, top + 12, 252, "mega", PINK, "d", al="c")
            else:
                name = {"cbt": "cbt-card", "a51": "a51-cover"}[card["id"]]
                self.pic(media(name), x + 12, top + 12, 252, 150, rnd=.04)
            y = self.text(card["title"], x + 16, top + 176, 244, "label", ACCENTS[i], "d")[0] + 6
            y = self.text(card["line"], x + 16, y, 244, "body")[0] + 10
            cx = x + 16
            for chip in card["chips"]:
                w = G.width_of(chip, "b", "note") * 1.03 + 22
                if cx + w > x + 262:
                    cx, y = x + 16, y + 30
                self.pill(chip, cx, y, "white")
                cx += w + 6

    def phoneHero(self):
        kicker, title, line = self.fields
        self.pill(kicker, M, 120, "white", fill=PINK)
        y = self.title(title, y=162, width=470, tier="statement") + 16
        self.text(line, M, y, 420, "lead")
        self.phone("cbt-run", 640, 52, 450)
        self.s.sticker(media("s-cart"), 520, 360, 130, rot=-8, fx=None)
        self.s.sticker(media("g-rose"), 822, 70, 80, rot=12, fx=None)

    def steps(self):
        kicker, title, steps, hands_off = self.fields
        self.label(kicker)
        y = self.title(title, y=92, width=470, tier="title") + 20
        for i, step in enumerate(steps):
            self.s.box(M, y, 30, 30, fill=ACCENTS[i % 3], rnd=.5)
            self.text(f"{i + 1:02d}", M, y + 7, 30, "body", "ground", "d", al="c")
            y = max(self.text(step, M + 44, y + 4, 420, "lead")[0], y + 30) + 14
        self.text(hands_off, M, y + 4, 420, "body", CYAN, bold=True)
        self.phone("cbt-vote", 660, 52, 450)

    def ride(self):
        kicker, title, line, stages, moments = self.fields
        self.label(kicker)
        y = self.title(title, y=92, width=470, tier="statement") + 14
        y = self.text(line, M, y, 440, "lead")[0] + 16
        x = M
        for i, stage in enumerate(stages):
            x += self.pill(stage, x, y, "ground", fill=ACCENTS[i])[2] + 8
        y += 46
        x = M
        for i, moment in enumerate(moments):
            w = G.width_of(moment, "d", "header") * 1.03 + 22
            if x + w > 500:
                x, y = M, y + 32
            self.s.pill(moment, x, y, color="white", ln=ACCENTS[i % 3], tier="header", f="d", pad=9)
            x += w + 8
        self.phone("cbt-run2", 660, 52, 450)

    def giftRow(self):
        kicker, title, gifts = self.fields
        self.label(kicker)
        self.title(title, y=92, width=870, tier="statement")
        for i, gift in enumerate(gifts):
            x, top = M + 176 * i, 216
            self.s.box(x, top, 164, 286, fill="paper", rnd=.08)
            self.pic(media(f"g-{gift['id']}"), x + 22, top + 14, 120, 120)
            y = self.text(gift["name"], x + 12, top + 150, 140, "lead", ACCENTS[i % 3], "d", al="c")[0] + 8
            self.text(gift["does"], x + 12, y, 140, "body", al="c")

    def wideHero(self):
        kicker, title, line = self.fields
        self.pill(kicker, M, 78, "white", fill=PINK)
        self.title(title, y=116, width=870, tier="statement")
        y = self.text(line, M, 196, 230, "lead")[0] + 14
        for i, chip in enumerate(next(c for c in self.data["lobby"]["cards"] if c["id"] == "a51")["chips"]):
            self.pill(chip, M, y + 32 * i, "white")
        self.glitch(media("a51-cover"), 300, 190, 618, 310)

    def film(self):
        kicker, title, line = self.fields
        self.label(kicker)
        y = self.title(title, y=92, width=300, tier="title") + 16
        self.text(line, M, y, 280, "lead")
        x, y, w, h = self.fit("build/shots-r1/a51-intro.jpg", 360, 110, 558, 320)
        self.s.box(x - 7, y - 7, w, h, fill=PINK, rnd=.03)
        self.s.box(x + 7, y + 7, w, h, fill=CYAN, rnd=.03)
        clip = self.s.pic("build/shots-r1/a51-intro.gif", x, y, w, h, rnd=.03)
        clip["poster"] = "build/shots-r1/a51-intro.jpg"

    def story(self):
        kicker, beats, win, lose = self.fields
        self.label(kicker)
        y = 96
        for i, (name, line) in enumerate(beats):
            y = self.text(name, M, y, 420, "lead", ACCENTS[i % 3], "d")[0] + 3
            y = self.text(line, M, y, 420, "body")[0] + 10
        y = self.text(win, M, y + 4, 420, "body", CYAN, bold=True)[0] + 4
        self.text(lose, M, y, 420, "body", PINK, bold=True)
        for i, rot in enumerate((-7, 4, -3, 7)):
            path = media(f"a51-comic{i + 1}")
            self.s.box(474 + 90 * i, 130 + 18 * (i % 2), 168, 252, fill="white", rot=rot)
            self.s.pic(path, 480 + 90 * i, 136 + 18 * (i % 2), 156, 234, rot=rot)

    def sides(self):
        kicker, title, sides, foot, loop, loop_note = self.fields
        self.label(kicker)
        y = self.title(title, y=90, width=870, tier="title") + 16
        top = y
        for i, side in enumerate(sides):
            self.s.box(M, y + 2, 4, 50, fill=ACCENTS[i])
            y = self.text(side["who"], M + 14, y, 400, "lead", ACCENTS[i], "d")[0] + 2
            y = self.text(side["what"], M + 14, y, 400, "note", bold=True)[0] + 2
            y = self.text(side["line"], M + 14, y, 400, "body")[0] + 12
        self.text(foot, M, y + 2, 420, "note", MUTE)
        _, py, _, ph = self.fit(media("a51-play-1"), 490, top + 6, 428, 240)
        self.glitch(media("a51-play-1"), 490, top + 6, 428, 240, off=6)
        x, ly = 490, py + ph + 22
        for i, step in enumerate(loop):
            x += self.pill(step, x, ly, "ground", fill=ACCENTS[i % 3])[2] + 6
        self.text(loop_note, 490, ly + 34, 428, "note", MUTE)

    def cast(self):
        kicker, title, line, cast, boss = self.fields
        self.label(kicker)
        y = self.title(title, y=90, width=870, tier="title") + 8
        self.text(line, M, y, 870, "lead", MUTE)
        for i, (key, name) in enumerate(cast):
            row, col = divmod(i, 6)
            x, top = M + 146 * col + (73 if row else 0), 222 + 150 * row
            self.pic(media(f"s-esc-{key}"), x + 18, top, 100, 100)
            ny = self.text(name, x, top + 106, 136, "note", "white", bold=True, al="c")[0]
            if key == "mothman":
                self.pill(boss, x + 68, ny + 2, "ground", fill=PINK, tier="header", al="c")

    def towers(self):
        kicker, title, towers, levels_label = self.fields
        self.label(kicker)
        self.title(title, y=90, width=870, tier="title")
        for i, tower in enumerate(towers):
            x, top = M + 297 * i, 188
            self.s.box(x, top, 276, 314, fill="paper", rnd=.06)
            y = self.text(tower["name"], x + 14, top + 14, 248, "lead", ACCENTS[i], "d")[0] + 4
            self.text(tower["line"], x + 14, y, 248, "body")
            for j, level in enumerate(tower["levels"]):
                lx = x + 4 + 89 * j
                self.pic(media(f"s-tw-{tower['id']}{j + 1}"), lx + 2, top + 100, 84, 110)
                self.text(f"{j + 1:02d}", lx, top + 216, 90, "note", ACCENTS[i], "d", al="c")
                self.text(level, lx, top + 234, 90, "header", al="c")

    def shop(self):
        kicker, title, states, gifts_title, gifts = self.fields
        self.label(kicker)
        self.title(title, y=90, width=870, tier="title")
        for i, (name, line) in enumerate(states):
            x = M + 156 * i
            self.pic(media(f"s-shop{i + 1}"), x, 186, 144, 180)
            y = self.text(name, x, 374, 144, "lead", ACCENTS[i], "d")[0] + 2
            self.text(line, x, y, 144, "header")
        x = 540
        self.s.box(x - 18, 186, 1, 300, fill="line")
        y = self.text(gifts_title, x, 186, 378, "label", "white", "d")[0] + 10
        for i, (_, name, effect) in enumerate(gifts):
            y = self.text(name, x, y, 378, "note", ACCENTS[i % 3], bold=True)[0]
            y = self.text(effect, x, y, 378, "body")[0] + 8

    def soon(self):
        kicker, title, line, tag = self.fields
        self.s.box(586, 82, 300, 380, fill=CYAN, rnd=.08)
        self.s.box(570, 98, 300, 380, fill="paper", rnd=.08)
        self.text("?", 570, 150, 300, "giga", PINK, "d", al="c")
        self.label(kicker, y=150)
        y = self.title(title, y=174, width=470, tier="statement") + 16
        y = self.text(line, M, y, 420, "lead")[0] + 16
        self.pill(tag, M, y, "ground", fill=CYAN)

    def close(self):
        (label, title, games, pass_label, pass_value,
         close_title, close_line, link_label, legal) = self.fields
        self.label(label)
        y = self.title(title, y=90, width=460, tier="title") + 16
        for i, game in enumerate(games):
            self.s.box(M, y + 2, 4, 54, fill=ACCENTS[i])
            y = self.text(game["name"], M + 14, y, 440, "lead", ACCENTS[i], "d")[0] + 2
            y = self.text(game["format"], M + 14, y, 440, "note", MUTE)[0] + 1
            y, e = self.text(game["url"], M + 14, y, 440, "body", bold=True)
            e["href"] = game["url"]
            y += 14
        y = self.text(pass_label.upper(), M, y + 4, 200, "note", CYAN, bold=True)[0] + 6
        self.s.box(M, y, 230, 52, fill=PINK, rnd=.2)
        self.text(pass_value, M, y + 14, 230, "title", "white", "d", al="c")
        y = self.title(close_title, x=540, y=150, width=378, tier="statement") + 14
        y = self.text(close_line, 540, y, 378, "lead")[0] + 18
        y = self.text(link_label.upper(), 540, y, 378, "note", CYAN, bold=True)[0] + 2
        _, e = self.text(self.data["meta"]["shown"], 540, y, 378, "lead", bold=True)
        e["href"] = self.data["meta"]["link"]
        self.text(legal, M, 498, 876, "micro", MUTE)


def main():
    plan = json.loads((ROOT / "plan/deck.json").read_text(encoding="utf-8"))
    data = {**source(), "words": plan["words"], "meta": plan["meta"]}
    G.reset()
    slides = []
    for item in plan["slides"]:
        page = Page(data, item)
        getattr(page, item["layout"])()
        slides.append(page.s.done())
    if G.PROBLEMS:
        raise ValueError("\n".join(G.PROBLEMS))
    meta = {key: BRAND[key] for key in ("client", "campaign", "type")}
    meta["title"] = plan["meta"]["title"]
    style = {key: BRAND[key] for key in ("accentHex", "accent2Hex", "accentInkHex", "osd", "studio", "kit", "faces")}
    spec = dict(deck=meta, brand=style, slides=slides, pdfExport="DECK.pdf")
    output = json.dumps(spec, ensure_ascii=False, indent=2)
    assert not re.search(r"—| – | -- ", output)
    missing = sorted(set(re.findall(r"\[\[[^]]+\]\]", output)))
    print("Missing copy:", ", ".join(missing) or "none", flush=True)
    (DECK / "deck.spec.json").write_text(output + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
