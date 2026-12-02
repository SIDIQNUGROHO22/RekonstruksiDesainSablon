export type ExportFormat = "SVG" | "PNG" | "PDF";
export type ExportTarget = "master" | "wordmark" | "main";

export interface ExportSpec {
  target: ExportTarget;
  format: ExportFormat;
  filename: string;
}

const DPI = 600;
const MM_TO_PT = 72 / 25.4;
const WORDMARK_GAP_UNITS = 43.0; // Matches 4.3 mm gap in reference proportion

interface ParsedSvg {
  widthMm: number;
  heightMm: number;
  vbWidth: number;
  vbHeight: number;
  paths: Array<{ id: string; d: string; fill: string }>;
}

/** Resolve an asset path safely against Vite's configured BASE_URL. */
export function resolveAssetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || "/";
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  const normalizedPath = relativePath.startsWith("/") ? relativePath.slice(1) : relativePath;
  return `${normalizedBase}${normalizedPath}`;
}

function parseMm(raw: string | null, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseFloat(raw.replace("mm", "").trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Parse SVG markup into dimensions and vector path entries. */
export function parseSvgMarkup(svgText: string): ParsedSvg {
  const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");
  const parseError = doc.querySelector("parsererror");
  if (parseError) {
    throw new Error("Struktur SVG tidak valid saat diparsing.");
  }
  const svgEl = doc.documentElement;
  if (!svgEl || svgEl.tagName.toLowerCase() !== "svg") {
    throw new Error("Dokumen sumber bukan elemen SVG yang valid.");
  }

  const viewBoxParts = (svgEl.getAttribute("viewBox") || "")
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (viewBoxParts.length !== 4 || viewBoxParts.some((n) => !Number.isFinite(n))) {
    throw new Error("Atribut viewBox SVG tidak lengkap.");
  }

  const vbWidth = viewBoxParts[2];
  const vbHeight = viewBoxParts[3];
  const widthMm = parseMm(svgEl.getAttribute("width"), vbWidth / 10);
  const heightMm = parseMm(svgEl.getAttribute("height"), vbHeight / 10);

  const pathNodes = Array.from(svgEl.querySelectorAll("path"));
  if (pathNodes.length === 0) {
    throw new Error("Tidak ada elemen vektor <path> di dalam SVG.");
  }

  const paths = pathNodes.map((node, index) => ({
    id: node.getAttribute("id") || `path-${index + 1}`,
    d: node.getAttribute("d") || "",
    fill: node.getAttribute("fill") || "#FFFFFF",
  }));

  return { widthMm, heightMm, vbWidth, vbHeight, paths };
}

/** Bake uniform scale and translation into SVG path coordinates (supports M,L,H,V,C,Q,Z). */
export function transformPathD(d: string, scale: number, tx: number, ty: number): string {
  const tokens = d.match(/[MLHVQCZmlhvqcz]|-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/g);
  if (!tokens) return "";

  const out: string[] = [];
  let cmd = "";
  let coordIndex = 0;

  for (const token of tokens) {
    if (/^[A-Za-z]$/.test(token)) {
      cmd = token;
      coordIndex = 0;
      out.push(token);
      continue;
    }

    const num = Number.parseFloat(token);
    const isRelative = cmd === cmd.toLowerCase();
    const offsetX = isRelative ? 0 : tx;
    const offsetY = isRelative ? 0 : ty;

    if (cmd === "H" || cmd === "h") {
      out.push((num * scale + offsetX).toFixed(4));
    } else if (cmd === "V" || cmd === "v") {
      out.push((num * scale + offsetY).toFixed(4));
    } else {
      const isX = coordIndex % 2 === 0;
      out.push((num * scale + (isX ? offsetX : offsetY)).toFixed(4));
    }
    coordIndex += 1;
  }

  return out.join(" ");
}

/** Combine wordmark (70 mm) and 49 emblem (88 x 92 mm) into one master vector SVG. */
export function buildMasterSvg(wordmarkSvgText: string, mainSvgText: string): string {
  const word = parseSvgMarkup(wordmarkSvgText);
  const main = parseSvgMarkup(mainSvgText);

  const wordScale = 700 / word.vbWidth;
  const wordHeightUnits = word.vbHeight * wordScale;
  const emblemOffsetY = wordHeightUnits + WORDMARK_GAP_UNITS;
  const masterHeightUnits = emblemOffsetY + main.vbHeight;
  const masterHeightMm = masterHeightUnits / 10;

  const wordPaths = word.paths
    .map(
      (p) =>
        `<path id="wordmark-${p.id}" fill="${p.fill}" fill-rule="evenodd" d="${transformPathD(p.d, wordScale, 90, 0)}"/>`,
    )
    .join("");

  const emblemPaths = main.paths
    .map(
      (p) =>
        `<path id="${p.id}" fill="${p.fill}" fill-rule="evenodd" d="${transformPathD(p.d, 1, 0, emblemOffsetY)}"/>`,
    )
    .join("");

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="88mm" height="${masterHeightMm.toFixed(6)}mm" ` +
    `viewBox="0 0 880 ${masterHeightUnits.toFixed(4)}" shape-rendering="geometricPrecision">` +
    `<title>POLYTRON 49 YEARS OF INNOVATION — Master Vector</title>` +
    `<desc>Reconstructed pure vector artwork (#FFFFFF on transparent background). Wordmark 70 mm wide; main 49 emblem 88 x 92 mm.</desc>` +
    `<g id="POLYTRON-49-master">` +
    `<g id="POLYTRON-wordmark">${wordPaths}</g>` +
    `<g id="POLYTRON-49-emblem">${emblemPaths}</g>` +
    `</g></svg>`
  );
}

/** Convert an SVG path string (M,L,H,V,C,Q,Z) into PDF content stream operators. */
function pathDToPdfOperators(d: string, scaleX: number, scaleY: number, pageHeightPt: number): string {
  const tokens = d.match(/[MLHVQCZ]|-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/g);
  if (!tokens) return "";

  const fmt = (n: number) => n.toFixed(4);
  const toX = (x: number) => x * scaleX;
  const toY = (y: number) => pageHeightPt - y * scaleY;

  const ops: string[] = [];
  let i = 0;
  let cmd = "";
  let curX = 0;
  let curY = 0;
  let startX = 0;
  let startY = 0;

  const nextNum = () => Number.parseFloat(tokens[i++]);

  while (i < tokens.length) {
    if (/^[A-Za-z]$/.test(tokens[i])) {
      cmd = tokens[i++];
      if (cmd === "Z") {
        ops.push("h");
        curX = startX;
        curY = startY;
      }
      continue;
    }

    if (cmd === "M") {
      const x = nextNum();
      const y = nextNum();
      ops.push(`${fmt(toX(x))} ${fmt(toY(y))} m`);
      curX = x;
      curY = y;
      startX = x;
      startY = y;
      cmd = "L";
    } else if (cmd === "L") {
      const x = nextNum();
      const y = nextNum();
      ops.push(`${fmt(toX(x))} ${fmt(toY(y))} l`);
      curX = x;
      curY = y;
    } else if (cmd === "H") {
      const x = nextNum();
      ops.push(`${fmt(toX(x))} ${fmt(toY(curY))} l`);
      curX = x;
    } else if (cmd === "V") {
      const y = nextNum();
      ops.push(`${fmt(toX(curX))} ${fmt(toY(y))} l`);
      curY = y;
    } else if (cmd === "C") {
      const x1 = nextNum();
      const y1 = nextNum();
      const x2 = nextNum();
      const y2 = nextNum();
      const x = nextNum();
      const y = nextNum();
      ops.push(
        `${fmt(toX(x1))} ${fmt(toY(y1))} ${fmt(toX(x2))} ${fmt(toY(y2))} ${fmt(toX(x))} ${fmt(toY(y))} c`,
      );
      curX = x;
      curY = y;
    } else if (cmd === "Q") {
      const qx = nextNum();
      const qy = nextNum();
      const x = nextNum();
      const y = nextNum();
      const c1x = curX + (2 / 3) * (qx - curX);
      const c1y = curY + (2 / 3) * (qy - curY);
      const c2x = x + (2 / 3) * (qx - x);
      const c2y = y + (2 / 3) * (qy - y);
      ops.push(
        `${fmt(toX(c1x))} ${fmt(toY(c1y))} ${fmt(toX(c2x))} ${fmt(toY(c2y))} ${fmt(toX(x))} ${fmt(toY(y))} c`,
      );
      curX = x;
      curY = y;
    } else {
      throw new Error(`Perintah path SVG tidak didukung untuk ekspor PDF: ${cmd}`);
    }
  }

  return ops.join("\n");
}

/** Generate a valid multi-page or single-page pure-vector PDF 1.4 Blob from SVG sources. */
export function buildVectorPdfBlob(svgPages: ParsedSvg[]): Blob {
  if (svgPages.length === 0) {
    throw new Error("Tidak ada halaman vektor untuk dibuat menjadi PDF.");
  }

  const encoder = new TextEncoder();
  const chunks: string[] = ["%PDF-1.4\n"];
  const offsets: number[] = [0];
  let byteLength = encoder.encode(chunks[0]).length;

  const pushObject = (id: number, body: string) => {
    offsets[id] = byteLength;
    const text = `${id} 0 obj\n${body}\nendobj\n`;
    chunks.push(text);
    byteLength += encoder.encode(text).length;
  };

  // Object 1: Catalog, Object 2: Pages, then (Page + Content) pairs starting at 3
  const pageIds: number[] = [];
  const pageCount = svgPages.length;
  for (let idx = 0; idx < pageCount; idx++) {
    pageIds.push(3 + idx * 2);
  }

  pushObject(1, "<< /Type /Catalog /Pages 2 0 R >>");
  pushObject(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageCount} >>`);

  svgPages.forEach((page, idx) => {
    const pageObjId = 3 + idx * 2;
    const contentObjId = pageObjId + 1;
    const widthPt = page.widthMm * MM_TO_PT;
    const heightPt = page.heightMm * MM_TO_PT;
    const scaleX = widthPt / page.vbWidth;
    const scaleY = heightPt / page.vbHeight;

    const streamLines = ["1 1 1 rg"];
    for (const p of page.paths) {
      const pathOps = pathDToPdfOperators(p.d, scaleX, scaleY, heightPt);
      if (pathOps) {
        streamLines.push(pathOps);
        streamLines.push("f*");
      }
    }
    const stream = streamLines.join("\n");
    const streamBytes = encoder.encode(stream).length;

    pushObject(
      pageObjId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${widthPt.toFixed(4)} ${heightPt.toFixed(4)}] /Contents ${contentObjId} 0 R >>`,
    );
    pushObject(contentObjId, `<< /Length ${streamBytes} >>\nstream\n${stream}\nendstream`);
  });

  const xrefOffset = byteLength;
  const totalObjects = offsets.length;
  const xrefRows = ["xref\n", `0 ${totalObjects}\n`, "0000000000 65535 f \n"];
  for (let id = 1; id < totalObjects; id++) {
    xrefRows.push(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  }
  xrefRows.push(`trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);
  chunks.push(xrefRows.join(""));

  return new Blob(chunks, { type: "application/pdf" });
}

/** Rasterize a pure vector SVG onto a transparent high-DPI HTML5 canvas as PNG. */
export async function renderSvgToPngBlob(svgText: string, widthMm: number, heightMm: number): Promise<Blob> {
  const widthPx = Math.round((widthMm / 25.4) * DPI);
  const heightPx = Math.round((heightMm / 25.4) * DPI);
  if (widthPx <= 0 || heightPx <= 0) {
    throw new Error("Dimensi target PNG tidak valid.");
  }

  // Ensure pixel dimensions match the canvas explicitly so browsers preserve crisp high-DPI scale.
  const sizedSvg = svgText
    .replace(/\swidth="[^"]+"/, ` width="${widthPx}"`)
    .replace(/\sheight="[^"]+"/, ` height="${heightPx}"`);
  const svgBlob = new Blob([sizedSvg], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Gagal merender SVG ke gambar PNG pada canvas."));
      image.src = svgUrl;
    });
    if (typeof img.decode === "function") {
      await img.decode().catch(() => undefined);
    }

    const canvas = document.createElement("canvas");
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Konteks 2D canvas tidak tersedia di browser.");
    }
    ctx.clearRect(0, 0, widthPx, heightPx);
    ctx.drawImage(img, 0, 0, widthPx, heightPx);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob || blob.size === 0) {
          reject(new Error("Hasil konversi PNG kosong (0 bytes)."));
          return;
        }
        resolve(blob);
      }, "image/png");
    });

    return pngBlob;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

async function fetchTextAsset(relativePath: string): Promise<string> {
  const response = await fetch(resolveAssetUrl(relativePath), { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Gagal memuat aset ${relativePath} (HTTP ${response.status}).`);
  }
  const text = await response.text();
  if (!text.trim()) {
    throw new Error(`Isi aset ${relativePath} kosong.`);
  }
  return text;
}

async function fetchBinaryAsset(relativePath: string, mimeType: string): Promise<Blob> {
  const response = await fetch(resolveAssetUrl(relativePath), { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Gagal mengunduh berkas ${relativePath} (HTTP ${response.status}).`);
  }
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength === 0) {
    throw new Error(`Berkas ${relativePath} berukuran 0 bytes.`);
  }
  return new Blob([buffer], { type: mimeType });
}

/** Trigger a safe browser download from a Blob without premature URL revocation. */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  if (!blob || blob.size === 0) {
    throw new Error(`Berkas ${filename} kosong (0 KB) dan tidak dapat diunduh.`);
  }
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 15_000);
}

/** Export artwork in SVG, PNG, or PDF using genuine vector paths and verified Blob output. */
export async function exportArtworkFile(spec: ExportSpec): Promise<void> {
  const [wordmarkSvg, mainSvg] = await Promise.all([
    fetchTextAsset("artwork/polytron_wordmark.svg"),
    fetchTextAsset("artwork/polytron_49_innovation.svg"),
  ]);

  const targetSvg =
    spec.target === "wordmark"
      ? wordmarkSvg
      : spec.target === "main"
        ? mainSvg
        : buildMasterSvg(wordmarkSvg, mainSvg);

  const parsedTarget = parseSvgMarkup(targetSvg);

  if (spec.format === "SVG") {
    const blob = new Blob([targetSvg], { type: "image/svg+xml;charset=utf-8" });
    triggerBlobDownload(blob, spec.filename);
    return;
  }

  if (spec.format === "PNG") {
    const blob = await renderSvgToPngBlob(targetSvg, parsedTarget.widthMm, parsedTarget.heightMm);
    triggerBlobDownload(blob, spec.filename);
    return;
  }

  if (spec.format === "PDF") {
    const pages =
      spec.target === "master" && spec.filename === "polytron_49_print_ready.pdf"
        ? [parseSvgMarkup(wordmarkSvg), parseSvgMarkup(mainSvg)]
        : [parsedTarget];
    const blob = buildVectorPdfBlob(pages);
    triggerBlobDownload(blob, spec.filename);
    return;
  }

  throw new Error(`Format ${spec.format} tidak didukung.`);
}

/** Download supporting text/archive package files via Blob URL. */
export async function exportSupportingAsset(relativePath: string, filename: string, mimeType: string): Promise<void> {
  const blob = await fetchBinaryAsset(relativePath, mimeType);
  triggerBlobDownload(blob, filename);
}
