"""Seasonal Par wardrobe. Run `python3 tools/golf_almanac_par.py` with Pillow
and rsvg-convert. The separate golf_almanac_posters.py prints the landscapes.
"""

import io
import json
import subprocess

from PIL import Image, ImageChops

from golf_major_icons import CATALOG, LANCZOS, PAPER, SIZE, inks, region, save_image


# Home-screen paper, outline, cap, peak, secondary ink.
KITS = {
    "Frost": ("#B4D7EA", "#102C4B", "#FBF8EF", "#254C71", "#B5D4E5"),
    "Heart": ("#F6B9BF", "#5F1731", "#AD3252", "#F08C9E", "#FFE2AE"),
    "Clover": ("#F6DC90", "#073F30", "#008255", "#09593D", "#F6BC40"),
    "Summer": ("#FFDF6C", "#063F4A", "#FF7553", "#04B7AC", "#FFD349"),
    "Club": ("#DDC288", "#102F24", "#743032", "#246045", "#EAB95E"),
    "Spooky": ("#B7A2D7", "#261C34", "#FE852E", "#633C85", "#FFD388"),
    "Harvest": ("#FFD192", "#49261F", "#DB602F", "#873C23", "#F9B647"),
    "Christmas": ("#C1E0CE", "#113E32", "#CE303A", "#FBF6DD", "#F7C454"),
}

TOP = 180
IVORY = "#FFF5DD"


def paint(paths, ink):
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -{TOP} {SIZE[0]} {SIZE[1]+TOP}">
      <g stroke="{ink}" stroke-linejoin="round" stroke-linecap="round" stroke-width="15">{paths}</g>
    </svg>"""
    data = subprocess.check_output(["rsvg-convert", "--zoom=2"], input=svg.encode())
    return Image.open(io.BytesIO(data)).convert("RGBA").resize((SIZE[0], SIZE[1]+TOP), LANCZOS)


def path(color, d, stroke=None, width=12):
    outline = f'stroke="{stroke}"' if stroke else ""
    return f'<path fill="{color}" {outline} stroke-width="{width}" d="{d}"/>'


def line(color, d, width=12):
    return path("none", d, color, width)


def badge(d, x, y, size, fill):
    return f'<path transform="translate({x} {y}) scale({size})" fill="{fill}" stroke="none" d="{d}"/>'


HEART = "M0 32 C-11 20 -41 4 -34 -17 Q-22 -41 0 -19 Q23 -41 34 -17 C42 3 12 20 0 32Z"
CLOVER = """M0 0 C-44 -14 -42 -56 0 -43 C39 -57 48 -15 4 -1
    C30 -37 65 -6 49 14 Q45 45 7 18 L20 49 L9 52 L-1 14
    C-27 45 -56 30 -50 10 C-67 -21 -24 -33 0 0Z"""
LEAF = "M0 42 L-4 18 L-31 24 L-27 12 L-48 -6 L-34 -10 L-39 -31 L-15 -18 L-19 -38 L-9 -34 L0 -55 L11 -34 L21 -39 L16 -16 L38 -32 L34 -12 L48 -6 L28 12 L32 23 L5 19 L5 42Z"


def snowflake(x, y, radius, color):
    return "".join(f'<path transform="translate({x} {y}) rotate({angle}) scale({radius/40})" '
                   f'stroke="{color}" stroke-width="8" fill="none" d="M0 0V-40 M-10 -32L0 -23L10 -32"/>'
                   for angle in range(0, 360, 60))


def flower(x, y, radius, color, center):
    petals = "".join(f'<ellipse transform="rotate({angle})" cy="-18" rx="13" ry="20"/>'
                     for angle in range(0, 360, 72))
    return (f'<g transform="translate({x} {y}) scale({radius/38})" fill="{color}" stroke="none">'
            f'{petals}<circle r="9" fill="{center}"/></g>')


def bare_head(layers, ink):
    # The old visor spans BOTH sides of the face, including the white underside
    # by the cheek. Rebuild to the nose and ear, retaining only the spectacles.
    cream, red, _, _ = layers
    head = paint(
        path(ink, "M407 274 Q397 71 516 53 Q678 8 789 115 Q844 168 840 377 H726 "
                  "V274Z", "none")
        + path(PAPER, "M421 274 Q412 105 508 83 Q654 34 749 111 Q788 156 783 308 "
                      "Q783 345 765 377 H726 V274Z", "none")
        + line(ink, "M687 212 Q747 222 806 257", 14), ink)
    # Follow the two small junctions where the frames met the old visor.
    mask = paint(path("white", "M555 139 H601 L622 151 H681 L702 196 L698 208 "
                              "Q692 259 673 269 H524 V220 L533 201 Q534 164 555 149Z",
                      "none"), ink).getchannel("A")
    glasses = ImageChops.multiply(ImageChops.invert(ImageChops.add(cream, red)),
                                  mask.crop((0, TOP, SIZE[0], TOP + SIZE[1])))
    head.paste(ink, (0, TOP, SIZE[0], TOP + SIZE[1]), glasses)
    return head


def peak_shape(peak):
    return path(peak, "M420 97 Q543 57 669 99 Q504 160 357 140 Q322 132 370 114Z", width=12)


def hat(key, ink, cap, peak, gold):
    if key == "Frost":
        return (path("#214B73", "M437 97 Q478 -78 635 -58 Q835 -35 830 195 Q641 38 437 97Z")
                + path(IVORY, "M591 -58 Q552 -89 589 -110 Q598 -147 632 -130 Q664 -149 681 -113 Q718 -90 686 -68 Q671 -39 635 -52 Q609 -33 591 -58Z")
                + line(gold, "M474 42 Q650 5 806 137", 24)
                + line(IVORY, "M508 10 L535 -8 L558 10 L588 -12 L615 6 L647 -4 L674 17 L706 12 L730 39 L757 39", 11)
                + path(cap, "M398 137 L430 65 Q570 10 803 130 L849 226 Q825 239 792 208 Q574 81 398 137Z")
                + line("#97B8CB", "M459 69 l-14 33 M498 62 l-13 31 M537 57 l-14 33 M575 58 l-11 30 M616 63 l-10 30 M655 71 l-10 30 M692 82 l-9 28 M730 98 l-9 26 M768 117 l-8 23", 9))
    if key in ("Clover", "Harvest"):
        tartan = ""
        if key == "Harvest":
            tartan = (line("#F09946", "M452 35 Q635 15 785 100 M419 72 Q640 42 814 159", 12)
                      + line("#8B3927", "M539 5 L507 83 M623 -3 L591 84 M700 7 L665 104 M769 52 L739 137", 10))
        return (peak_shape(peak)
                + path(cap, "M397 110 Q353 83 434 39 Q537 -21 674 -5 Q792 4 844 122 Q863 172 825 209 Q647 83 397 110Z")
                + tartan + line(ink, "M393 118 Q477 108 509 48 Q525 23 594 -3 M611 -2 Q729 14 797 182", 10)
                + path(peak, "M393 111 Q604 44 837 177 L825 207 Q620 86 393 111Z", width=10)
                + badge(CLOVER if key == "Clover" else LEAF, 648, 55, .77, gold))
    if key == "Christmas":
        return (path(cap, "M427 100 Q487 -17 634 -82 Q776 -157 892 -47 Q957 14 935 154 L886 139 Q857 42 790 51 L823 166 Q642 57 427 100Z")
                + line("#8E2132", "M792 48 Q775 26 779 1", 16)
                + path(IVORY, "M866 104 Q883 72 912 88 Q945 70 962 100 Q999 109 975 143 Q984 182 940 180 Q913 210 889 175 Q844 176 850 141 Q828 114 866 104Z")
                + path(IVORY, "M403 142 Q385 96 437 79 Q463 44 522 52 Q570 30 626 63 Q682 49 724 96 Q795 91 815 145 Q863 162 843 209 Q828 226 781 184 Q616 85 403 142Z"))
    if key == "Spooky":
        return (path(cap, "M394 134 Q397 40 492 7 Q522 -33 595 -16 Q661 -40 725 11 Q844 36 842 195 Q608 76 394 134Z")
                + path("#54906B", "M603 -19 Q626 -46 621 -79 L663 -74 L641 -15Z")
                + line("#B54421", "M563 -5 Q522 38 528 93 M687 -1 Q748 62 734 135", 10)
                + badge("M-77 -2L-44 -29L-33 4Z M20 3L49 -21L64 16Z M-73 18L-26 26L-24 39L1 42L8 32L62 39Q-13 90 -73 18Z", 636, 40, 1.03, ink))
    if key == "Club":
        return (peak_shape(peak)
                + path(cap, "M412 107 Q438 21 506 12 Q535 -18 619 -9 Q695 -28 754 34 Q863 65 830 202 Q669 91 412 107Z")
                + line(gold, "M449 89 Q625 45 814 166", 10)
                + path(gold, "M564 2 L637 6 L631 44 Q610 67 591 60 Q555 46 564 2Z", width=7)
                + line(ink, "M577 18 L619 40 M616 18 L581 40", 6))
    if key == "Heart":
        return (badge(HEART, 742, 94, .81, gold)
                + line("#FDD7D8", "M418 144 Q482 120 523 129", 9))
    return (flower(755, 116, 31, gold, ink)
            + line(IVORY, "M443 135 Q497 116 525 124", 10)
            + path(ink, "M466 159 Q526 125 606 156 L629 161 Q688 135 761 213 L746 252 L733 243 Q702 311 634 268 Q610 249 608 206 L594 202 Q574 279 514 246 Q484 235 482 196 L462 192Z")
            + path("#147778", "M498 188 Q542 179 582 193 Q564 249 523 231 Q503 225 498 188Z", "none")
            + path("#147778", "M625 202 Q682 198 722 231 Q700 279 655 260 Q633 248 625 202Z", "none")
            + line("#9BE6CE", "M517 215 L541 192 M540 224 L567 198 M644 235 L670 212 M672 242 L695 222", 9))


def outfit(key, ink, cap, peak, gold):
    cloth, cuff = {
        "Frost": ("#224E77", "#E7F3F7"), "Heart": ("#9F2946", "#E89AAA"),
        "Clover": ("#078657", "#F9EEC9"), "Summer": ("#07B2A6", "#FF7752"),
        "Club": ("#24553C", "#FAE8BF"), "Spooky": ("#372643", "#8151A6"),
        "Harvest": ("#B84D28", "#EDA140"), "Christmas": ("#186446", "#CE303A"),
    }[key]
    sleeves = (path(cuff, "M409 650 L474 664 L448 781 Q421 774 402 778Z")
               + path(cuff, "M756 549 L846 604 Q834 622 832 645 L756 613Z")
               + line(ink, "M415 746 L446 750 M814 596 L803 624", 10))
    panel = "M348 554 Q548 650 749 497 Q832 546 790 635 Q766 707 623 727 Q447 746 393 652Z"
    jersey = path(cloth, panel)

    def knit(pattern):
        return (jersey + f'<clipPath id="knit"><path d="{panel}"/></clipPath>'
                + f'<g clip-path="url(#knit)">{pattern}</g>' + path("none", panel))
    if key == "Frost":
        return (sleeves + jersey + line("#749CBA", "M404 621 Q561 707 756 591 M426 673 Q588 743 747 648", 13)
                + line(IVORY, "M544 598 L556 723", 10)
                + snowflake(663, 642, 42, "#F4F9F7")
                + path("#F1F8F7", "M350 542 L363 505 Q567 619 746 462 L774 520 Q623 673 369 588Z")
                + line("#8AACBB", "M390 554 Q523 620 639 578", 10))
    if key == "Heart":
        diamonds = "".join(badge("M0 -60 L48 0 L0 60 L-48 0Z", x, y, 1, cuff)
                           for x,y in [(453,620),(556,645),(660,623),(747,577)])
        return (sleeves + knit(diamonds
                + line(gold, "M401 637 L498 583 L618 684 L703 549 L776 599 M448 677 L559 589 L677 675 L760 553", 5))
                + badge(HEART, 558, 641, 1.08, ink)
                + badge(HEART, 558, 644, .81, "#FFEFCA")
                + path(cuff,"M355 534 Q562 648 743 483 L757 517 Q580 672 368 572Z",width=10))
    if key == "Clover":
        return (sleeves + jersey + path(IVORY,"M387 559 Q567 633 714 516 L534 656Z")
                + line(gold,"M378 566 L534 670 L706 532 M424 674 Q566 746 739 662",13)
                + badge(CLOVER, 681, 626, .88, IVORY))
    if key == "Summer":
        flowers = "".join(flower(x,y,r,color,ink) for x,y,r,color in [
            (420,615,33,gold),(482,669,28,cuff),(590,680,37,gold),(674,622,43,cuff),
            (748,566,24,IVORY),(714,682,22,IVORY)])
        return (sleeves + jersey + flowers
                + path("#FFEBAA","M419 552 Q570 605 670 535 L598 631 L540 603 L492 625Z", width=10)
                + line(ink,"M540 606 L549 716",8))
    if key == "Club":
        trousers = (path("#925044","M465 638 H681 Q763 735 682 777 Q622 795 590 749 L580 754 Q606 835 500 811 Q429 780 465 638Z")
                    + line(gold, "M489 793 L560 790 M619 763 L675 758",11))
        return (sleeves + trousers + jersey + path(IVORY,"M404 551 Q557 622 707 525 L559 705Z")
                + path(cap,"M513 564 L563 564 L573 592 L560 607 L591 673 L558 711 L518 665 L536 608 L518 595Z",width=11)
                + line(gold,"M536 639 L561 624 M542 674 L574 655",9)
                + path("#418059","M370 555 L416 535 L557 709 L430 652 L437 617 L405 626Z",width=11)
                + path("#418059","M712 493 L752 541 L697 557 L714 584 L557 709Z",width=11)
                + line(gold,"M657 659 L708 643",13))
    if key == "Spooky":
        ribs = "".join(line(IVORY, f"M{541+i*2} {595+i*34} q-68 10 -110 -16 M{584+i*2} {596+i*34} q66 -4 119 -39",17)
                       for i in range(3))
        return (sleeves + line(IVORY,"M429 708 L422 757 M803 595 L823 611",15)
                + knit(ribs + line(IVORY,"M561 586 L566 694",18)
                       + line(cap,"M361 576 Q580 686 752 511",14)))
    if key == "Harvest":
        checks = (line("#E88B41","M448 612 L465 680 M488 637 L504 696 M683 593 L701 677 M721 575 L739 648",9)
                  + line("#79381F","M426 639 L516 677 M660 652 L754 606",11))
        return (sleeves + jersey + checks
                + path(IVORY,"M430 557 Q560 599 693 529 L548 667Z")
                + line("#723720","M393 563 L550 675 L718 526 M550 675 L554 711",28)
                + line(gold,"M393 559 L550 667 L718 522",9)
                + badge(LEAF, 677, 627, .81,gold)
                + badge("M-10 0A10 10 0 1 1 10 0A10 10 0 1 1 -10 0",554,692,1,gold))
    return sleeves + knit(line(cuff,"M354 583 Q551 745 790 535",78)
                          + line(IVORY,"M363 552 Q550 694 776 509 M382 646 Q563 760 787 580",9)
                          + snowflake(449,634,26,IVORY) + snowflake(552,650,30,IVORY)
                          + snowflake(659,624,26,IVORY))


def character(layers, key):
    _, ink, cap, peak, gold = KITS[key]
    cream, red, script, alpha = layers
    base = Image.new("RGB", SIZE, ink)
    base.paste(PAPER, mask=cream)
    base.paste(gold, mask=red)
    original_cap = key in ("Heart", "Summer")
    if original_cap:
        crown = region(red, [(0,0),(900,0),(900,238),(802,208),(708,147),(557,109),(366,103)])
        brim = region(red, [(350,106),(555,108),(700,137),(815,214),(886,238),(883,365),(350,365)])
        base.paste(cap, mask=crown)
        base.paste(peak, mask=brim)
        base.paste(IVORY, mask=script)
    base.putalpha(alpha)
    if not original_cap:
        base.paste((0, 0, 0, 0), (0, 0, SIZE[0], 270))
        base.paste((0, 0, 0, 0), (735, 265, SIZE[0], 375))
    fig = Image.new("RGBA", (SIZE[0], SIZE[1]+TOP))
    fig.paste(base, (0, TOP))
    if not original_cap:
        fig = Image.alpha_composite(bare_head(layers, ink), fig)
    kit = outfit(key, ink, cap, peak, gold)
    fig = Image.alpha_composite(fig, paint(hat(key, ink, cap, peak, gold)+kit, ink))
    return fig


def crop_icon(fig, key):
    bg, ink, *_ = KITS[key]
    edge = "M776 515 Q835 596 746 683"
    shape = paint(f'<path fill="white" stroke="none" d="M0 -180 H1046 V480 L{edge[1:]} H0 Z"/>', ink)
    bust = fig.copy()
    bust.putalpha(ImageChops.multiply(fig.getchannel("A"), shape.getchannel("A")))
    bust = Image.alpha_composite(bust, paint(line(ink,edge,19),ink))
    top = fig.getbbox()[1] - TOP
    x = 640 if key == "Christmas" else 605
    side = 713-top
    crop = bust.crop((x-side//2,TOP+top-31,x-side//2+side,TOP+682))
    icon = Image.new("RGB",crop.size,bg)
    icon.paste(crop,mask=crop.getchannel("A"))
    return icon.resize((1024,1024),LANCZOS)


def render():
    base = Image.open(CATALOG/"ParFigure.imageset/ParFigure.png").convert("RGBA")
    assert base.size == SIZE
    layers = inks(base)
    for key in KITS:
        figure = character(layers, key)
        icon = crop_icon(figure,key)
        name = key+"Icon"
        dest = CATALOG/f"{name}.appiconset"
        dest.mkdir(exist_ok=True)
        icon = icon.quantize(colors=192, dither=Image.Dither.NONE).convert("RGB")
        icon.save(dest/f"{name}.png", optimize=True)
        (dest/"Contents.json").write_text(json.dumps({
            "images":[{"filename":name+".png","idiom":"universal","platform":"ios","size":"1024x1024"}],
            "info":{"author":"xcode","version":1}
        },indent=2)+"\n")
        save_image("ParPortrait"+key,icon.resize((384,384),LANCZOS))
        body = figure.crop(figure.getbbox())
        body.thumbnail((620,720),LANCZOS)
        save_image("ParFigure"+key,body)


if __name__ == "__main__":
    render()
