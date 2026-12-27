"""Make Clubhouse's five Par icons, portraits and kits from the original iOS figure."""

import io
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw


CATALOG = Path(__file__).resolve().parents[1] / "apps/ios/ScorecardApp/Resources/Assets.xcassets"
SIZE = (1046, 1100)
PAPER = "#FEF9F5"
LANCZOS = Image.Resampling.LANCZOS

# The original drawing has three inks. Recover their coverage, including the
# antialiasing between them, without tracing the face or re-typesetting the cap.
def inks(figure):
    red, green, _, alpha = figure.split()
    cream = green.point(lambda g: round((g - 76) * 255 / 170))
    vermilion = ImageChops.subtract(red, cream.point(lambda c: round(c * 238 / 255)))
    vermilion = vermilion.point(lambda r: round((r - 20) * 255 / 186))
    mask = Image.new("L", SIZE)
    ImageDraw.Draw(mask).rectangle((550, 20, 695, 96), fill=255)
    lettering = ImageChops.multiply(cream, mask)
    return cream, vermilion, lettering, alpha


def region(mask, points):
    area = Image.new("L", SIZE)
    ImageDraw.Draw(area).polygon(points, fill=255)
    return ImageChops.multiply(mask, area)


def vector(paths, line):
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1046 1100">
        <g stroke="{line}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round">
        {paths}</g></svg>"""
    raw = subprocess.check_output(["rsvg-convert", "--zoom=2"], input=svg.encode())
    return Image.open(io.BytesIO(raw)).convert("RGBA").resize(SIZE, LANCZOS)


def masters():
    return """
      <path fill="#008657" d="M389 592 Q416 635 410 710 L402 778 Q424 773 449 781 L480 660Z"/>
      <path fill="#008657" d="M750 495 Q795 510 804 567 L845 604 Q832 622 832 645
        L795 631 Q769 709 659 727 L562 731 Q433 718 393 651 L348 555
        Q460 618 577 610 Q697 609 750 495Z"/>
      <path fill="#FFFAE9" d="M425 589 Q552 645 673 584 L555 715Z"/>
      <path fill="#FEDA40" stroke-width="10" d="M527 618 L584 616 L574 644 L586 694 L552 718 L529 682 L541 644Z"/>
      <path fill="#00A267" stroke-width="12" d="M359 560 L441 560 L556 721 L423 661 L437 629 L399 633Z"/>
      <path fill="#00A267" stroke-width="12" d="M741 497 L776 546 L723 579 L738 603 L556 721 L676 531Z"/>
      <path fill="none" stroke="#FFE052" stroke-width="11" d="M650 673 L710 652"/>
      <circle fill="#FFD644" cx="556" cy="710" r="12" stroke-width="6"/>
      <path stroke="#FFE052" stroke-width="10" d="M411 747 L445 752 M805 600 L791 624"/>
    """


def pga():
    return """
      <path fill="#FFF6DD" d="M418 635 L470 673 L448 781 Q422 773 402 778Z"/>
      <path fill="#FFF6DD" d="M755 546 L845 604 Q835 617 832 645 L739 606Z"/>
      <path fill="#1C426B" d="M350 554 Q473 612 569 600 Q689 598 748 503
        Q795 529 793 573 Q734 607 784 650 Q733 728 597 729 Q442 722 393 651Z"/>
      <path fill="#E8B54E" stroke-width="11" d="M385 567 Q523 636 706 549 L548 701 Z"/>
      <path fill="#FFF7DF" stroke-width="11" d="M419 554 Q551 618 682 531 L549 656Z"/>
      <path fill="#FFFFFF" stroke-width="10" d="M423 539 L543 590 L492 635 L410 557Z"/>
      <path fill="#FFFFFF" stroke-width="10" d="M681 509 L708 536 L603 637 L543 590Z"/>
      <path stroke="#E8B54E" stroke-width="13" fill="none" d="M427 679 Q578 745 740 672 M742 556 Q703 605 750 637"/>
      <path stroke="#E8B54E" stroke-width="15" d="M659 632 L701 618"/>
      <path stroke="#123457" stroke-width="12" d="M412 744 L446 750 M807 600 L797 622"/>
    """


def us():
    return """
      <path fill="#FDFBF4" d="M412 640 L470 661 L447 781 Q421 773 402 778Z"/>
      <path fill="#FDFBF4" d="M750 502 Q789 519 809 567 L845 603 Q836 619 832 645 L795 627
        Q750 731 588 729 Q433 723 393 651 L349 555 Q450 620 563 604 Q691 603 750 502Z"/>
      <path fill="#143F75" stroke-width="12" d="M350 547 L426 551 Q562 638 717 528 L754 492
        Q804 510 812 567 L845 603 L827 628 L771 601 L649 643 L535 653 L382 615Z"/>
      <path fill="none" stroke="#D92941" stroke-width="16" d="M390 625 Q573 702 768 610"/>
      <path fill="#FDFBF4" stroke-width="12" d="M425 553 Q562 617 693 511 L627 626 L554 600 L492 639Z"/>
      <path stroke="#D92941" stroke-width="12" d="M549 614 L553 678"/>
      <path stroke="#143F75" stroke-width="22" d="M416 734 L449 740"/>
      <path stroke="#D92941" stroke-width="11" d="M415 759 L444 764 M822 597 L806 623"/>
      <circle cx="554" cy="694" r="7" stroke="none" fill="#102D53"/>
    """


def links():
    return """
      <path fill="#126688" d="M416 642 L474 664 L448 781 Q421 774 402 778Z"/>
      <path fill="#095680" d="M351 553 Q493 615 567 601 Q705 584 754 465
        Q826 482 819 571 L846 604 Q837 619 832 645 L795 631
        Q744 733 587 729 Q426 717 393 651Z"/>
      <path fill="#FFDC22" d="M745 448 Q846 433 825 547 L779 590 L698 567Z"/>
      <path fill="#FFDE24" d="M346 553 L359 502 Q447 567 546 565 L550 630 Q399 618 346 553Z"/>
      <path fill="#FFDE24" d="M550 564 Q691 548 756 448 L782 512 Q711 627 550 630Z"/>
      <path fill="#176F92" d="M346 553 Q511 664 781 512 L783 575 Q565 727 375 607Z"/>
      <path fill="none" stroke="#FFDE24" stroke-width="13" d="M404 642 Q569 717 757 626"/>
      <path fill="none" stroke-width="24" d="M544 579 L559 719"/>
      <path fill="none" stroke="#FFDE24" stroke-width="8" d="M546 607 L558 710"/>
      <rect x="531" y="567" rx="6" width="26" height="44" stroke-width="8" fill="#FFDE24"/>
      <path stroke="#FFDE24" stroke-width="19" d="M413 748 L445 752 M816 596 L805 624"/>
    """


# Background, linework, crown, visor, lettering and uniform.
LOOKS = {
    "Masters": ("#FFDD54", "#073E2D", "#008856", "#00A36A", "#FFE04B", masters),
    "Pga": ("#E6BC6A", "#081F3A", "#173E67", "#E3AF53", "#FFDA83", pga),
    "Us": ("#ACD3F4", "#0B274A", "#FFFDFA", "#D92E42", "#0B315C", us),
    "Links": ("#69CBD1", "#032D46", "#FFDD22", "#00638A", "#032D46", links),
}


def uniform(layers, line, cap, visor, accent, kit):
    cream, red, script, alpha = layers
    base = Image.new("RGB", SIZE, line)
    base.paste(PAPER, mask=cream)
    trim = visor if kit == us else cap if kit == links else accent
    hat = region(red, [(332, 0), (894, 0), (894, 367), (332, 367)])
    base.paste(trim, mask=ImageChops.subtract(red, hat))
    peak = region(hat, [(350, 108), (539, 108), (623, 116), (690, 133),
                        (740, 161), (826, 222), (897, 253), (897, 355), (350, 355)])
    base.paste(cap, mask=ImageChops.subtract(hat, peak))
    base.paste(visor, mask=peak)
    base.paste(accent, mask=script)
    base.putalpha(alpha)
    return Image.alpha_composite(base, vector(kit(), line))


def portrait(figure, background, line, prefix):
    # Round off the shoulder where the outstretched arm leaves the bust.
    edge = "M775 502 Q836 579 753 679"
    if prefix == "Links":
        edge = "M824 444 Q849 561 753 679"
    shape = vector(f'<path fill="white" stroke="none" d="M0 0 H1046 V447 L{edge[1:]} H0 Z"/>', line)
    bust = figure.copy()
    if not prefix:
        ImageDraw.Draw(bust).rectangle((752, 570, 818, 640), fill=line)
    elif prefix == "Pga":
        bust = Image.alpha_composite(bust, vector("""
            <path fill="#1C426B" stroke="none" d="M754 508 L793 540 Q811 606 766 650 Q696 591 754 508Z"/>
            <path stroke="#E8B54E" stroke-width="13" fill="none" d="M742 556 Q703 605 750 637"/>
        """, line))
    bust.putalpha(ImageChops.multiply(bust.getchannel("A"), shape.getchannel("A")))
    seam = f'<path d="{edge}" stroke-width="18" fill="none"/>'
    bust = Image.alpha_composite(bust, vector(seam, line))
    box = (247, -41, 961, 673)
    icon = Image.new("RGB", (714, 714), background)
    icon.paste(bust.crop(box), mask=bust.crop(box).getchannel("A"))
    return icon.resize((1024, 1024), LANCZOS)


def save_image(name, image):
    folder = CATALOG / f"{name}.imageset"
    folder.mkdir(exist_ok=True)
    image.save(folder / f"{name}.png")
    (folder / "Contents.json").write_text(json.dumps({
        "images": [{"filename": f"{name}.png", "idiom": "universal"}],
        "info": {"author": "xcode", "version": 1}
    }, indent=2) + "\n")


def generate():
    original = Image.open(CATALOG / "ParFigure.imageset/ParFigure.png").convert("RGBA")
    assert original.size == SIZE
    layers = inks(original)
    for prefix in ["", *LOOKS]:
        if prefix:
            bg, line, cap, visor, accent, kit = LOOKS[prefix]
            figure = uniform(layers, line, cap, visor, accent, kit)
            save_image(f"ParFigure{prefix}", figure)
        else:
            bg, line, figure = "#FFE3A1", "#104A2A", original
        name = (prefix or "App") + "Icon"
        icon = portrait(figure, bg, line, prefix)
        icon.save(CATALOG / f"{name}.appiconset/{name}.png")
        save_image(f"ParPortrait{prefix}", icon.resize((384, 384), LANCZOS))


if __name__ == "__main__":
    generate()
