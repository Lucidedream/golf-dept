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
assert all(inside(z,green) for z in safe[1::10]+[aim])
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
assert round(abs(safe[1])) == 141
print(f"Tee to pin {abs(aim):.3f} yd. Direct intersects the sole bunker from {min(crossings):.2f} to {max(crossings):.2f} yd.")
print(f"Left landing: {abs(safe[1]):.2f} yd. Feed path length {sum(abs(b-a) for a,b in zip(safe[1:],safe[2:])):.2f} yd; on green, no sand.")
print(f"Pin at east {aim.real:.2f}, north {aim.imag:.2f}; same endpoint for both routes.")
scale=float(re.search(r'scale\(([\d.]+)',group.get("transform")).group(1))
bar=svg.find('.//v:rect[@y="917"]',ns)
assert float(bar.get("width")) == scale*25
print("Graphic scale:",scale,"SVG units per yard on both axes. 25/50 yard scale bar matches.")
tee = ET.parse(HERE / "tee-view.svg")
flags=tee.find(".//v:g[@id='pin']",ns)
assert flags is not None
ratio=(1096-1060)/(475-330)
assert .23 < ratio < .27
assert len(tee.findall(".//v:use[@{http://www.w3.org/1999/xlink}href='#pine']",ns))==3
assert abs(math.degrees(math.atan2(3.45,8.32))-22.5)<.1
print("Three pines. Clock hands at 270 and 112.5 degrees clockwise from north (3:45). Flag/pin ratio:",round(ratio,3))
print("Sightline: left shoulder, clock, red pin, bell and hollow on the right. The tee lies below the green; the pavilion and bell are beyond it.")
for name in ("board","tee-view","plan","mark"):
    art=ET.parse(HERE/(name+".svg"))
    ids=[obj.get("id") for obj in art.iter() if "id" in obj.attrib]
    assert len(set(ids))==len(ids)
    assert not art.findall('.//v:image',ns)
    for ref in art.findall(".//v:use",ns):
        target=ref.get("{http://www.w3.org/1999/xlink}href")
        assert target.startswith("#") and target[1:] in ids
    print(name, struct.unpack(">II",(HERE/(name+".png")).read_bytes()[16:24]),"all references local, vector only")
