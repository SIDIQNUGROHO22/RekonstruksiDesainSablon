"""Reconstruct the photographed print using hand-authored geometry only.

Run --preview first; inspect the red proof and 800% crops, then --export.
Exports remain unapproved proofs because physical wordmark dimensions conflict.
"""
from pathlib import Path
from html import escape
import argparse
import io
import json
import zipfile
from PIL import Image
import cairosvg
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.graphics import renderPDF
from svglib.svglib import svg2rlg

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/artwork"
PROOF = OUT / "review"
PROOF.mkdir(parents=True, exist_ok=True)
DPI = 600
REVISION = "manual-v03"
parser = argparse.ArgumentParser()
parser.add_argument("--preview", action="store_true")
parser.add_argument("--export", action="store_true")
args = parser.parse_args()
if not args.preview and not args.export:
    parser.error("Choose --preview or --export; review the preview before exporting.")


from manual_geometry import (frame, four, nine, symbol, separator, footer,
    word_letters, top_letters, bottom_letters, ww, wh, word_height)

cutouts = [("polytron-symbol-cutout", symbol), ("separator-cutout", separator)]
cutouts += [(f"years-of-{name}", d) for name, d in top_letters]
cutouts += [(f"innovation-{name}", d) for name, d in bottom_letters]


def path(name, d, fill="#FFFFFF"):
    return f'<path id="{escape(name)}" fill="{fill}" fill-rule="evenodd" d="{d}"/>'


def document(width, height, vb, content):
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}mm" height="{height:.6f}mm" '
        f'viewBox="0 0 {vb[0]} {vb[1]}" shape-rendering="geometricPrecision">'
        '<title>POLYTRON 49 — Bézier reconstruction proof v03 — NOT PRODUCTION APPROVED</title>'
        '<desc>Manually constructed geometric reconstruction; photographs used only as visual references. White artwork; transparent negative space. '
        'Physical wordmark dimensions require confirmation. No fonts or bitmap images.</desc>'
        f'{content}</svg>'
    )


base = path("geometric-frame", frame) + path("anniversary-4", four) + path("anniversary-9", nine)
# White mask window minus independent cutout paths. The cutouts themselves are
# even-odd windows, so all path paints remain white (no black artwork objects).
mask_content = "".join(
    f'<mask id="mask-{name}" maskUnits="userSpaceOnUse" x="-10" y="-10" width="900" height="940">'
    + path(f"editable-{name}", "M-10,-10H890V930H-10Z"+d) + '</mask>'
    for name, d in cutouts
)
masked_footer = path("footer-panel", footer)
for name, _ in reversed(cutouts):
    masked_footer = f'<g id="subtract-{name}" mask="url(#mask-{name})">{masked_footer}</g>'
main_svg = document(88, 92, (880, 920), '<defs>'+mask_content+'</defs>'+base+masked_footer)
# The equivalent compound path is used for PDF/PNG interoperability. It uses the
# same anchors as the editable SVG, but does not rely on renderer mask support.
flat_main_svg = document(88, 92, (880, 920), base+path("footer-with-transparent-lettering", footer+"".join(d for _, d in cutouts)))
word_svg = document(70, word_height, (ww, wh), '<g id="POLYTRON-wordmark">'+''.join(path(name, d) for name, d in word_letters)+'</g>')


def raster(svg, width, height):
    return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode(),
        output_width=width, output_height=height))).convert("RGBA")


def make_proofs():
    # Preview is a separate red, non-production image; never the source of exports.
    preview = Image.new("RGB", (1100, 1400), "#be1429")
    word = raster(word_svg, 700, round(word_height*10))
    graphic = raster(flat_main_svg, 880, 920)
    preview.paste(word, (200, 130), word)
    preview.paste(graphic, (110, 270), graphic)
    preview.save(PROOF / "polytron_49_red_preview.png", dpi=(96, 96))
    # Crops are rendered afresh from vector data at 8× reference viewBox scale.
    # They are not enlarged copies of a prior raster.
    for name, svg, vb, crops in [
        ("main", flat_main_svg, (880, 920), [(415, 20, 845, 440), (285, 680, 560, 850)]),
        ("wordmark", word_svg, (ww, wh), [(0, 0, ww, wh)]),
    ]:
        vector8 = raster(svg, vb[0]*8, vb[1]*8)
        for i, box in enumerate(crops):
            crop8 = vector8.crop(tuple(value*8 for value in box))
            bg = Image.new("RGBA", crop8.size, "#be1429")
            bg.alpha_composite(crop8)
            bg.convert("RGB").save(PROOF / f"{name}_800_{i+1}.png")
    (PROOF / "polytron_wordmark.svg").write_text(word_svg)
    (PROOF / "polytron_49_innovation.svg").write_text(main_svg)
    print("Preview and 800% vector-rendered crops written to", PROOF.relative_to(ROOT))


make_proofs()
if not args.export:
    raise SystemExit(0)
if not (PROOF / "polytron_49_red_preview.png").exists():
    raise RuntimeError("Generate and inspect the preview first.")

metadata = {"revision": REVISION, "dpi": DPI, "status": "unapproved-proof",
            "inspection": "800% vector-rendered crops; visual approval pending",
            "method": "Hand-authored geometric paths for every element; no photo input, tracing, or font substitution",
            "main": {"widthMm": 88, "heightMm": 92},
            "wordmark": {"widthMm": 70, "heightMm": round(word_height, 4), "requestedHeightMm": 18.5}}

for name, svg, flattened, spec in [
    ("polytron_wordmark", word_svg, word_svg, metadata["wordmark"]),
    ("polytron_49_innovation", main_svg, flat_main_svg, metadata["main"]),
]:
    (OUT / f"{name}.svg").write_text(svg)
    width, height = round(spec["widthMm"]/25.4*DPI), round(spec["heightMm"]/25.4*DPI)
    image = raster(flattened, width, height)
    image.save(OUT / f"{name}.png", dpi=(DPI, DPI))
    spec["pixels"] = [width, height]

pdf = canvas.Canvas(str(OUT / "polytron_49_print_ready.pdf"))
pdf.setTitle("POLYTRON 49 — MANUAL GEOMETRY PROOF V03 — NOT PRODUCTION APPROVED")
for svg, spec in [(word_svg, metadata["wordmark"]), (flat_main_svg, metadata["main"])]:
    pdf.setPageSize((spec["widthMm"]*mm, spec["heightMm"]*mm))
    drawing = svg2rlg(io.BytesIO(svg.encode()))
    drawing.scale(spec["widthMm"]*mm/drawing.width, spec["heightMm"]*mm/drawing.height)
    renderPDF.draw(drawing, pdf, 0, 0)
    pdf.showPage()
pdf.save()
(OUT / "metadata.json").write_text(json.dumps(metadata, indent=2))
(OUT / "BACA_SEBELUM_CETAK.txt").write_text(
    "POLYTRON 49 — DRAF KONSTRUKSI MANUAL V03 — BELUM DISETUJUI UNTUK PRODUKSI\n\n"
    "Bingkai dan angka digambar ulang dengan anchor geometris dan kurva Bezier.\n"
    "Seluruh huruf dibangun manual dari koordinat; tanpa tracing atau font pengganti.\n"
    "SVG wordmark: setiap huruf merupakan objek path terpisah.\n"
    "SVG utama: bingkai, 4, 9, footer, simbol, separator, dan setiap huruf dapat\n"
    "diedit. Lettering/simbol footer adalah negative space dengan mask alpha\n"
    "even-odd terpisah dalam <defs>. Semua paint path berwarna putih.\n"
    "Huruf footer adalah lubang transparan sesuai desain asli, bukan tinta merah.\n"
    "PDF dan PNG memakai geometri identik dalam compound path untuk kompatibilitas.\n\n"
    f"Grafis utama: 88 × 92 mm. PNG {metadata['main']['pixels']}, 600 DPI.\n"
    f"Wordmark: 70 × {word_height:.4f} mm. PNG {metadata['wordmark']['pixels']}, 600 DPI.\n"
    "TINGGI WORDMARK BUKAN 18,5 mm. Ukuran 70 × 18,5 mm tidak cocok dengan rasio\n"
    "foto. Tidak dilakukan stretching; mohon konfirmasi atau berikan scan datar.\n"
    "Proporsi dan detail adalah interpretasi visual foto; bukan master resmi merek.\n"
    "Preview merah terpisah bukan file transfer sablon. Posisi di kaos belum terukur.\n"
    "Nama PDF mengikuti permintaan; bukan klaim siap produksi.\n"
    "Kurva diperiksa lewat crop vektor 800%; kecocokan visual perlu persetujuan.\n"
)
with zipfile.ZipFile(OUT / "polytron_49_proof.zip", "w", zipfile.ZIP_DEFLATED) as archive:
    for name in ["polytron_wordmark.svg", "polytron_49_innovation.svg",
                 "polytron_wordmark.png", "polytron_49_innovation.png",
                 "polytron_49_print_ready.pdf", "BACA_SEBELUM_CETAK.txt", "metadata.json"]:
        archive.write(OUT/name, name)
print(json.dumps(metadata, indent=2))
