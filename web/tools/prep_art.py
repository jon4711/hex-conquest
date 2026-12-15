#!/usr/bin/env python3
"""Hex Conquest M1 art prep: cut tile backgrounds, normalize tokens, export web-optimized WebP."""
import sys, json
from pathlib import Path
from PIL import Image
sys.path.insert(0, "/workspace/monster-game/concept-art/tiles/_scripts")
from process_tiles import extract_icon_rgba

HC = Path("/workspace/hex-conquest/art")
KC = Path("/workspace/monster-game/concept-art/tiles")
OUT = Path("/workspace/hex-conquest/web/assets")
(OUT / "tiles").mkdir(parents=True, exist_ok=True)
(OUT / "heroes").mkdir(parents=True, exist_ok=True)
(OUT / "cards").mkdir(parents=True, exist_ok=True)

W = 420   # token base width in px on the exported canvas
CH = 520  # canvas height; token bottom aligned to bottom

tiles = {
    "forest": ("hc", HC / "tiles/forest.png"),
    "hills": ("hc", HC / "tiles/hills.png"),
    "river": ("hc", HC / "tiles/river.png"),
    "ruins": ("hc", HC / "tiles/ruins.png"),
    "fortress": ("hc", HC / "tiles/kings-fortress.png"),
    "plains": ("kc", KC / "plains/icon_full.png"),
    "mountain": ("kc", KC / "mountain/icon_full.png"),
    "desert": ("kc", KC / "desert/icon_full.png"),
    "swamp": ("kc", KC / "marsh/icon_full.png"),
}
meta = {}
for name, (src, path) in tiles.items():
    im = Image.open(path)
    rgba = extract_icon_rgba(im.convert("RGB")) if src == "hc" else im.convert("RGBA")
    a = rgba.split()[3].point(lambda v: 255 if v > 100 else 0)
    x0, y0, x1, y1 = a.getbbox()
    tok = rgba.crop((x0, y0, x1, y1))
    s = W / tok.width
    tok = tok.resize((W, round(tok.height * s)), Image.LANCZOS)
    canvas = Image.new("RGBA", (W, max(CH, tok.height)), (0, 0, 0, 0))
    canvas.alpha_composite(tok, (0, canvas.height - tok.height))
    canvas.save(OUT / "tiles" / f"{name}.webp", "WEBP", quality=82, method=6)
    meta[name] = {"w": canvas.width, "h": canvas.height, "tokH": tok.height}
    print(name, canvas.size, "token h", tok.height)

def card(src, dst, w=480):
    im = Image.open(src).convert("RGB")
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(dst, "WEBP", quality=80, method=6)

card(HC / "heroes/brynn-ashmantle.png", OUT / "heroes/brynn-ashmantle.webp")
card(HC / "cards/missions/the-hungry-goat.png", OUT / "cards/the-hungry-goat.webp")
json.dump(meta, open(OUT / "tiles/meta.json", "w"), indent=1)


# ---------------------------------------------------------------------------
# Milestone 3: building pieces (transparent 1024px PNGs -> web-sized WebP) and the tintable home-town flag.
# The home-town flag is split out of the art: the base piece has the flag erased, and the flag is saved as a
# separate grayscale "shade" layer (alpha = flag shape) that the game tints with the player's chosen colour at runtime.
import base64, io
import numpy as np
from PIL import ImageFilter

BLD_SRC = HC / "buildings"
BLD_OUT = OUT / "buildings"
BLD_OUT.mkdir(parents=True, exist_ok=True)
PIECES = ["home-town", "town", "campsite", "house", "boat", "bridge", "watchtower", "fortress", "mine", "lumber-camp", "unexplored", "soldiers"]
S_BLD = 0.4          # the 12 pieces were drawn at ~900px; 0.4 keeps them all at the same relative size (max ~360px)
FLAG_SCALE = 1.8     # the flag is enlarged so its colour reads from the couch
POLE = (510, 200)    # where the flag meets the pole in the 1024px source (the enlarge-from point)

def mask_dilate(m, px):
    im = Image.fromarray((m * 255).astype("uint8"))
    for _ in range(px): im = im.filter(ImageFilter.MaxFilter(3))
    return np.array(im) > 127

def mask_close(m, px):
    im = Image.fromarray((m * 255).astype("uint8"))
    for _ in range(px): im = im.filter(ImageFilter.MaxFilter(3))
    for _ in range(px): im = im.filter(ImageFilter.MinFilter(3))
    return np.array(im) > 127

def split_home_town():
    src = Image.open(BLD_SRC / "home-town.png").convert("RGBA")
    a = np.array(src).astype(int)
    Rc, Gc, Bc, Ac = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    ys, xs = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    reg = (ys >= 120) & (ys < 290) & (xs >= 495) & (xs < 745)
    cream = reg & (Ac > 0) & (Rc > Gc + 8) & (Gc > Bc + 25) & (Rc > 170)
    magenta = (Ac > 0) & (Gc < Rc * 0.75) & (Bc > Gc * 1.15)
    strip = magenta & (xs < 520) & (ys > 130) & (ys < 275)          # leftover chroma-key sliver between pole and flag
    sim = Image.fromarray((strip * 255).astype("uint8")).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    strip = np.array(sim) > 127                                      # opening: drops the 1-2px fringe lines, keeps the sliver
    flag = mask_close(cream | strip, 2)
    flag = mask_close(flag, 3)
    # base: erase the flag (slightly dilated so no cream fringe is left), desaturate stray magenta fringe (e.g. chimney smoke)
    erase = mask_dilate(flag, 2)
    base = a.copy()
    stray = magenta & ~erase
    grey = ((Rc + Gc + Bc) // 3)
    for ch in range(3): base[..., ch] = np.where(stray, grey, base[..., ch])
    base[..., 3] = np.where(erase | (stray & (xs < 525)), 0, base[..., 3])   # thin magenta fringe along the pole is removed; smoke is just greyed
    # flag layer: grey shade, alpha = soft flag shape (dilated 1px so it overlaps the erased area)
    L = 0.299 * Rc + 0.587 * Gc + 0.114 * Bc
    vals = L[cream]
    p5, p95 = np.percentile(vals, 5), np.percentile(vals, 95)
    shade = 0.62 + 0.38 * np.clip((L - p5) / (p95 - p5), 0, 1)
    shade = np.where(cream, shade, 0.6)
    # fill shade into the non-cream flag pixels (strip / closed holes) so edges stay smooth
    sh_img = Image.fromarray((shade * 255).astype("uint8"))
    alpha = Image.fromarray((mask_dilate(flag, 1) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(0.8))
    layer = Image.merge("RGBA", (sh_img, sh_img, sh_img, alpha))
    # enlarge the flag from the pole
    fs = FLAG_SCALE
    big = layer.resize((round(layer.width * fs), round(layer.height * fs)), Image.LANCZOS)
    ox, oy = round(POLE[0] - POLE[0] * fs), round(POLE[1] - POLE[1] * fs)
    canvas = Image.new("RGBA", layer.size, (0, 0, 0, 0))
    canvas.alpha_composite(big, (max(ox, 0), max(oy, 0)), (max(-ox, 0), max(-oy, 0)))
    return Image.fromarray(base.astype("uint8")), canvas

def crop_scale(im, box=None):
    a = im.split()[3].point(lambda v: 255 if v > 40 else 0)
    bb = a.getbbox() if box is None else box
    t = im.crop(bb)
    t = t.resize((round(t.width * S_BLD), round(t.height * S_BLD)), Image.LANCZOS)
    return t, bb

bmeta = {}
for name in PIECES:
    if name == "home-town":
        base, flag = split_home_town()
        ub = (Image.merge("L", [base.split()[3]]).point(lambda v: 255 if v > 40 else 0).getbbox())
        fb = flag.split()[3].point(lambda v: 255 if v > 40 else 0).getbbox()
        bb = (min(ub[0], fb[0]), min(ub[1], fb[1]), max(ub[2], fb[2]), max(ub[3], fb[3]))
        t, _ = crop_scale(base, bb)
        ft, _ = crop_scale(flag, bb)
        t.save(BLD_OUT / "home-town.webp", "WEBP", quality=86, method=6)
        buf = io.BytesIO(); ft.save(buf, "PNG", optimize=True)
        data = base64.b64encode(buf.getvalue()).decode()
        (OUT.parent / "js").mkdir(exist_ok=True)
        (OUT.parent / "js" / "flagdata.js").write_text(
            "/* generated by tools/prep_art.py: grayscale shade layer of the home-town flag (alpha = flag shape), tinted at runtime */\n"
            "window.HC_FLAG = { w: %d, h: %d, src: \"data:image/png;base64,%s\" };\n" % (ft.width, ft.height, data))
        ft.save("/tmp/home-town-flag-layer.png")
    else:
        t, bb = crop_scale(Image.open(BLD_SRC / (name + ".png")).convert("RGBA"))
        t.save(BLD_OUT / (name + ".webp"), "WEBP", quality=86, method=6)
    bmeta[name] = {"w": t.width, "h": t.height}
    print("building", name, t.size)
json.dump(bmeta, open(BLD_OUT / "meta.json", "w"), indent=1)



# ---------------------------------------------------------------------------
# Milestone 4: all 36 mission paintings, the three mission card frames, the mission card back, and the UI icons.
UI = HC / "ui"
(OUT / "icons").mkdir(parents=True, exist_ok=True)
for p in sorted((HC / "cards/missions").glob("*.png")):
    card(p, OUT / "cards" / (p.stem + ".webp"), w=600)
for tier in ["easy", "moderate", "hard"]:
    im = Image.open(UI / "frames" / ("mission-frame-%s.png" % tier)).convert("RGBA").resize((720, 1200), Image.LANCZOS)
    im.save(OUT / "cards" / ("frame-%s.webp" % tier), "WEBP", quality=90, method=6)
Image.open(UI / "backs/back-mission.png").convert("RGB").resize((720, 1200), Image.LANCZOS).save(OUT / "cards/back-mission.webp", "WEBP", quality=84, method=6)
for p in sorted((UI / "icons").glob("*.png")):
    im = Image.open(p).convert("RGBA"); im.thumbnail((96, 96), Image.LANCZOS)
    im.save(OUT / "icons" / (p.stem + ".webp"), "WEBP", quality=90, method=6)
print("M4 cards, frames, back and icons done")

