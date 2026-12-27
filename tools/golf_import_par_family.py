"""Import the approved Par 4 and Par 5 PNGs from local Git objects with Pillow."""

import argparse
import io
import json
import os
from pathlib import Path
import subprocess

from PIL import Image

from golf_major_icons import CATALOG, LANCZOS, save_image


ROOT = Path(__file__).resolve().parents[1]
REVISION = "585d972bf0ba065acb48e564dd3bd343aa56967b"
THEMES = {
    "00-classic": "",
    "01-fresh-start": "Frost",
    "02-love-of-the-game": "Heart",
    "03-lucky-links": "Clover",
    "04-masters": "Masters",
    "05-pga-championship": "Pga",
    "06-us-open": "Us",
    "07-the-open": "Links",
    "08-endless-summer": "Summer",
    "09-club-championship": "Club",
    "10-spooky-links": "Spooky",
    "11-thanksgiving": "Harvest",
    "12-christmas": "Christmas",
}


def save_icon(name, image, data):
    if image.size != (1024, 1024) or image.mode != "RGB":
        raise ValueError(f"Expected an opaque 1024px RGB portrait for {name}")
    folder = CATALOG / f"{name}.appiconset"
    folder.mkdir(exist_ok=True)
    (folder / f"{name}.png").write_bytes(data)
    (folder / "Contents.json").write_text(json.dumps({
        "images": [{"filename": f"{name}.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"}],
        "info": {"author": "xcode", "version": 1}
    }, indent=2) + "\n")


def generate(*, icons_only=False):
    for folder, suffix in THEMES.items():
        for number in (4, 5):
            for kind, size in (("figure", (840, 900)), ("portrait", (384, 384))):
                if icons_only and kind != "portrait":
                    continue
                path = f"shared/artwork/par-family/{folder}/par{number}-{kind}.png"
                data = subprocess.check_output(
                    ["git", "--no-pager", "show", f"{REVISION}:{path}"],
                    cwd=ROOT, env={**os.environ, "GIT_NO_LAZY_FETCH": "1"},
                )
                with Image.open(io.BytesIO(data)) as image:
                    if image.format != "PNG" or image.width * size[1] != image.height * size[0]:
                        raise ValueError(f"Unexpected source format or proportions: {path}")
                    if kind == "portrait":
                        save_icon(f"Par{number}{suffix}Icon", image, data)
                    if not icons_only:
                        name = f"Par{number}{kind.title()}{suffix}"
                        save_image(name, image.resize(size, LANCZOS))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--icons-only", action="store_true", help="Leave the in-app figures and portraits unchanged.")
    generate(icons_only=parser.parse_args().icons_only)
