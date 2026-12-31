#!/usr/bin/env python3
"""Generate PWA and iOS icons matching android/res/drawable/icon_fg.xml and icon_bg.xml."""
from pathlib import Path
import math
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "www" / "icons"

C_START = (0x12, 0x75, 0x60)  # #127560 (top-left)
C_END = (0x08, 0x42, 0x36)    # #084236 (bottom-right)
C_WHITE = (0xFF, 0xFF, 0xFF, 0xFF)
C_GOLD = (0xFF, 0xD5, 0x4A, 0xFF)

SVG_TMPL = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vx} {vy} {vw} {vh}" width="{size}" height="{size}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#127560"/>
      <stop offset="100%" stop-color="#084236"/>
    </linearGradient>
  </defs>
  <rect x="{vx}" y="{vy}" width="{vw}" height="{vh}" fill="url(#bg)"/>
  <path d="M35 34V74H75" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M41 38C46 57 56 65 74 66" fill="none" stroke="#FFD54A" stroke-width="4.5" stroke-linecap="round"/>
</svg>
"""


def make_gradient(size: int) -> Image.Image:
    """Create opaque diagonal gradient matching Android angle=315 (TL -> BR)."""
    img = Image.new("RGB", (size, size))
    px = img.load()
    denom = max(1, 2 * (size - 1))
    for y in range(size):
        for x in range(size):
            t = (x + y) / denom
            px[x, y] = (
                round(C_START[0] + (C_END[0] - C_START[0]) * t),
                round(C_START[1] + (C_END[1] - C_START[1]) * t),
                round(C_START[2] + (C_END[2] - C_START[2]) * t),
            )
    return img


def cubic_bezier(p0, p1, p2, p3, steps=240):
    pts = []
    for i in range(steps + 1):
        t = i / steps
        u = 1.0 - t
        x = u**3 * p0[0] + 3 * u**2 * t * p1[0] + 3 * u * t**2 * p2[0] + t**3 * p3[0]
        y = u**3 * p0[1] + 3 * u**2 * t * p1[1] + 3 * u * t**2 * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    return pts


def draw_round_polyline(draw: ImageDraw.ImageDraw, pts, width: float, color):
    r = width / 2.0
    for i in range(len(pts) - 1):
        x0, y0 = pts[i]
        x1, y1 = pts[i + 1]
        dx, dy = x1 - x0, y1 - y0
        dist = math.hypot(dx, dy)
        if dist == 0:
            continue
        nx, ny = -dy / dist * r, dx / dist * r
        draw.polygon(
            [(x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)],
            fill=color,
        )
    for cx, cy in pts:
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=color)


def render_icon(size: int, viewbox: tuple[float, float, float, float], scale: int = 4) -> Image.Image:
    vx, vy, vw, vh = viewbox
    hi = size * scale
    img = make_gradient(hi)
    overlay = Image.new("RGBA", (hi, hi), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    def map_pt(x: float, y: float) -> tuple[float, float]:
        return ((x - vx) / vw * hi, (y - vy) / vh * hi)

    px_unit = hi / vw

    # White axes: M 35 34 V 74 H 75, strokeWidth 4, round cap & join
    axes_pts = [map_pt(35, 34), map_pt(35, 74), map_pt(75, 74)]
    draw_round_polyline(draw, axes_pts, 4.0 * px_unit, C_WHITE)

    # Gold decay curve: M 41 38 C 46 57 56 65 74 66, strokeWidth 4.5, round cap
    raw_curve = cubic_bezier((41, 38), (46, 57), (56, 65), (74, 66), steps=240)
    curve_pts = [map_pt(x, y) for x, y in raw_curve]
    draw_round_polyline(draw, curve_pts, 4.5 * px_unit, C_GOLD)

    composited = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
    return composited.resize((size, size), Image.Resampling.LANCZOS)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    # Tight crop (14 14 80 80) for standard & Apple touch icons
    tight = (14, 14, 80, 80)
    full = (0, 0, 108, 108)

    (OUT / "icon.svg").write_text(
        SVG_TMPL.format(vx=14, vy=14, vw=80, vh=80, size=512), encoding="utf-8"
    )
    render_icon(180, tight).save(OUT / "apple-touch-icon.png", optimize=True)
    render_icon(192, tight).save(OUT / "icon-192.png", optimize=True)
    render_icon(512, tight).save(OUT / "icon-512.png", optimize=True)
    render_icon(512, full).save(OUT / "icon-maskable-512.png", optimize=True)
    print(f"Generated icons in {OUT}")


if __name__ == "__main__":
    main()
