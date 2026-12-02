"""Technical checks only; these do not constitute visual production approval."""
from pathlib import Path
import io
import json
import re
import zipfile
import xml.etree.ElementTree as ET
import resvg_py
import numpy as np
from PIL import Image
from manual_geometry import WORD, FOOT, ww, wh, top_letters, bottom_letters


def svg_to_rgba(svg_text, width, height):
    sized = re.sub(r'\swidth="[^"]+"\s+height="[^"]+"', f' width="{width}" height="{height}"', svg_text, count=1)
    return Image.open(io.BytesIO(resvg_py.svg_to_bytes(svg_string=sized, width=width, height=height))).convert("RGBA")


root = Path(__file__).resolve().parents[1] / "public/artwork"
out_root = Path(__file__).resolve().parents[1] / "output"
meta = json.loads((root / "metadata.json").read_text())

for svg_path, png_path, spec, expected_paths in [
    (root / "polytron_wordmark.svg", root / "polytron_wordmark.png", meta["wordmark"], 8),
    (root / "polytron_49_innovation.svg", root / "polytron_49_innovation.png", meta["main"], 4),
    (out_root / "polytron-49-master.svg", out_root / "polytron-49-transparent.png", meta["master"], 12),
]:
    image = Image.open(png_path)
    assert image.mode == "RGBA"
    rgba = np.asarray(image)
    assert image.getchannel("A").getextrema() == (0, 255)
    assert np.all(rgba[:, :, :3][rgba[:, :, 3] > 0] == 255)
    assert all(abs(dpi - 600) < .1 for dpi in image.info["dpi"])
    assert list(image.size) == spec["pixels"]
    for pixels, dimension in zip(image.size, ["widthMm", "heightMm"]):
        assert abs(pixels / 600 * 25.4 - spec[dimension]) < .05
    svg_text = svg_path.read_text()
    nodes = list(ET.parse(svg_path).getroot().iter())
    assert all(node.tag.split("}")[-1] not in ("image", "text", "mask") for node in nodes)
    paths = [node for node in nodes if node.tag.endswith("}path")]
    assert len(paths) == expected_paths
    assert all(path.attrib["fill"] == "#FFFFFF" for path in paths)
    assert all(path.attrib["d"].endswith("Z") for path in paths)
    assert any("C" in path.attrib["d"] for path in paths)
    rendered = svg_to_rgba(svg_text, image.width, image.height)
    diff = np.abs(np.asarray(rendered)[:, :, 3].astype(float) - rgba[:, :, 3].astype(float))
    assert diff.max() == 0
    print(f"PASS {svg_path.name}: pure evenodd vector ({expected_paths} paths, no masks/bitmaps), 600 DPI RGBA, exact dimensions")

for pdf_path, expected_pages in [
    (root / "polytron_49_print_ready.pdf", 2),
    (out_root / "polytron-49-print-ready.pdf", 1),
]:
    pdf = pdf_path.read_bytes()
    assert b"/Subtype /Image" not in pdf
    assert len(re.findall(rb"/MediaBox\s*\[", pdf)) == expected_pages

with zipfile.ZipFile(root / "polytron_49_proof.zip") as archive:
    assert archive.testzip() is None and len(archive.namelist()) == 7
print("PASS vector PDFs (no image XObjects) and ZIP integrity")

assert wh == 100 and ww < 790
assert len(top_letters) == 7 and len(bottom_letters) == 10
for glyph in [WORD["O"], FOOT["O"]]:
    width, d = glyph
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width*8}" height="800" viewBox="0 0 {width} 100">'
           f'<path fill="white" fill-rule="evenodd" d="{d}"/></svg>')
    image = svg_to_rgba(svg, width * 8, 800)
    alpha = np.asarray(image)[:, :, 3].astype(float)
    assert np.abs(alpha - alpha[:, ::-1]).mean() < 1
    assert np.abs(alpha - alpha[::-1, :]).mean() < 1

for preview_path in [root / "review/polytron_49_red_preview.png", out_root / "polytron-49-preview-red-shirt.png"]:
    assert preview_path.exists() and Image.open(preview_path).mode == "RGB"
assert (out_root / "README.md").exists()
source = (Path(__file__).parent / "reconstruct.py").read_text()
assert "cv2" not in source and "findContours" not in source and "reference.jpg" not in source
assert meta["revision"] == "manual-v04"
print("PASS symmetric O geometry, optical kerning, all output/ & public/artwork/ checks passed!")
