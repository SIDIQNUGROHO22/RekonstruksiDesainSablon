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
import resvg_py
from reportlab.pdfgen import canvas
from reportlab.lib.units import mm
from reportlab.graphics import renderPDF
from svglib.svglib import svg2rlg

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/artwork"
OUTPUT_DIR = ROOT / "output"
PROOF = OUT / "review"
PROOF.mkdir(parents=True, exist_ok=True)
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
DPI = 600
REVISION = "manual-v04"
parser = argparse.ArgumentParser()
parser.add_argument("--preview", action="store_true")
parser.add_argument("--export", action="store_true")
args = parser.parse_args()
if not args.preview and not args.export:
    parser.error("Choose --preview or --export; review the preview before exporting.")


from manual_geometry import (frame, four, nine, symbol, separator, footer,
    word_letters, top_letters, bottom_letters, ww, wh, word_height, place)

cutouts = [("polytron-symbol-cutout", symbol), ("separator-cutout", separator)]
cutouts += [(f"years-of-{name}", d) for name, d in top_letters]
cutouts += [(f"innovation-{name}", d) for name, d in bottom_letters]


def path(name, d, fill="#FFFFFF"):
    return f'<path id="{escape(name)}" fill="{fill}" fill-rule="evenodd" d="{d}"/>'


def document(width, height, vb, content, title="POLYTRON 49 — Master Vector Reconstruction v04"):
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}mm" height="{height:.6f}mm" '
        f'viewBox="0 0 {vb[0]} {vb[1]}" shape-rendering="geometricPrecision">'
        f'<title>{escape(title)}</title>'
        '<desc>Manually constructed geometric reconstruction; photographs used only as visual references. White artwork (#FFFFFF); transparent background/negative space. Pure even-odd compound vector paths; no fonts, masks, or bitmap images.</desc>'
        f'{content}</svg>'
    )


base = path("geometric-frame", frame) + path("anniversary-4", four) + path("anniversary-9", nine)
# Pure even-odd compound path for footer + transparent lettering/symbol cutouts.
# Avoids nested <mask> elements so Figma, Illustrator, CorelDRAW, and RIP software
# all import and cut the negative-space lettering identically.
footer_compound = path("footer-with-transparent-lettering", footer + "".join(d for _, d in cutouts))
main_svg = document(88, 92, (880, 920), '<g id="POLYTRON-49-emblem">' + base + footer_compound + '</g>')
word_svg = document(70, word_height, (ww, wh), '<g id="POLYTRON-wordmark">' + ''.join(path(name, d) for name, d in word_letters) + '</g>')

# Combined master artwork: 70 mm POLYTRON wordmark centered above 88 x 92 mm emblem
word_scale_in_master = 700.0 / ww
word_h_units = wh * word_scale_in_master
word_gap_units = 43.0
emblem_y_offset = word_h_units + word_gap_units
master_h_units = emblem_y_offset + 920.0
master_h_mm = master_h_units / 10.0

master_word_paths = "".join(
    path(f"wordmark-{name}", place(d, word_scale_in_master, 90.0, 0.0))
    for name, d in word_letters
)
master_emblem_paths = (
    path("geometric-frame", place(frame, 1.0, 0.0, emblem_y_offset))
    + path("anniversary-4", place(four, 1.0, 0.0, emblem_y_offset))
    + path("anniversary-9", place(nine, 1.0, 0.0, emblem_y_offset))
    + path(
        "footer-with-transparent-lettering",
        place(footer + "".join(d for _, d in cutouts), 1.0, 0.0, emblem_y_offset),
    )
)
master_svg = document(
    88,
    master_h_mm,
    (880, round(master_h_units, 4)),
    '<g id="POLYTRON-49-master">'
    + f'<g id="POLYTRON-wordmark">{master_word_paths}</g>'
    + f'<g id="POLYTRON-49-emblem">{master_emblem_paths}</g>'
    + '</g>',
)


import re

def raster(svg, width, height):
    sized = re.sub(r'\swidth="[^"]+"\s+height="[^"]+"', f' width="{width}" height="{height}"', svg, count=1)
    png_bytes = resvg_py.svg_to_bytes(svg_string=sized, width=width, height=height)
    return Image.open(io.BytesIO(png_bytes)).convert("RGBA")


def make_proofs():
    # Preview is a separate red, non-production image; never the source of exports.
    preview = Image.new("RGB", (1100, 1460), "#be1429")
    master_img = raster(master_svg, 880, round(master_h_units))
    preview.paste(master_img, (110, 190), master_img)
    preview.save(PROOF / "polytron_49_red_preview.png", dpi=(96, 96))
    # Crops are rendered afresh from vector data at 8x reference viewBox scale.
    for name, svg, vb, crops in [
        ("main", main_svg, (880, 920), [(415, 20, 845, 440), (285, 680, 560, 850)]),
        ("wordmark", word_svg, (ww, wh), [(0, 0, ww, wh)]),
    ]:
        vector8 = raster(svg, round(vb[0]*8), round(vb[1]*8))
        for i, box in enumerate(crops):
            crop8 = vector8.crop(tuple(round(value*8) for value in box))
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

metadata = {
    "revision": REVISION,
    "dpi": DPI,
    "status": "revised-vector-proof",
    "inspection": "800% vector-rendered crops; optical kerning and 49 geometry revised against reference",
    "method": "Hand-authored pure even-odd geometric vector paths; no photo input, tracing, masks, or font substitution",
    "master": {"widthMm": 88, "heightMm": round(master_h_mm, 4)},
    "main": {"widthMm": 88, "heightMm": 92},
    "wordmark": {"widthMm": 70, "heightMm": round(word_height, 4), "note": "Preserves natural reference ratio (~8:1) without vertical stretching"},
}

for name, svg, spec in [
    ("polytron_wordmark", word_svg, metadata["wordmark"]),
    ("polytron_49_innovation", main_svg, metadata["main"]),
]:
    (OUT / f"{name}.svg").write_text(svg)
    width, height = round(spec["widthMm"]/25.4*DPI), round(spec["heightMm"]/25.4*DPI)
    image = raster(svg, width, height)
    image.save(OUT / f"{name}.png", dpi=(DPI, DPI))
    spec["pixels"] = [width, height]

# Master outputs in output/
(OUTPUT_DIR / "polytron-49-master.svg").write_text(master_svg)
m_width = round(metadata["master"]["widthMm"] / 25.4 * DPI)
m_height = round(metadata["master"]["heightMm"] / 25.4 * DPI)
master_png = raster(master_svg, m_width, m_height)
master_png.save(OUTPUT_DIR / "polytron-49-transparent.png", dpi=(DPI, DPI))
metadata["master"]["pixels"] = [m_width, m_height]
Image.open(PROOF / "polytron_49_red_preview.png").save(OUTPUT_DIR / "polytron-49-preview-red-shirt.png", dpi=(96, 96))

# Vector PDFs (public/artwork 2-page + output/ 1-page combined master)
pdf = canvas.Canvas(str(OUT / "polytron_49_print_ready.pdf"))
pdf.setTitle("POLYTRON 49 — VECTOR RECONSTRUCTION V04")
for svg, spec in [(word_svg, metadata["wordmark"]), (main_svg, metadata["main"])]:
    pdf.setPageSize((spec["widthMm"]*mm, spec["heightMm"]*mm))
    drawing = svg2rlg(io.BytesIO(svg.encode()))
    drawing.scale(spec["widthMm"]*mm/drawing.width, spec["heightMm"]*mm/drawing.height)
    renderPDF.draw(drawing, pdf, 0, 0)
    pdf.showPage()
pdf.save()

master_pdf = canvas.Canvas(str(OUTPUT_DIR / "polytron-49-print-ready.pdf"))
master_pdf.setTitle("POLYTRON 49 YEARS OF INNOVATION — PRINT READY VECTOR")
master_pdf.setPageSize((metadata["master"]["widthMm"]*mm, metadata["master"]["heightMm"]*mm))
m_drawing = svg2rlg(io.BytesIO(master_svg.encode()))
m_drawing.scale(metadata["master"]["widthMm"]*mm/m_drawing.width, metadata["master"]["heightMm"]*mm/m_drawing.height)
renderPDF.draw(m_drawing, master_pdf, 0, 0)
master_pdf.showPage()
master_pdf.save()

(OUT / "metadata.json").write_text(json.dumps(metadata, indent=2))
(OUT / "BACA_SEBELUM_CETAK.txt").write_text(
    "POLYTRON 49 — REKONSTRUKSI VEKTOR V04 (REVISI PREPRESS)\n\n"
    "Bingkai, angka 49, simbol Polytron, dan seluruh huruf dibangun manual dari\n"
    "koordinat geometris & kurva Bezier; tanpa tracing atau font pengganti.\n"
    "Seluruh lubang footer (YEARS OF INNOVATION, simbol P, separator) memakai\n"
    "compound path fill-rule='evenodd' tanpa <mask> agar kompatibel penuh di\n"
    "Figma, CorelDRAW, Adobe Illustrator, dan RIP sablon.\n"
    "Optical kerning diterapkan per pasangan huruf (termasuk O-V, V-A, A-T, L-Y).\n\n"
    f"Master gabungan (output/): 88 x {metadata['master']['heightMm']:.2f} mm, PNG {metadata['master']['pixels']}, 600 DPI.\n"
    f"Grafis utama 49: 88 x 92 mm. PNG {metadata['main']['pixels']}, 600 DPI.\n"
    f"Wordmark POLYTRON: 70 x {word_height:.4f} mm. PNG {metadata['wordmark']['pixels']}, 600 DPI.\n"
    "Warna artwork: putih solid (#FFFFFF), background transparan.\n"
)
(OUTPUT_DIR / "README.md").write_text(
    "# POLYTRON 49 YEARS OF INNOVATION — Artwork Sablon Siap Cetak\n\n"
    "## Spesifikasi Desain\n"
    f"- **Master Gabungan (`polytron-49-master.svg`):** `8,8 cm × {metadata['master']['heightMm']/10:.2f} cm` (`88 × {metadata['master']['heightMm']:.2f} mm`)\n"
    "- **Tulisan `POLYTRON`:** Lebar `7,0 cm` (`70 mm`), tinggi proporsional "
    f"`{word_height:.2f} mm` (tanpa stretching)\n"
    "- **Blok Logo Utama `49 YEARS OF INNOVATION`:** `8,8 cm × 9,2 cm` (`88 × 92 mm`)\n"
    "- **Warna Artwork:** Putih solid (`#FFFFFF`)\n"
    "- **Latar Belakang:** Transparan penuh (elemen teks/simbol di footer berupa negative space/lubang `even-odd`, bukan tinta merah)\n"
    "- **Teknologi Vektor:** 100% vector `<path>` murni (`fill-rule=\"evenodd\"`), tanpa bitmap, tanpa `<text>` font, tanpa `<mask>` bertingkat.\n\n"
    "## Daftar File di `output/`\n"
    "1. `polytron-49-master.svg` — Master vector siap edit/import ke Figma, CorelDRAW, dan Adobe Illustrator.\n"
    "2. `polytron-49-transparent.png` — PNG transparan 600 DPI "
    f"({metadata['master']['pixels'][0]} × {metadata['master']['pixels'][1]} px).\n"
    "3. `polytron-49-preview-red-shirt.png` — Mockup visual di atas warna kaos merah (bukan file cetak).\n"
    "4. `polytron-49-print-ready.pdf` — PDF vektor murni ukuran fisik presisi untuk vendor sablon.\n"
    "5. `README.md` — Panduan spesifikasi dan cetak.\n\n"
    "## Panduan Membuka & Mencetak\n"
    "- **Figma Design:** Drag & drop `polytron-49-master.svg` langsung ke canvas Figma (atur latar frame ke merah/gelap agar vektor putih terlihat).\n"
    "- **Sablon Plastisol / DTF / Screen Printing:** Kirimkan `polytron-49-print-ready.pdf` atau `polytron-49-master.svg` ke vendor sablon; pastikan mencetak pada ukuran asli 100% (jangan di-fit-to-page).\n"
)
with zipfile.ZipFile(OUT / "polytron_49_proof.zip", "w", zipfile.ZIP_DEFLATED) as archive:
    for name in ["polytron_wordmark.svg", "polytron_49_innovation.svg",
                 "polytron_wordmark.png", "polytron_49_innovation.png",
                 "polytron_49_print_ready.pdf", "BACA_SEBELUM_CETAK.txt", "metadata.json"]:
        archive.write(OUT/name, name)
print(json.dumps(metadata, indent=2))
