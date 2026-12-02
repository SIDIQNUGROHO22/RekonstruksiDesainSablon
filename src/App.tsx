import { useEffect, useRef, useState } from "react";
import {
  exportArtworkFile,
  exportSupportingAsset,
  resolveAssetUrl,
  type ExportFormat,
  type ExportSpec,
} from "./utils/exportArtwork";

type IconName =
  | "grid"
  | "file"
  | "check"
  | "arrow"
  | "download"
  | "expand"
  | "info"
  | "close"
  | "chevron"
  | "layers"
  | "image"
  | "external";
function Icon({
  name,
  size = 18,
  ...props
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  const paths: Record<IconName, React.ReactNode> = {
    grid: (
      <>
        <rect x="3.5" y="3.5" width="6" height="6" rx="1" />
        <rect x="14.5" y="3.5" width="6" height="6" rx="1" />
        <rect x="3.5" y="14.5" width="6" height="6" rx="1" />
        <rect x="14.5" y="14.5" width="6" height="6" rx="1" />
      </>
    ),
    file: (
      <>
        <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8Z" />
        <path d="M14 3v6h5M9 13h6M9 17h6" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    download: (
      <>
        <path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4" />
      </>
    ),
    expand: <path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" />,
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v6m0-10v.1" />
      </>
    ),
    close: <path d="m6 6 12 12M6 18 18 6" />,
    chevron: <path d="m9 5 7 7-7 7" />,
    layers: (
      <>
        <path d="m12 3 10 5-10 5L2 8Zm-9 9 9 5 9-5M3 16l9 5 9-5" />
      </>
    ),
    image: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8" cy="8" r="1.5" />
        <path d="m3 17 5-5 4 4 4-6 5 7" />
      </>
    ),
    external: (
      <>
        <path d="M14 3h7v7m0-7L10 14M10 4H4v16h16v-6" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {paths[name]}
    </svg>
  );
}

const files = [
  {
    title: "PNG transparan",
    type: "PNG",
    description: "Artwork putih · Alpha asli · 600 DPI",
    names: ["polytron_wordmark.png", "polytron_49_innovation.png"],
    size: "2 berkas",
  },
  {
    title: "Vektor editable",
    type: "SVG",
    description: "Bézier · Objek komponen terpisah",
    names: ["polytron_wordmark.svg", "polytron_49_innovation.svg"],
    size: "2 berkas",
  },
  {
    title: "PDF ukuran cetak",
    type: "PDF",
    description: "2 halaman · Tanpa bidang latar",
    names: ["polytron_49_print_ready.pdf"],
    size: "1 berkas",
  },
];
const visualChecks = [
  "Bentuk angka 49 sesuai foto referensi",
  "Ejaan POLYTRON sesuai referensi",
  "Ejaan YEARS OF INNOVATION sesuai",
  "Simbol Polytron bagian bawah sesuai",
  "Proporsi dan detail visual disetujui",
];

const masterExportOptions: Array<{
  format: ExportFormat;
  label: string;
  filename: string;
}> = [
  { format: "SVG", label: "SVG — Master Vektor (.svg)", filename: "polytron-49-master.svg" },
  {
    format: "PNG",
    label: "PNG — Transparan 600 DPI (.png)",
    filename: "polytron-49-transparent.png",
  },
  { format: "PDF", label: "PDF — Vektor Siap Cetak (.pdf)", filename: "polytron-49-print-ready.pdf" },
];

const fileExportSpecs: Record<string, ExportSpec> = {
  "polytron_wordmark.png": { target: "wordmark", format: "PNG", filename: "polytron_wordmark.png" },
  "polytron_49_innovation.png": {
    target: "main",
    format: "PNG",
    filename: "polytron_49_innovation.png",
  },
  "polytron_wordmark.svg": { target: "wordmark", format: "SVG", filename: "polytron_wordmark.svg" },
  "polytron_49_innovation.svg": {
    target: "main",
    format: "SVG",
    filename: "polytron_49_innovation.svg",
  },
  "polytron_49_print_ready.pdf": {
    target: "master",
    format: "PDF",
    filename: "polytron_49_print_ready.pdf",
  },
};

function Artwork({ className = "" }: { className?: string }) {
  return (
    <div className={`artwork ${className}`}>
      <img
        className="wordmark"
        src={resolveAssetUrl("artwork/polytron_wordmark.svg?v=4")}
        alt="POLYTRON, dikonstruksi manual dari referensi visual"
      />
      <img
        className="anniversary"
        src={resolveAssetUrl("artwork/polytron_49_innovation.svg?v=4")}
        alt="Logo anniversary 49, simbol Polytron, dan tulisan YEARS OF INNOVATION"
      />
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState("workspace");
  const [view, setView] = useState("reconstruction");
  const [inspectionPart, setInspectionPart] = useState("main");
  const [inspectionZoom, setInspectionZoom] = useState(800);
  const [background, setBackground] = useState("red");
  const [modal, setModal] = useState<"download" | "guide" | "reference" | null>(null);
  const [reference, setReference] = useState("reference");
  const [expanded, setExpanded] = useState(false);
  const [checks, setChecks] = useState<string[]>([]);
  const [selectedFormat, setSelectedFormat] = useState("Semua berkas");
  const [exportFormat, setExportFormat] = useState<ExportFormat>("SVG");
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!modal) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusable = () =>
      Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button, a[href], input, [tabindex="0"]',
        ) ?? [],
      );
    focusable()[0]?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setModal(null);
      if (event.key !== "Tab") return;
      const elements = focusable();
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKey);
      previousFocus?.focus();
    };
  }, [modal]);

  const openFiles = (format = "Semua berkas") => {
    setSelectedFormat(format);
    if (format === "SVG" || format === "PNG" || format === "PDF") {
      setExportFormat(format);
    }
    setExportStatus(null);
    setModal("download");
  };

  const runExport = async (key: string, formatLabel: string, task: () => Promise<void>) => {
    if (exportingKey) return;
    setExportingKey(key);
    setExportStatus(null);
    try {
      await task();
      setExportStatus({
        type: "success",
        message: "File berhasil disiapkan untuk diunduh.",
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      console.error(`[Export ${formatLabel}]`, error);
      setExportStatus({
        type: "error",
        message: `Gagal mengekspor format ${formatLabel}: ${detail}`,
      });
    } finally {
      setExportingKey(null);
    }
  };

  const handleMasterExport = () => {
    const selected = masterExportOptions.find((opt) => opt.format === exportFormat);
    if (!selected) return;
    void runExport(`master-${selected.format}`, selected.format, () =>
      exportArtworkFile({
        target: "master",
        format: selected.format,
        filename: selected.filename,
      }),
    );
  };
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          className="studio-brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setPage("workspace");
          }}
        >
          <span className="brand-symbol">
            <i />
            <i />
            <i />
          </span>
          RE:FORM<span className="brand-dot">®</span>
        </a>
        <div className="studio-caption">ARTWORK RESTORATION STUDIO</div>
        <div className="project-switch">
          <div className="project-monogram">
            P<span>49</span>
          </div>
          <div>
            <strong>POLYTRON 49</strong>
            <span>Proyek rekonstruksi</span>
          </div>
          <span className="switch-dot" />
        </div>
        <div className="nav-label">PROYEK</div>
        <nav>
          <button
            className={page === "workspace" ? "nav-item active" : "nav-item"}
            onClick={() => setPage("workspace")}
          >
            <Icon name="grid" />
            Ruang kerja
            <span className="active-dot" />
          </button>
          <button
            className={page === "files" ? "nav-item active" : "nav-item"}
            onClick={() => setPage("files")}
          >
            <Icon name="file" />
            Berkas desain<span className="nav-count">5</span>
          </button>
          <button
            className={page === "quality" ? "nav-item active" : "nav-item"}
            onClick={() => setPage("quality")}
          >
            <Icon name="check" />
            Kontrol kualitas
          </button>
        </nav>
        <div className="sidebar-divider" />
        <div className="nav-label reference-label">
          SUMBER REFERENSI <span>02</span>
        </div>
        <button
          className="reference-item"
          onClick={() => {
            setReference("damaged");
            setModal("reference");
          }}
        >
          <img src={resolveAssetUrl("references/damaged.jpg")} alt="" />
          <span>
            <strong>Original rusak</strong>
            <small>Foto 01 · Posisi desain</small>
          </span>
          <Icon name="external" size={14} />
        </button>
        <button
          className="reference-item"
          onClick={() => {
            setReference("reference");
            setModal("reference");
          }}
        >
          <img src={resolveAssetUrl("references/reference.jpg")} alt="" />
          <span>
            <strong>Referensi utuh</strong>
            <small>Foto 02 · Acuan utama</small>
          </span>
          <Icon name="external" size={14} />
        </button>
        <div className="sidebar-bottom">
          <div className="preserve-card">
            <Icon name="layers" size={21} />
            <strong>Desain asli. Tetap asli.</strong>
            <p>
              Direkonstruksi dari referensi,
              <br />
              bukan diinterpretasi ulang.
            </p>
          </div>
          <div className="version">
            <span className="version-dot" />
            Draf rekonstruksi <span>v.04</span>
          </div>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            Proyek <Icon name="chevron" size={12} />
            <span>POLYTRON 49</span>
          </div>
          <div className="top-actions">
            <span className="local-label">
              <span />
              Workspace lokal
            </span>
            <button
              className="icon-button help-button"
              aria-label="Panduan proyek"
              onClick={() => setModal("guide")}
            >
              <Icon name="info" />
            </button>
            <span className="avatar">A</span>
          </div>
        </header>
        <main>
          <section className="page-heading">
            <div>
              <div className="eyebrow">PRESERVING THE ORIGINAL</div>
              <h1>49 tahun, satu identitas.</h1>
              <p>Rekonstruksi artwork POLYTRON 49 Years of Innovation.</p>
            </div>
            <button className="button button-dark" onClick={() => openFiles()}>
              <Icon name="download" size={16} />
              Unduh berkas
              <Icon name="chevron" size={14} />
            </button>
          </section>
          <div className="project-meta">
            <span className="status-pill">
              <span />
              Draf untuk diperiksa
            </span>
            <span className="meta-divider" />
            <span>White ink on red</span>
            <span className="tiny-dot" />
            <span>Konstruksi manual · Tanpa tracing</span>
            <span className="project-number">PRJ—049 / 01</span>
          </div>

          {page === "workspace" && (
            <div className={`workspace-grid ${expanded ? "workspace-expanded" : ""}`}>
              <section className="preview-panel">
                <div className="panel-toolbar">
                  <div className="view-tabs" role="tablist" aria-label="Tampilan desain">
                    {[
                      ["reconstruction", "Rekonstruksi"],
                      ["reference", "Referensi"],
                      ["comparison", "Bandingkan"],
                      ["inspection", "Detail 800%"],
                    ].map(([key, label]) => (
                      <button
                        key={key}
                        role="tab"
                        aria-selected={view === key}
                        className={view === key ? "selected" : ""}
                        onClick={() => setView(key)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <button
                    className="icon-button"
                    aria-label={expanded ? "Perkecil area preview" : "Perbesar area preview"}
                    onClick={() => setExpanded(!expanded)}
                  >
                    <Icon name={expanded ? "close" : "expand"} size={16} />
                  </button>
                </div>
                <div className="canvas-area">
                  {view === "reconstruction" ? (
                    <div className={`print-preview bg-${background}`}>
                      <span className="canvas-kicker">POLYTRON / ANNIVERSARY EDITION</span>
                      <Artwork />
                      <div className="preview-bottom">
                        <span>WHITE ARTWORK</span>
                        <span>49 YEARS OF INNOVATION</span>
                      </div>
                    </div>
                  ) : view === "inspection" ? (
                    <div className="vector-inspection">
                      <div className="inspection-controls">
                        <label>
                          Objek
                          <select
                            value={inspectionPart}
                            onChange={(e) => setInspectionPart(e.target.value)}
                          >
                            <option value="main">Anniversary 49</option>
                            <option value="wordmark">POLYTRON</option>
                          </select>
                        </label>
                        <label>
                          Zoom
                          <select
                            value={inspectionZoom}
                            onChange={(e) => setInspectionZoom(Number(e.target.value))}
                          >
                            {[100, 200, 400, 800].map((z) => (
                              <option key={z} value={z}>
                                {z}%
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <div
                        className={`inspection-scroll bg-${background}`}
                        tabIndex={0}
                        aria-label="Area detail vektor, gulir untuk memeriksa seluruh artwork"
                      >
                        <img
                          style={{
                            width: `${((inspectionPart === "main" ? 88 : 70) * inspectionZoom) / 100}mm`,
                            maxWidth: "none",
                          }}
                          src={resolveAssetUrl(
                            `artwork/${inspectionPart === "main" ? "polytron_49_innovation" : "polytron_wordmark"}.svg?v=4`,
                          )}
                          alt={`Detail vektor ${inspectionPart === "main" ? "49" : "POLYTRON"} pada zoom ${inspectionZoom}%`}
                        />
                      </div>
                      <p>
                        SVG asli dirender pada {inspectionZoom}%. Gulir horizontal dan vertikal
                        untuk memeriksa tepi.
                      </p>
                    </div>
                  ) : view === "reference" ? (
                    <div className="photo-preview">
                      <img
                        src={resolveAssetUrl("references/reference.jpg")}
                        alt="Foto kedua: sablon Polytron 49 yang masih utuh"
                      />
                      <span>FOTO 02 — REFERENSI ASLI</span>
                    </div>
                  ) : (
                    <div className="comparison">
                      <div className="comparison-photo">
                        <img
                          src={resolveAssetUrl("references/reference.jpg")}
                          alt="Sablon asli pada foto kedua"
                        />
                        <span>FOTO 02 · ASLI</span>
                      </div>
                      <div className={`comparison-art bg-${background}`}>
                        <Artwork />
                        <span>REDRAW MANUAL V.04</span>
                      </div>
                    </div>
                  )}
                  <div className="canvas-footer">
                    <span>
                      <span className="preview-live-dot" />
                      {view === "reference"
                        ? "Foto sumber, tanpa perubahan"
                        : "Preview visual · Bukan ukuran aktual"}
                    </span>
                    <div className="swatches" aria-label="Warna latar preview">
                      <span>Latar</span>
                      {[
                        ["red", "Merah"],
                        ["transparent", "Transparan"],
                        ["black", "Hitam"],
                      ].map(([key, label]) => (
                        <button
                          key={key}
                          aria-label={`Latar ${label}`}
                          title={label}
                          aria-pressed={background === key}
                          className={`swatch swatch-${key} ${background === key ? "chosen" : ""}`}
                          onClick={() => {
                            setBackground(key);
                            if (view === "reference") setView("reconstruction");
                          }}
                        >
                          {background === key && <Icon name="check" size={11} />}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="preview-note">
                  <Icon name="info" size={14} />
                  <span>Latar merah hanya untuk preview. Berkas artwork tidak memiliki latar.</span>
                </div>
              </section>
              <aside className="specifications">
                <div className="spec-card">
                  <div className="card-heading">
                    <h2>Spesifikasi cetak</h2>
                    <Icon name="layers" size={16} />
                  </div>
                  <div className="spec-item">
                    <span className="item-index">01</span>
                    <div>
                      <h3>POLYTRON wordmark</h3>
                      <p>Ukuran yang diminta</p>
                    </div>
                  </div>
                  <div className="dimension-row">
                    <strong>
                      7 <small>×</small> 1,85 <span>cm</span>
                    </strong>
                    <span className="outline-tag">WORDMARK</span>
                  </div>
                  <div className="dimension-warning">
                    <Icon name="info" size={14} />
                    <span>
                      Rasio perlu konfirmasi.
                      <br />
                      Hasil proporsional: <b>7 × 0,91 cm.</b>
                    </span>
                  </div>
                  <div className="spec-divider" />
                  <div className="spec-item">
                    <span className="item-index">02</span>
                    <div>
                      <h3>Anniversary graphic</h3>
                      <p>Ukuran artwork akhir</p>
                    </div>
                  </div>
                  <div className="dimension-row">
                    <strong>
                      8,8 <small>×</small> 9,2 <span>cm</span>
                    </strong>
                    <span className="outline-tag">49 YEARS</span>
                  </div>
                  <div className="spec-divider" />
                  <dl className="print-properties">
                    <div>
                      <dt>Warna artwork</dt>
                      <dd>
                        <span className="white-chip" />
                        #FFFFFF
                      </dd>
                    </div>
                    <div>
                      <dt>Background</dt>
                      <dd>
                        Transparan
                        <Icon name="check" size={13} />
                      </dd>
                    </div>
                    <div>
                      <dt>Resolusi PNG</dt>
                      <dd>600 DPI</dd>
                    </div>
                    <div>
                      <dt>Format vektor</dt>
                      <dd>Editable paths</dd>
                    </div>
                  </dl>
                </div>
                <div className="review-card">
                  <div className="review-icon">
                    <Icon name="info" size={19} />
                  </div>
                  <h3>Akurasi di atas segalanya.</h3>
                  <p>
                    Geometri dan seluruh huruf dibangun manual, tanpa tracing otomatis. Konfirmasi
                    proporsi wordmark dan detail sebelum produksi.
                  </p>
                  <button onClick={() => setPage("quality")}>
                    Periksa kontrol kualitas
                    <Icon name="arrow" size={15} />
                  </button>
                </div>
              </aside>
            </div>
          )}

          {page === "quality" && (
            <section className="quality-panel">
              <div className="section-title">
                <div>
                  <span className="eyebrow">QUALITY CONTROL</span>
                  <h2>Periksa sebelum diproduksi.</h2>
                  <p>Pemeriksaan teknis terpisah dari persetujuan visual Anda.</p>
                </div>
                <span className="outline-tag">{checks.length} / 5 VISUAL</span>
              </div>
              <div className="quality-columns">
                <div>
                  <h3>Pemeriksaan teknis</h3>
                  {[
                    "PNG RGBA dengan transparansi asli",
                    "Artwork putih #FFFFFF",
                    "Metadata resolusi 600 DPI",
                    "SVG berisi paths, tanpa raster atau font",
                    "Grafis utama berukuran 8,8 × 9,2 cm",
                  ].map((item) => (
                    <div className="technical-check" key={item}>
                      <span>
                        <Icon name="check" size={14} />
                      </span>
                      {item}
                    </div>
                  ))}
                  <div className="quality-warning">
                    <Icon name="info" />
                    <div>
                      <strong>Ukuran wordmark belum cocok</strong>
                      <p>
                        Rasio foto menghasilkan 7 × 0,91 cm. Ukur ulang tinggi cetak asli atau
                        berikan scan datar untuk memvalidasi ukuran 7 × 1,85 cm.
                      </p>
                    </div>
                  </div>
                </div>
                <div>
                  <h3>Persetujuan visual manual</h3>
                  <p className="quality-intro">
                    Cocokkan dengan Foto 02, lalu tandai bagian yang sudah Anda periksa. Centang ini
                    hanya berlaku selama sesi ini.
                  </p>
                  {visualChecks.map((item) => (
                    <label className="visual-check" key={item}>
                      <input
                        type="checkbox"
                        checked={checks.includes(item)}
                        onChange={() =>
                          setChecks(
                            checks.includes(item)
                              ? checks.filter((c) => c !== item)
                              : [...checks, item],
                          )
                        }
                      />
                      <span>{item}</span>
                    </label>
                  ))}
                  <button
                    className="button button-light"
                    onClick={() => {
                      setPage("workspace");
                      setView("comparison");
                    }}
                  >
                    Buka perbandingan
                    <Icon name="arrow" size={15} />
                  </button>
                </div>
              </div>
              <div className="quality-disclaimer">
                Status tetap draf sampai konflik ukuran dan kecocokan dengan cetakan asli
                dikonfirmasi. Foto tidak menjamin ketepatan seluruh detail atau penempatan fisik di
                kaos.
              </div>
            </section>
          )}

          <section className={`deliverables ${page === "files" ? "files-page" : ""}`}>
            <div className="section-title">
              <div>
                <h2>
                  {page === "files" ? "Berkas rekonstruksi" : "Dari referensi ke berkas desain."}
                </h2>
                <p>Format terpisah, satu identitas. Seluruh berkas berstatus draf pemeriksaan.</p>
              </div>
              <button className="text-button" onClick={() => openFiles()}>
                Lihat semua berkas
                <Icon name="arrow" size={16} />
              </button>
            </div>
            <div className="file-grid">
              {files.map((file) => (
                <button className="file-card" key={file.type} onClick={() => openFiles(file.type)}>
                  <div className={`file-icon file-icon-${file.type.toLowerCase()}`}>
                    <Icon
                      name={file.type === "PNG" ? "image" : file.type === "SVG" ? "layers" : "file"}
                      size={21}
                    />
                    <span>{file.type}</span>
                  </div>
                  <div className="file-card-text">
                    <h3>{file.title}</h3>
                    <p>{file.description}</p>
                    <span>
                      {file.size}
                      <i />
                      {file.type}
                    </span>
                  </div>
                  <Icon className="file-card-download" name="download" size={17} />
                </button>
              ))}
            </div>
            {page === "files" && (
              <div className="files-notice">
                <Icon name="info" />
                <p>
                  Nama PDF mengikuti permintaan awal, tetapi{" "}
                  <strong>bukan pernyataan siap produksi</strong>. Baca catatan dalam paket sebelum
                  mengirim berkas ke penyedia sablon.
                </p>
              </div>
            )}
          </section>
          <footer className="page-footer">
            <span>
              RE:FORM <span> / </span> CRAFTED TO PRESERVE.
            </span>
            <span>Original character. Carefully reconstructed.</span>
          </footer>
        </main>
      </div>

      {modal && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <section
            className={`modal ${modal === "reference" ? "reference-modal" : ""}`}
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  {modal === "download"
                    ? "ARTWORK PACKAGE / V.04"
                    : modal === "reference"
                      ? "SOURCE MATERIAL"
                      : "TENTANG REKONSTRUKSI"}
                </span>
                <h2 id="modal-title">
                  {modal === "download"
                    ? "Berkas untuk diperiksa."
                    : modal === "reference"
                      ? reference === "reference"
                        ? "Foto 02 — Referensi utuh"
                        : "Foto 01 — Original rusak"
                      : "Menjaga bentuk, jujur pada detail."}
                </h2>
              </div>
              <button
                className="icon-button"
                aria-label="Tutup dialog"
                onClick={() => setModal(null)}
              >
                <Icon name="close" size={21} />
              </button>
            </div>
            {modal === "download" ? (
              <>
                <div className="download-alert">
                  <Icon name="info" />
                  <p>
                    <strong>Belum disetujui untuk produksi.</strong> Wordmark dipertahankan pada 7 ×
                    0,91 cm, bukan 7 × 1,85 cm. Konfirmasi ukuran dan konstruksi manual sebelum
                    mencetak.
                  </p>
                </div>
                <div className="export-proof">
                  <img
                    src={resolveAssetUrl("artwork/review/polytron_49_red_preview.png?v=4")}
                    alt="Preview rekonstruksi manual v04, putih pada merah"
                  />
                  <div>
                    <strong>Preview manual v.04</strong>
                    <p>
                      Periksa kurva dan proporsi sebelum memakai berkas. Unduhan berikut adalah
                      draf, bukan final produksi.
                    </p>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => {
                        setModal(null);
                        setPage("workspace");
                        setView("inspection");
                      }}
                    >
                      Periksa pada 800%
                      <Icon name="arrow" size={14} />
                    </button>
                  </div>
                </div>
                <div className="export-selector">
                  <label htmlFor="export-format-select">
                    <span>Ekspor artwork master gabungan (POLYTRON + 49)</span>
                    <select
                      id="export-format-select"
                      value={exportFormat}
                      disabled={Boolean(exportingKey)}
                      onChange={(e) => {
                        setExportFormat(e.target.value as ExportFormat);
                        setExportStatus(null);
                      }}
                    >
                      {masterExportOptions.map((option) => (
                        <option key={option.format} value={option.format}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="button button-dark export-primary-btn"
                    disabled={Boolean(exportingKey)}
                    onClick={handleMasterExport}
                  >
                    <Icon name="download" size={16} />
                    {exportingKey === `master-${exportFormat}`
                      ? `Menyiapkan ${exportFormat}...`
                      : `Unduh ${exportFormat}`}
                  </button>
                </div>
                {exportingKey && (
                  <div className="export-feedback export-feedback-loading" role="status">
                    Sedang memproses dan memverifikasi file unduhan...
                  </div>
                )}
                {exportStatus && (
                  <div
                    className={`export-feedback export-feedback-${exportStatus.type}`}
                    role={exportStatus.type === "error" ? "alert" : "status"}
                  >
                    {exportStatus.message}
                  </div>
                )}
                <div className="download-list">
                  {files
                    .filter(
                      (file) => selectedFormat === "Semua berkas" || selectedFormat === file.type,
                    )
                    .map((file) => (
                      <div key={file.type}>
                        <h3>
                          {file.title}
                          <span>{file.type}</span>
                        </h3>
                        {file.names.map((name) => {
                          const spec = fileExportSpecs[name];
                          const isBusy = exportingKey === name;
                          return (
                            <button
                              type="button"
                              className="download-item-btn"
                              key={name}
                              disabled={Boolean(exportingKey)}
                              onClick={() => {
                                if (!spec) return;
                                void runExport(name, spec.format, () => exportArtworkFile(spec));
                              }}
                            >
                              <span>{isBusy ? `Menyiapkan ${name}...` : name}</span>
                              <Icon name="download" size={16} />
                            </button>
                          );
                        })}
                      </div>
                    ))}
                </div>
                <button
                  type="button"
                  className="readme-link"
                  disabled={Boolean(exportingKey)}
                  onClick={() =>
                    void runExport("readme", "TXT", () =>
                      exportSupportingAsset(
                        "artwork/BACA_SEBELUM_CETAK.txt",
                        "BACA_SEBELUM_CETAK.txt",
                        "text/plain;charset=utf-8",
                      ),
                    )
                  }
                >
                  <Icon name="file" size={15} />
                  {exportingKey === "readme"
                    ? "Menyiapkan catatan..."
                    : "Baca catatan ukuran & keterbatasan"}
                </button>
                <button
                  type="button"
                  className="button button-dark download-all"
                  disabled={Boolean(exportingKey)}
                  onClick={() =>
                    void runExport("zip", "ZIP", () =>
                      exportSupportingAsset(
                        "artwork/polytron_49_proof.zip",
                        "polytron_49_proof.zip",
                        "application/zip",
                      ),
                    )
                  }
                >
                  <Icon name="download" size={17} />
                  {exportingKey === "zip"
                    ? "Menyiapkan paket draf (.zip)..."
                    : "Unduh paket draf (.zip)"}
                </button>
                <p className="modal-footnote">
                  5 berkas desain + catatan teknis. Tidak termasuk foto referensi.
                </p>
              </>
            ) : modal === "reference" ? (
              <>
                <img
                  className="source-image"
                  src={resolveAssetUrl(`references/${reference}.jpg`)}
                  alt={
                    reference === "reference"
                      ? "Foto kedua, desain utuh sebagai acuan utama rekonstruksi"
                      : "Foto pertama, kaos dengan sablon rusak untuk acuan penempatan"
                  }
                />
                <p className="modal-footnote">
                  {reference === "reference"
                    ? "Acuan bentuk asli. Perspektif dan lipatan kain membatasi ketepatan pengukuran."
                    : "Acuan lokasi saja. Jarak penempatan fisik belum diukur."}
                </p>
              </>
            ) : (
              <div className="guide-content">
                <p>
                  Artwork ini dibangun dari koordinat path manual. Foto kedua hanya menjadi acuan
                  visual. Angka <strong>49</strong>, wordmark, bingkai, simbol bawah, dan lettering
                  tidak diganti dengan font atau logo generik.
                </p>
                <h3>Yang sudah dibuat</h3>
                <p>
                  PNG putih dengan alpha dan metadata 600 DPI, SVG berbasis paths yang dapat diedit,
                  serta PDF vektor dua halaman tanpa bidang latar.
                </p>
                <h3>Yang perlu dikonfirmasi</h3>
                <p>
                  Rasio wordmark pada foto tidak sesuai dengan ukuran 7 × 1,85 cm. Kami membangun
                  proporsi berdasarkan acuan visual, menghasilkan sekitar 7 × 0,91 cm. Kecocokan
                  detail masih perlu dicocokkan dengan cetakan asli. Ini bukan master resmi dari
                  pemilik merek.
                </p>
                <div className="download-alert">
                  <Icon name="info" />
                  <p>
                    Untuk finalisasi yang akurat, gunakan foto tegak lurus atau scan datar bersama
                    penggaris. Jangan melakukan stretching untuk mengejar ukuran.
                  </p>
                </div>
                <button
                  className="button button-dark"
                  onClick={() => {
                    setModal(null);
                    setPage("quality");
                  }}
                >
                  Buka kontrol kualitas
                  <Icon name="arrow" size={16} />
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
