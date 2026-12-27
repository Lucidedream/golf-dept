"""Render Clubhouse's opaque alternate icons from the shared template emblems."""

import io
import subprocess

from PIL import Image

from golf_major_art import CATALOG, PRINTS, ROOT

ICONS = ROOT / "apps/ios/ScorecardApp/Resources/Assets.xcassets"
GOLD = ("#FFF2B8", "#D8A344", "#FFE396")
SILVER = ("#FFFFFF", "#A6BDD2", "#F6FBFF")
# Background, keyline, and metal for the monochrome trophies.
COLORS = {
    "Pga": ("#092443", "#DBB25D", GOLD),
    "Us": ("#091C38", "#E33B47", SILVER),
    "Links": ("#003C69", "#FFE334", SILVER),
}


def icon_svg(prefix, emblem):
    if prefix == "Masters":
        return f"""<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 120 120">
          <rect width="120" height="120" fill="#005438"/>
          <g transform="translate(12 12)">{emblem}</g>
        </svg>"""

    background, line, (light, shade, edge) = COLORS[prefix]
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 144 144">
      <defs>
        <linearGradient id="metal" gradientUnits="userSpaceOnUse" x1="10" x2="82" y2="28">
          <stop stop-color="{edge}"/><stop offset=".35" stop-color="{light}"/>
          <stop offset=".7" stop-color="{shade}"/><stop offset="1" stop-color="{edge}"/>
        </linearGradient>
      </defs>
      <rect width="144" height="144" fill="{background}"/>
      <circle cx="72" cy="72" r="59" fill="none" stroke="{line}" stroke-width="2"/>
      <circle cx="72" cy="72" r="55" fill="none" stroke="{line}" stroke-width=".6"/>
      <g transform="translate(24 24)" fill="url(#metal)">{emblem}</g>
    </svg>"""


def render(prefix, symbol):
    emblem = (CATALOG / f"{symbol}.imageset/{symbol}.svg").read_text()
    svg = icon_svg(prefix, emblem)
    png = subprocess.check_output(["rsvg-convert"], input=svg.encode())
    icon = Image.open(io.BytesIO(png)).convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS)
    icon.save(ICONS / f"{prefix}Icon.appiconset/{prefix}Icon.png")


if __name__ == "__main__":
    for prefix, symbol, *_ in PRINTS:
        render(prefix, symbol)
