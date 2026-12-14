# -*- coding: utf-8 -*-
"""
embed_fonts.py  .  theARlab PITCH DECK TEMPLATE

Embed the brand fonts into the editable pptx so body copy renders correctly on a
client machine that does not have them installed. It post-processes the .pptx zip:
adds the font parts, content-type, relationships and <p:embeddedFontLst>, and keeps
core properties (so the build hash in keywords survives).

Font policy:
  The four house faces all ship inside the file. Boldonse (display), Space Grotesk
    (body), Poppins (micro copy) and Space Mono (osd) are OFL Google Fonts whose fsType is 0,
    meaning installable embedding, so embedding them is both legal and the point:
    a client with none of them installed still opens the deck and sees it set right.
    Space Mono ships one cut too, so it fills the regular slot only.
    Boldonse has ONE cut, so it fills the regular slot only; make_pptx_editable.py
    drops the bold flag on Boldonse runs for the same reason.
  Gilroy is OpenType/CFF (.otf) and its embedding is licensed, so it is embedded
    ONLY with -gilroy AND only if a TrueType cut (Gilroy-*.ttf) is staged. It is no
    longer part of the house set; the flag survives for archived decks.

WHAT THIS ACTUALLY WRITES, and the open question on it:
  Each ppt/fonts/fontN.fntdata part here is the RAW TrueType file, sfnt header and all
  (00 01 00 00 ...). Every other producer writes Embedded OpenType instead: unzip a deck
  exported from Google Slides and its .fntdata start with the EOT header (EOTSize,
  FontDataSize, 02 00 02 00, flags) rather than an sfnt version, and PowerPoint's own
  "embed fonts in the file" does the same. Measured 2026-09-02 on a machine with none of
  the three faces installed: PowerPoint COM rendered BOTH this deck AND a Google Slides
  export with EOT-embedded Boldonse in a substitute face, so on that machine PowerPoint's
  slide EXPORT path ignores embedded fonts whatever format they are in, and the raw-TTF
  question could not be settled either way from the render. Treat "it renders on a machine
  without the fonts" as unproven until it is tested by opening the file in the PowerPoint
  UI, and stage the fonts with the deck when it matters.

Run AFTER make_pptx_editable.py, on the same output file. Partial embedding is
recorded, never fatal, so the build gate is not blocked by a missing licensed cut.

Requires: lxml.
Run:
  py embed_fonts.py                          # the house set (template default file)
  py embed_fonts.py "<path>/DECK (EDITABLE).pptx"
  py embed_fonts.py <pptx> -gilroy          # also embed Gilroy if a TTF cut exists
  py embed_fonts.py <pptx> -spec <spec>     # also embed the spec's own brand.osd face

A deck that swaps the OSD face (brand.osd in deck.spec.json, which make_pptx_editable.py
reads at build time) would otherwise ship every stamp and counter in a face this file has
never heard of, and the client's machine would substitute it. The spec beside the pptx is
read automatically, so the swapped face travels with the deck without a flag. brand.faces
(display, arabic, body, micro; 21 Oct 2026) travels the same way.
"""
import json
import os
import sys
import zipfile
from pathlib import Path
from lxml import etree

DECK = Path(__file__).resolve().parent
FONTS = DECK / "assets" / "fonts"

P = "http://schemas.openxmlformats.org/presentationml/2006/main"
R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
CT = "http://schemas.openxmlformats.org/package/2006/content-types"
PR = "http://schemas.openxmlformats.org/package/2006/relationships"

# typeface -> [(slot, filename)]. Files are resolved under assets/fonts/, and the
# typeface strings MUST match make_pptx_editable.py's DISPLAY / BODY / MICRO / OSD exactly,
# because PowerPoint matches an embedded font to a run by that name and nothing else. A deck
# that swaps the OSD face with brand.osd stages its file here and adds it to this list.
HOUSE = [
    ("Boldonse",      [("regular", "Boldonse-Regular.ttf")]),                 # display
    ("Space Grotesk", [("regular", "SpaceGrotesk-Regular.ttf"),               # body
                       ("bold",    "SpaceGrotesk-Bold.ttf")]),
    ("Poppins",       [("regular", "Poppins-Regular.ttf"),                    # micro copy
                       ("bold",    "Poppins-Bold.ttf")]),
    ("Space Mono",    [("regular", "SpaceMono-Regular.ttf")]),                # osd
]
# Kept for the -gilroy flag path; not part of the house set.
GILROY = ("Gilroy", [("regular", "Gilroy-Light.ttf"), ("bold", "Gilroy-ExtraBold.ttf")])


def ser(el):
    return etree.tostring(el, xml_declaration=True, encoding="UTF-8", standalone=True)


def resolve_faces(want_gilroy):
    """Return [(typeface, [(slot, path)])] for faces whose files actually exist."""
    faces = []
    for typeface, slots in (HOUSE + [GILROY] if want_gilroy else list(HOUSE)):
        present = [(slot, FONTS / fn) for slot, fn in slots if (FONTS / fn).exists()]
        if present:
            faces.append((typeface, present))
        else:
            print(f"  ! {typeface}: no embeddable TTF staged; it will substitute on the client")
    return faces


def spec_osd_face(pptx, explicit=None):
    """The deck's OWN osd face, when its spec swapped it. (typeface, [(slot, path)]) or None.

    make_pptx_editable.py takes brand.osd.family / brand.osd.file straight from the spec, so a
    project can ship a face that is nowhere in HOUSE below. Read the same two fields rather
    than a second list that has to be kept in step with the first. The path is resolved the
    way the builder resolves it (relative to the deck folder), with the spec's own folder and
    assets/fonts/ tried too, because a spec is not always beside its pptx."""
    p = Path(explicit) if explicit else (Path(pptx).parent / "deck.spec.json")
    if not p.exists():
        return None
    try:
        osd = ((json.loads(p.read_text(encoding="utf-8")).get("brand") or {}).get("osd")) or {}
    except Exception as e:
        print(f"  ! {p.name} could not be read for brand.osd ({type(e).__name__}); house set only")
        return None
    fam, rel = osd.get("family"), osd.get("file")
    if not fam or any(fam == tf for tf, _ in HOUSE):
        return None          # no swap, or the swap landed on a face already in the house set
    for base in (p.parent, Path(pptx).parent, DECK, FONTS):
        f = (base / rel) if rel else None
        if f is not None and f.exists():
            return (fam, [("regular", f)])
    print(f"  ! brand.osd.family {fam!r}: {rel or 'no brand.osd.file'} not found; it will substitute")
    return None


def spec_brand_faces(pptx, explicit=None):
    """The deck's OWN brand faces (brand.faces in the spec: display, arabic, body, micro), as
    [(typeface, [(slot, path)])], for every family the house set does not already embed.

    make_pptx_editable.py's apply_faces() names these families on the runs, so the same two fields
    are read here (family; file, and bold for a face with a bold cut). A spec with no faces returns
    [] and the file embeds exactly the house set it always did."""
    p = Path(explicit) if explicit else (Path(pptx).parent / "deck.spec.json")
    if not p.exists():
        return []
    try:
        faces = ((json.loads(p.read_text(encoding="utf-8")).get("brand") or {}).get("faces")) or {}
    except Exception as e:
        print(f"  ! {p.name} could not be read for brand.faces ({type(e).__name__}); house set only")
        return []
    out, seen = [], {tf for tf, _ in HOUSE}
    for role in ("display", "arabic", "body", "micro"):
        fc = faces.get(role) if isinstance(faces, dict) else None
        if not isinstance(fc, dict) or not fc.get("family") or fc["family"] in seen:
            continue
        slots = []
        for slot, rel in (("regular", fc.get("file")), ("bold", None if fc.get("singleWeight") else fc.get("bold"))):
            if not rel:
                continue
            f = next((b / rel for b in (p.parent, Path(pptx).parent, DECK, FONTS) if (b / rel).exists()), None)
            if f is None:
                print(f"  ! brand.faces.{role} {fc['family']!r}: {rel} not found; it will substitute")
                continue
            slots.append((slot, f))
        if slots:
            out.append((fc["family"], slots))
            seen.add(fc["family"])
    return out


def main():
    pptx = None
    want_gilroy = "--gilroy" in sys.argv
    spec_arg = None
    argv = sys.argv[1:]
    for i, a in enumerate(argv):
        if a == "--spec" and i + 1 < len(argv):
            spec_arg = argv[i + 1]
    for a in argv:
        if not a.startswith("--") and a.lower().endswith(".pptx"):
            pptx = Path(a)
    if pptx is None:
        pptx = DECK / "DECK (EDITABLE).pptx"
    pptx = pptx.resolve()
    if not pptx.exists():
        print(f"x pptx not found: {pptx}. Run make_pptx_editable.py first.")
        sys.exit(0)   # non-fatal: embedding is best-effort

    faces = resolve_faces(want_gilroy)
    osd = spec_osd_face(pptx, spec_arg)
    brand_faces = spec_brand_faces(pptx, spec_arg)
    if osd and all(face[0] != osd[0] for face in brand_faces):
        faces.append(osd)
    # brand.faces (the genz kit's Lilita One / Lalezar / Tajawal, or any client's own): embedded
    # beside the house set, the same way the Rani deck embedded its three faces
    faces += brand_faces
    # flatten to font parts
    parts = []   # (partname, path, typeface, slot)
    for typeface, slots in faces:
        for slot, path in slots:
            idx = len(parts) + 1
            parts.append((f"font{idx}.fntdata", path, typeface, slot))
    if not parts:
        print("  ! nothing to embed; leaving pptx unchanged")
        sys.exit(0)
    rid = {pn: f"rId9{i:02d}" for i, (pn, *_ ) in enumerate(parts, 1)}

    with zipfile.ZipFile(pptx) as z:
        data = {n: z.read(n) for n in z.namelist()}

    ctx = etree.fromstring(data["[Content_Types].xml"])
    if not any(d.get("Extension") == "fntdata" for d in ctx.findall(f"{{{CT}}}Default")):
        d = etree.SubElement(ctx, f"{{{CT}}}Default")
        d.set("Extension", "fntdata")
        d.set("ContentType", "application/x-fontdata")
    data["[Content_Types].xml"] = ser(ctx)

    rels = etree.fromstring(data["ppt/_rels/presentation.xml.rels"])
    for pn, *_ in parts:
        rel = etree.SubElement(rels, f"{{{PR}}}Relationship")
        rel.set("Id", rid[pn])
        rel.set("Type", R + "/font")
        rel.set("Target", "fonts/" + pn)
    data["ppt/_rels/presentation.xml.rels"] = ser(rels)

    px = etree.fromstring(data["ppt/presentation.xml"])
    px.set("embedTrueTypeFonts", "1")
    px.set("saveSubsetFonts", "0")
    efl = etree.Element(f"{{{P}}}embeddedFontLst")
    by_face = {}
    for pn, _path, typeface, slot in parts:
        by_face.setdefault(typeface, []).append((slot, rid[pn]))
    for typeface, slots in by_face.items():
        ef = etree.SubElement(efl, f"{{{P}}}embeddedFont")
        f = etree.SubElement(ef, f"{{{P}}}font")
        f.set("typeface", typeface)
        for slot, r in slots:
            s = etree.SubElement(ef, f"{{{P}}}{slot}")
            s.set(f"{{{R}}}id", r)
    notes = px.find(f"{{{P}}}notesSz")
    notes.addnext(efl)
    data["ppt/presentation.xml"] = ser(px)

    for pn, path, *_ in parts:
        data[f"ppt/fonts/{pn}"] = path.read_bytes()

    tmp = str(pptx) + ".tmp"
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as z:
        for name, blob in data.items():
            z.writestr(name, blob)
    os.replace(tmp, pptx)
    mb = pptx.stat().st_size / 1_048_576
    embedded = ", ".join(f"{tf} ({len(sl)})" for tf, sl in by_face.items())
    print(f"Embedded {embedded} -> {pptx.name} ({mb:.1f} MB)")


if __name__ == "__main__":
    main()
