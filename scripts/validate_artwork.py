"""Technical checks only; these do not constitute visual production approval."""
from pathlib import Path
import io
import json
import re
import zipfile
import xml.etree.ElementTree as ET
import cairosvg
import numpy as np
from PIL import Image, ImageFilter
from manual_geometry import WORD, FOOT, ww, wh, top_letters, bottom_letters

root = Path(__file__).resolve().parents[1] / "public/artwork"
meta = json.loads((root / "metadata.json").read_text())
for name, key in [("polytron_wordmark", "wordmark"), ("polytron_49_innovation", "main")]:
    image = Image.open(root / f"{name}.png")
    assert image.mode == "RGBA"
    rgba = np.asarray(image)
    assert image.getchannel("A").getextrema() == (0, 255)
    assert np.all(rgba[:, :, :3][rgba[:, :, 3] > 0] == 255)
    assert all(abs(dpi-600) < .1 for dpi in image.info["dpi"])
    spec = meta[key]
    assert list(image.size) == spec["pixels"]
    for pixels, dimension in zip(image.size, ["widthMm", "heightMm"]):
        assert abs(pixels/600*25.4-spec[dimension]) < .05
    nodes = list(ET.parse(root / f"{name}.svg").getroot().iter())
    assert all(node.tag.split("}")[-1] not in ("image", "text") for node in nodes)
    paths = [node for node in nodes if node.tag.endswith("}path")]
    assert len(paths) == (8 if key == "wordmark" else 23)
    assert all(path.attrib["fill"] == "#FFFFFF" for path in paths)
    assert all(path.attrib["d"].endswith("Z") for path in paths)
    assert any("C" in path.attrib["d"] for path in paths)
    rendered = Image.open(io.BytesIO(cairosvg.svg2png(
        url=str(root / f"{name}.svg"),
        output_width=image.width, output_height=image.height))).convert("RGBA")
    alpha = rgba[:, :, 3]
    rendered_alpha = np.asarray(rendered)[:, :, 3]
    difference = np.abs(rendered_alpha.astype(float)-alpha.astype(float))
    # Alpha masks and compound paths use different edge coverage algorithms.
    # Permit edge antialiasing and <= 8/255 coverage rounding at shared component
    # joins. There must be no geometry differences in the filled interior.
    padded_alpha = np.pad(alpha, 4)
    padded_image = Image.fromarray(padded_alpha)
    edge = (
        np.asarray(padded_image.filter(ImageFilter.MaxFilter(7)))
        != np.asarray(padded_image.filter(ImageFilter.MinFilter(7)))
    )[4:-4, 4:-4]
    assert difference.mean() < 1.0
    assert np.all(difference[~edge] <= 8)
    print(f"PASS {name}: editable cubic paths, 600 DPI, white RGBA, dimensions, equivalent interior")
pdf = (root / "polytron_49_print_ready.pdf").read_bytes()
assert b"/Subtype /Image" not in pdf
assert len(re.findall(rb"/MediaBox\s*\[", pdf)) == 2
with zipfile.ZipFile(root / "polytron_49_proof.zip") as archive:
    assert archive.testzip() is None and len(archive.namelist()) == 7
print("PASS vector PDF (2 pages, no image XObjects) and ZIP integrity")
assert abs(ww-790) < 1e-8 and wh == 100
assert len(top_letters) == 7 and len(bottom_letters) == 10
for glyph in [WORD["O"], FOOT["O"]]:
    width, d = glyph
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} 100">'
           f'<path fill="white" fill-rule="evenodd" d="{d}"/></svg>')
    image = Image.open(io.BytesIO(cairosvg.svg2png(
        bytestring=svg.encode(), output_width=width*8, output_height=800)))
    alpha = np.asarray(image.convert("RGBA"))[:, :, 3].astype(float)
    # Cairo's edge coverage can differ slightly on mirrored curves.
    assert np.abs(alpha-alpha[:, ::-1]).mean() < 1
    assert np.abs(alpha-alpha[::-1, :]).mean() < 1
source = (Path(__file__).parent / "reconstruct.py").read_text()
assert "cv2" not in source and "findContours" not in source and "reference.jpg" not in source
assert meta["revision"] == "manual-v03"
print("PASS symmetric O geometry, 790:100 wordmark ratio, complete lettering, photo-independent generator")
print("NOT PRODUCTION APPROVED: wordmark size conflict and visual approval remain open.")
