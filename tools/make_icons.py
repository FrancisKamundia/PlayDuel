#!/usr/bin/env python3
"""Rebuild PlayDuel raster icons from code (PIL only). Run: python3 tools/make_icons.py"""
import os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "icons")
os.makedirs(OUT, exist_ok=True)

C1 = (106, 92, 255)   # #6a5cff
C2 = (255, 92, 138)   # #ff5c8a
SS = 4                # supersample factor


def gradient(n):
    small = Image.new("RGB", (64, 64))
    px = small.load()
    for y in range(64):
        for x in range(64):
            t = (x + y) / 126.0
            px[x, y] = (
                int(C1[0] + (C2[0] - C1[0]) * t),
                int(C1[1] + (C2[1] - C1[1]) * t),
                int(C1[2] + (C2[2] - C1[2]) * t),
            )
    return small.resize((n, n), Image.BICUBIC)


def draw_glyph(img, g, box):
    """Draw the white bubble + play mark inside box=(x0,y0,x1,y1) in pixel coords of img."""
    d = ImageDraw.Draw(img)
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0

    def P(px, py):
        return (x0 + px * w, y0 + py * h)

    # bubble body
    bx0, by0, bx1, by1 = 0.10, 0.12, 0.90, 0.76
    rad = 0.20 * w
    body = [P(bx0, by0), P(bx1, by1)]
    d.rounded_rectangle(body, radius=rad, fill=(255, 255, 255, 255))
    # tail (bottom-left), drawn as triangle and merged with rounded rect
    d.polygon([P(0.24, 0.68), P(0.24, 0.94), P(0.47, 0.72)], fill=(255, 255, 255, 255))
    # play triangle cut in gradient colour
    col = (122, 86, 232, 255)
    d.polygon([P(0.40, 0.27), P(0.40, 0.61), P(0.68, 0.44)], fill=col)
    # sparkle dot
    cx, cy = P(0.84, 0.86)
    r = 0.055 * w
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 209, 102, 255))


def rounded_mask(n, radius_frac=0.225):
    m = Image.new("L", (n, n), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, n - 1, n - 1], radius=int(n * radius_frac), fill=255)
    return m


def make_icon(n, rounded=True, glyph_scale=0.66, transparent=True):
    N = n * SS
    base = gradient(N)
    if rounded:
        mask = rounded_mask(N)
    else:
        mask = Image.new("L", (N, N), 255)
    layer = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    layer.paste(base, (0, 0), mask)
    gs = glyph_scale * N
    x0 = (N - gs) / 2
    y0 = (N - gs) / 2
    draw_glyph(layer, None, (x0, y0, x0 + gs, y0 + gs))
    # re-apply the rounded mask so the glyph respects corners (glyph is inside anyway)
    img = layer.resize((n, n), Image.LANCZOS)
    if not transparent:
        bg = Image.new("RGB", (n, n), (106, 92, 255))
        bg.paste(img, (0, 0), img)
        return bg
    return img


def main():
    make_icon(64, rounded=True).save(os.path.join(OUT, "favicon.png"))
    make_icon(180, rounded=False, transparent=False).save(os.path.join(OUT, "apple-touch-icon.png"))
    make_icon(192, rounded=True).save(os.path.join(OUT, "icon-192.png"))
    make_icon(512, rounded=True).save(os.path.join(OUT, "icon-512.png"))
    # maskable: full-bleed gradient, glyph within the 80% safe zone
    make_icon(512, rounded=False, glyph_scale=0.60, transparent=False).save(os.path.join(OUT, "icon-maskable-512.png"))
    # play-store icon
    make_icon(512, rounded=False, glyph_scale=0.68, transparent=False).save(os.path.join(OUT, "play-icon-512.png"))
    print("icons written to", OUT)


if __name__ == "__main__":
    main()
