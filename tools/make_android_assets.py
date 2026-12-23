#!/usr/bin/env python3
"""Generate Android launcher icons + Play listing art and sync the PWA into the wrapper's assets.

Run from the playduel folder:  python3 tools/make_android_assets.py
- mipmap-{mdpi..xxxhdpi}/ic_launcher.png, ic_launcher_round.png, ic_launcher_foreground.png
- fastlane/metadata/android/en-US/images/icon.png + featureGraphic.png
- copies index.html, game.html, manifest.webmanifest, sw.js, css/, js/, icons/ into
  android/app/src/main/assets/www/
"""
import os
import shutil
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_icons as mi  # noqa: E402  (reuse gradient / glyph drawing)

ROOT = os.path.dirname(HERE)
ANDROID = os.path.join(ROOT, "android")
RES = os.path.join(ANDROID, "app", "src", "main", "res")
WWW = os.path.join(ANDROID, "app", "src", "main", "assets", "www")
FASTLANE_IMG = os.path.join(ANDROID, "fastlane", "metadata", "android", "en-US", "images")

DENSITIES = {"mdpi": 1.0, "hdpi": 1.5, "xhdpi": 2.0, "xxhdpi": 3.0, "xxxhdpi": 4.0}
C1 = (106, 92, 255)
C2 = (255, 92, 138)

FONT_BOLD = "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf"
FONT_FALLBACK = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"


def circle_mask(n):
    m = Image.new("L", (n, n), 0)
    ImageDraw.Draw(m).ellipse([0, 0, n - 1, n - 1], fill=255)
    return m


def masked_icon(n, mask_fn, glyph_scale):
    N = n * mi.SS
    base = mi.gradient(N)
    layer = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    layer.paste(base, (0, 0), mask_fn(N))
    gs = glyph_scale * N
    x0 = (N - gs) / 2
    y0 = (N - gs) / 2
    mi.draw_glyph(layer, None, (x0, y0, x0 + gs, y0 + gs))
    return layer.resize((n, n), Image.LANCZOS)


def foreground_icon(n):
    N = n * mi.SS
    layer = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    gs = 0.50 * N  # stays inside the 66/108 adaptive safe zone
    x0 = (N - gs) / 2
    y0 = (N - gs) / 2
    mi.draw_glyph(layer, None, (x0, y0, x0 + gs, y0 + gs))
    return layer.resize((n, n), Image.LANCZOS)


def load_font(size):
    for path in (FONT_BOLD, FONT_FALLBACK):
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


def make_feature_graphic(path):
    W, H = 1024, 500
    SS = 2
    w, h = W * SS, H * SS
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        for x in range(w):
            t = (x / w) * 0.75 + (y / h) * 0.25
            px[x, y] = (
                int(C1[0] + (C2[0] - C1[0]) * t),
                int(C1[1] + (C2[1] - C1[1]) * t),
                int(C1[2] + (C2[2] - C1[2]) * t),
            )
    d = ImageDraw.Draw(img, "RGBA")
    # soft decorative circles
    for cx, cy, r in [(120, 420, 150), (930, 90, 190), (820, 430, 90), (300, 60, 70)]:
        d.ellipse([SS * (cx - r), SS * (cy - r), SS * (cx + r), SS * (cy + r)], fill=(255, 255, 255, 26))
    # glyph tile on the left
    tile = 300 * SS
    glyph = masked_icon(tile, mi.rounded_mask, 0.66)
    tile_img = Image.new("RGBA", (tile, tile), (255, 255, 255, 0))
    tile_img.paste(glyph, (0, 0), glyph)
    # white backing card behind the tile so the glyph reads on the gradient
    card = Image.new("RGBA", (tile + 28 * SS, tile + 28 * SS), (0, 0, 0, 0))
    ImageDraw.Draw(card).rounded_rectangle([0, 0, card.size[0] - 1, card.size[1] - 1], radius=70 * SS, fill=(255, 255, 255, 235))
    card.alpha_composite(tile_img, (14 * SS, 14 * SS))
    img.paste(card, (78 * SS, (h - card.size[1]) // 2), card)
    # wordmark + subtitles, auto-fitted to the space right of the tile
    d = ImageDraw.Draw(img, "RGBA")
    tx, maxw = 450 * SS, 535 * SS

    def fit(text, size, min_size):
        f = load_font(size)
        while size > min_size and d.textlength(text, font=f) > maxw:
            size -= 2 * SS
            f = load_font(size)
        return f

    f1 = fit("PlayDuel", 128 * SS, 60 * SS)
    d.text((tx, 148 * SS), "PlayDuel", font=f1, fill=(255, 255, 255, 255))
    for text, y, col in [
        ("7 messenger-style mini-games", 304 * SS, (255, 255, 255, 235)),
        ("Pass & play / vs Computer / Link play", 360 * SS, (255, 235, 170, 240)),
    ]:
        f2 = fit(text, 38 * SS, 20 * SS)
        d.text((tx + 6 * SS, y), text, font=f2, fill=col)
    out = img.resize((W, H), Image.LANCZOS)
    out.save(path, "PNG")


def sync_www():
    if os.path.isdir(WWW):
        shutil.rmtree(WWW)
    os.makedirs(WWW)
    for name in ("index.html", "game.html", "manifest.webmanifest", "sw.js"):
        shutil.copy2(os.path.join(ROOT, name), os.path.join(WWW, name))
    for folder in ("css", "js", "icons"):
        shutil.copytree(os.path.join(ROOT, folder), os.path.join(WWW, folder))
    # drop files the packaged app never loads
    for junk in ("icons/play-icon-512.png",):
        p = os.path.join(WWW, junk)
        if os.path.exists(p):
            os.remove(p)
    n = sum(len(files) for _, _, files in os.walk(WWW))
    print("synced %d files into %s" % (n, os.path.relpath(WWW, ROOT)))


def main():
    for dens, k in DENSITIES.items():
        out = os.path.join(RES, "mipmap-" + dens)
        os.makedirs(out, exist_ok=True)
        masked_icon(int(48 * k), mi.rounded_mask, 0.66).save(os.path.join(out, "ic_launcher.png"))
        masked_icon(int(48 * k), circle_mask, 0.60).save(os.path.join(out, "ic_launcher_round.png"))
        foreground_icon(int(108 * k)).save(os.path.join(out, "ic_launcher_foreground.png"))
    print("mipmaps written for", ", ".join(DENSITIES))

    os.makedirs(FASTLANE_IMG, exist_ok=True)
    shutil.copy2(os.path.join(ROOT, "icons", "play-icon-512.png"), os.path.join(FASTLANE_IMG, "icon.png"))
    make_feature_graphic(os.path.join(FASTLANE_IMG, "featureGraphic.png"))
    print("fastlane images written to", os.path.relpath(FASTLANE_IMG, ROOT))

    sync_www()


if __name__ == "__main__":
    main()
