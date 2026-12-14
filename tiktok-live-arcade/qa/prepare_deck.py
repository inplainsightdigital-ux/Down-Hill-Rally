"""Stage the link's own pictures and the Area 51 intro film for the deck."""
import shutil
import sys

from PIL import Image

from shoot_deck import ROOT, SHOTS, shoot

sys.path.insert(0, str(ROOT.parents[1] / "tools"))
import slides_animate

DECK = ROOT / "deck"
MEDIA = ROOT / "link/media"
CUT = ["s-cart", "g-rose", "g-doughnut", "g-galaxy", "g-cow", "g-gulls",
       *[f"s-esc-{n}" for n in "tourist intern saucer squirrel chupacabra agent bigfoot cow inflatable truck mothman".split()],
       *[f"s-tw-{t}{n}" for t in ("laser", "gun", "mortar") for n in (1, 2, 3)],
       "s-shop1", "s-shop2", "s-shop3"]
FLAT = ["cbt-card", "a51-cover", "cbt-run", "cbt-run2", "cbt-vote", "a51-play-1",
        "a51-comic1", "a51-comic2", "a51-comic3", "a51-comic4"]


def stage_stills():
    out = DECK / "assets/m"
    out.mkdir(parents=True, exist_ok=True)
    for name in CUT + FLAT:
        with Image.open(MEDIA / f"{name}.webp") as art:
            has_alpha = art.mode in ("RGBA", "LA") or "transparency" in art.info
            if has_alpha and name in CUT:
                art.convert("RGBA").save(out / f"{name}.png", optimize=True)
            else:
                art.convert("RGB").save(out / f"{name}.jpg", quality=93, subsampling=0)
    shutil.copyfile(MEDIA / "arlab-logo-white.png", DECK / "assets/arlab-logo.png")


def stage_film():
    film = SHOTS
    film.mkdir(parents=True, exist_ok=True)
    movie, gif = film / "a51-intro.mp4", film / "a51-intro.gif"
    shutil.copyfile(MEDIA / "a51-intro.mp4", movie)
    with Image.open(MEDIA / "a51-poster.webp") as poster:
        poster.convert("RGB").save(film / "a51-intro.jpg", quality=94, subsampling=0)
    if not gif.exists() or gif.stat().st_mtime < movie.stat().st_mtime:
        assert slides_animate.gifsicle()
        with Image.open(film / "a51-intro.jpg") as poster:
            width = min(1280, poster.width)
        slides_animate.hq_gif(["-i", str(movie)], gif, "fps=15", width)
    with Image.open(gif) as animation:
        assert animation.n_frames > 30 and animation.info.get("loop") == 0, animation.info
        print("gif", animation.size, animation.n_frames, gif.stat().st_size // 1024, "KB")


def prepare():
    if not (SHOTS / "intro.jpg").exists():
        shoot()
    stage_stills()
    stage_film()


if __name__ == "__main__":
    prepare()
