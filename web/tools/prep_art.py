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
