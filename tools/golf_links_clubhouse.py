"""iOS-only west elevation for the St Andrews print. See apps/ios/README.md."""

import io
import json
import random
import subprocess

from PIL import Image, ImageChops


def clubhouse():
    # Original vector drawing in the LinksPoster coordinate system. The outline
    # beneath the new roof restores only the sky hidden by the earlier building.
    sky, slate, blue = "#9CB7C2", "#112E43", "#335165"
    stone, shade, trim, light = "#C4A474", "#866344", "#FCE8B6", "#E0C693"
    parts = []

    def path(d, fill):
        parts.append(f'<path d="{d}" fill="{fill}"/>')

    def rect(x, y, w, h, fill):
        parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}"/>')

    def window(x, y, w, h, transom=False):
        rect(x-2, y-2, w+4, h+4, trim)
        rect(x, y, w, h, slate)
        if transom:
            rect(x, y+h*.31, w, 2, light)

    path("M812 190L833 142V126H852V142H904L920 162H922V137H945V154H1127"
         "L1142 117V102H1161V117H1238L1257 150V144H1275V160H1354L1380 208V270H812Z", sky)
    rect(1012.5, 104, 3, 62, slate)
    # West wing with a pair of glazed roof lanterns behind the parapet.
    path("M816 188H1078V311L816 316Z", stone)
    rect(816, 192, 12, 123, shade)
    rect(818, 234, 258, 4, light)
    for x in (867, 1001):
        rect(x-5, 105, 10, 26, slate)
        path(f"M{x-59} 148l59 -32l58 32Z", slate)
        path(f"M{x-59} 148l59 -32l-26 32Z", blue)
        rect(x-46, 148, 88, 34, shade)
        for i in range(5):
            window(x-42+i*17, 153, 13, 20)
    for x, y in [(935,125), (1050,114), (1192,110), (1308,133), (1350,142)]:
        rect(x, y, 12, 66, shade)
        rect(x-3, y+5, 18, 6, slate)
    rect(816, 176, 257, 13, shade)
    for x in range(818, 1066, 10):
        rect(x, 177, 5, 10, light)
    rect(810, 186, 250, 5, trim)
    for center in (884, 1004):
        for y, h in [(203, 26), (260, 40)]:
            for dx in (-18, 0, 18):
                window(center+dx-7, y, 14, h, True)
            rect(center-31, y+h+2, 62, 4, light)
    # Receding entrance elevation and the advanced clock tower.
    path("M1162 185H1373V309L1162 311Z", stone)
    path("M1186 185L1225 160H1346L1379 189Z", slate)
    rect(1190, 185, 184, 5, trim)
    for x in (1216, 1339):
        for y in (203, 259):
            window(x-14, y, 13, 33, True)
            window(x+4, y, 13, 33, True)
    rect(1247, 183, 70, 126, light)
    rect(1305, 183, 12, 126, shade)
    path("M1236 185L1278 151L1327 185Z", slate)
    path("M1247 182L1278 159L1307 182Z", stone)
    rect(1244, 184, 77, 5, trim)
    parts.append(f'<circle cx="1277" cy="212" r="15" fill="{slate}" stroke="{trim}" stroke-width="3"/>')
    parts.append(f'<path d="M1277 201V212L1286 216" fill="none" stroke="{trim}" stroke-width="3"/>')
    rect(1246, 235, 72, 5, trim)
    window(1265, 260, 23, 43)
    # Pediment, lunette and covered balcony over the seven-light canted bay.
    path("M1042 190L1122 123L1209 190Z", slate)
    path("M1056 184L1122 136L1192 184Z", stone)
    path("M1098 176A24 23 0 0 1 1146 176Z", slate)
    rect(1093, 175, 58, 4, trim)
    for x in (1113, 1129):
        rect(x, 155, 3, 21, trim)
    rect(1054, 187, 142, 44, blue)
    rect(1046, 186, 156, 5, trim)
    for x in (1057,1076,1095,1114,1133,1152,1171,1190):
        rect(x-2, 190, 4, 37, slate)
        rect(x-4, 217, 8, 12, light)
    rect(1055, 212, 142, 3, slate)
    path("M1048 224H1200V306L1175 313H1074L1048 306Z", trim)
    path("M1048 224L1074 231V313L1048 306Z", shade)
    path("M1175 231L1200 224V306L1175 313Z", stone)
    path("M1048 222L1074 229H1175L1200 222V226L1175 233H1074L1048 226Z", light)
    for x in (1077,1097,1117,1137,1157):
        window(x, 246, 15, 58, True)
    for x, slope in [(1053, 5), (1179, -5)]:
        top = 243 if slope > 0 else 247
        path(f"M{x} {top}l16 {slope}v55l-16 {-slope}Z", slate)
        path(f"M{x} {top+17}l16 {slope}v2l-16 {-slope}Z", stone)
    path("M809 309L1377 304V309L809 316Z", shade)
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="800 100 590 216">{"".join(parts)}</svg>'
    png = subprocess.check_output(["rsvg-convert", "--zoom=3"], input=svg.encode())
    art = Image.open(io.BytesIO(png)).convert("RGBA").resize((590, 216), Image.Resampling.LANCZOS)
    noise = Image.frombytes("L", art.size, random.Random(1854).randbytes(590*216))
    grain = noise.point(lambda n: 128 + (n-128)*.12).convert("RGB")
    result = ImageChops.add(art.convert("RGB"), grain, offset=-128)
    result.putalpha(art.getchannel("A"))
    return result


def save(catalog):
    dest = catalog / "LinksClubhouse.imageset"
    dest.mkdir(exist_ok=True)
    clubhouse().save(dest/"LinksClubhouse.png", optimize=True)
    (dest/"Contents.json").write_text(json.dumps({
        "images": [{"filename": "LinksClubhouse.png", "idiom": "universal"}],
        "info": {"author": "xcode", "version": 1}
    }, indent=2)+"\n")
