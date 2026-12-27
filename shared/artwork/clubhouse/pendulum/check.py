"""Measure the editable yardage drawing itself, not a second set of tracing coordinates."""
import math
import re
import struct
from pathlib import Path
from xml.etree import ElementTree as ET

HERE = Path(__file__).resolve().parent
ns = {"v":"http://www.w3.org/2000/svg"}
svg = ET.parse(HERE / "plan.svg")

def contour(d):
    tokens = iter(re.findall(r'[MCLZ]|-?\d+(?:\.\d+)?', d))
    def point():
        return complex(float(next(tokens)), float(next(tokens)))
    vertices = []
    for command in tokens:
        if command == "M" or command == "L":
            vertices.append(point())
        elif command == "C":
            a = vertices[-1]
            b,c,e = point(),point(),point()
            for j in range(1,1001):
                t=j/1000
                vertices.append(a*(1-t)**3 + 3*b*t*(1-t)**2 + 3*c*t*t*(1-t)+e*t**3)
        elif command == "Z":
            vertices.append(vertices[0])
        else:
            raise AssertionError(command)
    return vertices

def inside(z,shape):
    return sum((p.imag>z.imag) != (q.imag>z.imag) and
               z.real < (q.real-p.real)*(z.imag-p.imag)/(q.imag-p.imag)+p.real
               for p,q in zip(shape,shape[1:])) % 2 == 1

def polygon(id):
    return contour(svg.find(f".//v:clipPath[@id='{id}']/v:path",ns).get("d"))

green = polygon("green-cut")
bunker = polygon("bunk-cut")
group = svg.find(".//v:g[@id='plan-yards']",ns)
paths = [p.get("d") for p in group.findall("./v:path",ns) if p.get("d").startswith("M0 0L")]
direct, safe = contour(paths[3]),contour(paths[1])
assert safe[0] == direct[0] == 0 and safe[-1] == direct[-1]
aim = direct[-1]
assert abs(abs(aim)-150) < .001
entry = next(i for i,z in enumerate(safe) if i and inside(z,green))
assert all(inside(z,green) for z in safe[entry:]), 'the feed stays on the green once it arrives'
assert all(not inside(safe[1]*i/240,bunker) for i in range(241))
assert all(not inside(z,bunker) for z in safe[1::10]+[aim])
crossings=[]
for a,b in zip(bunker,bunker[1:]):
    # Intersection of line z = t * aim with sampled bunker edges
    c=(a.conjugate()*aim).imag; d=(b.conjugate()*aim).imag
    if (c<0) != (d<0):
        crossings.append(abs(a + (b-a)*c/(c-d)))
assert len(crossings)==2
assert math.ceil(max(crossings)) == 141, crossings
assert round(abs(safe[1])) == 128
assert max(crossings)-abs(safe[1]) > 10, 'the safe line must be a shorter carry'
print(f"Tee to pin {abs(aim):.3f} yd. Direct intersects the sole bunker from {min(crossings):.2f} to {max(crossings):.2f} yd.")
print(f"Left landing: {abs(safe[1]):.2f} yd. Feed path length {sum(abs(b-a) for a,b in zip(safe[1:],safe[2:])):.2f} yd, no sand; {max(crossings)-abs(safe[1]):.1f} yd less carry than the direct line.")
print(f"Pin at east {aim.real:.2f}, north {aim.imag:.2f}; same endpoint for both routes.")
scale=float(re.search(r'scale\(([\d.]+)',group.get("transform")).group(1))
bar=svg.find('.//v:rect[@y="917"]',ns)
assert float(bar.get("width")) == scale*25
print("Graphic scale:",scale,"SVG units per yard on both axes. 25/50 yard scale bar matches.")
tee = ET.parse(HERE / "tee-view.svg")
flags=tee.find(".//v:g[@id='pin']",ns)
assert flags is not None
def numbers(d): return [float(n) for n in re.findall(r'-?\d+(?:\.\d+)?', d)]
pole = next(p.get("d") for p in flags.findall("v:path",ns) if re.fullmatch(r"M[\d.]+ [\d.]+V[\d.]+", p.get("d")))
cloth = next(p.get("d") for p in flags.findall("v:path",ns) if p.get("fill") == "#d43a21")
pin_x, foot, top = numbers(pole)
ratio = (max(numbers(cloth)[::2])-pin_x)/(foot-top)
assert .23 < ratio < .27
# The sun is behind and to the right, so shadows come left and toward the viewer.
sun = max((c for c in tee.findall(".//v:circle",ns)), key=lambda c: float(c.get("r")))
for id in ("pin-shadow","ball-shadow"):
    d = numbers(tee.find(f".//v:path[@id='{id}']",ns).get("d").replace("L"," "))
    base = complex(d[0],d[1]); tip = max((complex(a,b) for a,b in zip(d[::2],d[1::2])), key=lambda z: abs(z-base))
    assert float(sun.get("cx")) > base.real > tip.real and tip.imag > base.imag, id
assert len(tee.findall(".//v:use[@{http://www.w3.org/1999/xlink}href='#pine']",ns))==3
hands = numbers(tee.find(".//v:path[@id='clock-hands']",ns).get('d'))
left, y, middle, x2, y2 = hands  # M left y H middle L x2 y2
assert left < middle == 0, 'minute hand at 45'
assert abs(math.degrees(math.atan2(y2-y,x2))-22.5)<.1
assert tee.find(".//v:path[@id='pennant']",ns) is not None
print("Three pines. Clock hands at 270 and 112.5 degrees clockwise from north (3:45). Flag/pin ratio:",round(ratio,3))
print("Shadows fall away from the sun. The clubhouse flies its pennant.")
for name in ("board","tee-view","plan","mark","par-style","../clubhouse","../identity/board","../identity/applications"):
    art=ET.parse(HERE/(name+".svg"))
    assert not art.findall(".//v:text",ns), "lettering must be shapes"
    ids=[obj.get("id") for obj in art.iter() if "id" in obj.attrib]
    assert len(set(ids))==len(ids)
    assert len(art.findall('.//v:image',ns)) == (name == 'par-style')
    for ref in art.findall(".//v:use",ns):
        target=ref.get("{http://www.w3.org/1999/xlink}href")
        assert target.startswith("#") and target[1:] in ids
    print(name, struct.unpack(">II",(HERE/(name+".png")).read_bytes()[16:24]),"references local, no fonts needed")
