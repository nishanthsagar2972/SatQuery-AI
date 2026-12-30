import { useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Layers,
  Eye,
  EyeOff,
  Download,
  ScanSearch,
  Loader2,
  AlertTriangle,
  Info,
  Sparkles,
} from 'lucide-react';

const MASK_OPTIONS = [
  { id: 'combined', label: 'All Masks', color: 'bg-sky-400' },
  { id: 'vegetation', label: 'Vegetation', color: 'bg-emerald-400' },
  { id: 'water', label: 'Water', color: 'bg-cyan-400' },
  { id: 'built_up', label: 'Built-up', color: 'bg-orange-400' },
];

export default function ImageViewer({
  uploadedImage,
  isAnalyzing,
  detectionsResult,
  isDetecting,
  detectError,
  onRunDetection,
}) {
  const [zoom, setZoom] = useState(1);
  const [showOverlay, setShowOverlay] = useState(true);
  const [activeMask, setActiveMask] = useState('combined');
  const [showSpectralBoxes, setShowSpectralBoxes] = useState(false);
  const [showMlBoxes, setShowMlBoxes] = useState(true);

  if (!uploadedImage) {
    return (
      <div className="glass-card flex min-h-[340px] flex-col items-center justify-center rounded-2xl p-8 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-sky-400/20 bg-sky-500/10 text-sky-300/70">
          <Layers className="h-8 w-8" />
        </div>
        <h3 className="font-display text-lg font-semibold text-white">
          Satellite Image Viewer
        </h3>
        <p className="mt-1.5 max-w-sm text-sm text-slate-400">
          Upload a satellite image to inspect it with zoom controls, real OpenCV RGB spectral
          masks, and optional Grounding DINO zero-shot object detection.
        </p>
      </div>
    );
  }

  const spectral = uploadedImage.spectral;
  const overlaySrc = spectral?.overlays?.[activeMask];
  const spectralRegions = spectral?.spectral_regions || [];
  const mlDetections = detectionsResult?.detections || [];
  const landCover = spectral?.land_cover_estimates;

  const handleDownloadAnnotated = () => {
    const dataUrl = spectral?.downloadable_annotated_png;
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    const baseName = (uploadedImage.metadata?.filename || 'satellite').replace(/\.[^.]+$/, '');
    link.download = `${baseName}-satquery-spectral.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="glass-card overflow-hidden rounded-2xl">
      {/* Toolbar Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/15 bg-slate-900/50 px-4 py-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4.5 w-4.5 text-sky-400" />
          <h3 className="font-display text-sm font-semibold text-white">
            Visual Analysis &amp; Highlighting
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            disabled={zoom <= 1}
            className="rounded-lg border border-sky-400/20 bg-slate-800/70 p-1.5 text-slate-200 transition hover:bg-slate-700 disabled:opacity-40"
            title="Zoom out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-[46px] text-center font-mono text-xs text-sky-200">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.25).toFixed(2))))}
            disabled={zoom >= 3.5}
            className="rounded-lg border border-sky-400/20 bg-slate-800/70 p-1.5 text-slate-200 transition hover:bg-slate-700 disabled:opacity-40"
            title="Zoom in"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="rounded-lg border border-sky-400/20 bg-slate-800/70 p-1.5 text-slate-200 transition hover:bg-slate-700"
            title="Reset zoom"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <div className="mx-1 h-5 w-px bg-sky-400/20" />

          <button
            type="button"
            onClick={() => setShowOverlay((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              showOverlay
                ? 'border-sky-400/40 bg-sky-500/20 text-sky-200'
                : 'border-white/10 bg-slate-800/60 text-slate-400 hover:text-white'
            }`}
            title="Toggle annotation layers"
          >
            {showOverlay ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {showOverlay ? 'Annotations On' : 'Annotations Off'}
          </button>

          {spectral?.downloadable_annotated_png && (
            <button
              type="button"
              onClick={handleDownloadAnnotated}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20"
              title="Download annotated spectral image"
            >
              <Download className="h-3.5 w-3.5" />
              Export PNG
            </button>
          )}
        </div>
      </div>

      {/* Mask Selector Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/10 bg-[#050c21]/70 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {MASK_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setActiveMask(opt.id);
                setShowOverlay(true);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                activeMask === opt.id && showOverlay
                  ? 'border-sky-400/45 bg-sky-500/20 text-white'
                  : 'border-white/10 bg-slate-900/60 text-slate-400 hover:border-white/25 hover:text-slate-200'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${opt.color}`} />
              {opt.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setShowSpectralBoxes((v) => !v)}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
              showSpectralBoxes
                ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                : 'border-white/10 bg-slate-900/60 text-slate-400 hover:text-slate-200'
            }`}
          >
            Spectral Regions ({spectralRegions.length})
          </button>
        </div>

        {/* Optional Genuine Zero-Shot Detector Trigger */}
        <button
          type="button"
          onClick={onRunDetection}
          disabled={isDetecting}
          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/35 bg-indigo-500/15 px-3 py-1.5 text-[11px] font-semibold text-indigo-200 transition hover:bg-indigo-500/25 disabled:opacity-50"
          title="Runs optional Hugging Face Grounding DINO model for real bounding-box detection"
        >
          {isDetecting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ScanSearch className="h-3.5 w-3.5" />
          )}
          {isDetecting ? 'Detecting...' : 'AI Object Detection'}
        </button>
      </div>

      {/* Main Zoomable Canvas */}
      <div className="relative max-h-[470px] overflow-auto bg-[#020612] p-3">
        <div
          className="relative mx-auto w-fit origin-top-left transition-transform duration-200"
          style={{
            width: `${Math.round(zoom * 100)}%`,
            maxWidth: zoom === 1 ? '100%' : 'none',
          }}
        >
          <div className="relative overflow-hidden rounded-xl border border-sky-400/20">
            <img
              src={uploadedImage.localPreviewUrl || uploadedImage.previewUrl}
              alt="Satellite image for analysis"
              className="block h-auto w-full select-none object-contain"
              draggable={false}
            />

            {/* OpenCV Spectral Mask Overlay */}
            {showOverlay && overlaySrc && (
              <img
                src={overlaySrc}
                alt="OpenCV RGB spectral segmentation overlay"
                className="pointer-events-none absolute inset-0 h-full w-full object-fill opacity-85 transition-opacity"
                draggable={false}
              />
            )}

            {/* Real Spectral Contour Region Boxes (explicitly heuristic) */}
            {showOverlay &&
              showSpectralBoxes &&
              spectralRegions.map((reg, idx) => {
                const [x1, y1, x2, y2] = reg.box_normalized;
                return (
                  <div
                    key={`spec-${idx}`}
                    style={{
                      left: `${x1 * 100}%`,
                      top: `${y1 * 100}%`,
                      width: `${(x2 - x1) * 100}%`,
                      height: `${(y2 - y1) * 100}%`,
                      borderColor: reg.color,
                    }}
                    className="pointer-events-none absolute rounded border-2 border-dashed"
                  >
                    <span
                      style={{ backgroundColor: `${reg.color}dd` }}
                      className="absolute -top-5 left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-950 shadow"
                    >
                      {reg.label} ({reg.area_percent}%)
                    </span>
                  </div>
                );
              })}

            {/* Genuine Grounding DINO ML Bounding Boxes */}
            {showOverlay &&
              showMlBoxes &&
              mlDetections.map((det, idx) => {
                const [x1, y1, x2, y2] = det.box_normalized;
                return (
                  <div
                    key={`ml-${idx}`}
                    style={{
                      left: `${x1 * 100}%`,
                      top: `${y1 * 100}%`,
                      width: `${(x2 - x1) * 100}%`,
                      height: `${(y2 - y1) * 100}%`,
                      borderColor: det.color,
                    }}
                    className="pointer-events-none absolute rounded border-2 shadow-sm"
                  >
                    <span
                      style={{ backgroundColor: det.color }}
                      className="absolute -top-5 left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-950 shadow"
                    >
                      {det.label} {Math.round(det.confidence * 100)}%
                    </span>
                  </div>
                );
              })}

            {/* Subtle Scanning Beam when AI inference is running */}
            {isAnalyzing && (
              <div className="pointer-events-none absolute inset-0 overflow-hidden bg-sky-500/5">
                <div className="scan-beam h-16 w-full bg-gradient-to-b from-transparent via-sky-400/35 to-transparent" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer Info: Land-Cover Legend + Detection Feedback + Disclaimer */}
      <div className="space-y-2.5 border-t border-sky-400/15 bg-slate-900/50 px-4 py-3 text-xs">
        {landCover && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1.5">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Vegetation
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-white">
                {landCover.vegetation_percent}%
              </div>
            </div>
            <div className="rounded-lg border border-cyan-400/20 bg-cyan-500/10 px-2.5 py-1.5">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-cyan-300">
                <span className="h-2 w-2 rounded-full bg-cyan-400" />
                Water
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-white">
                {landCover.water_percent}%
              </div>
            </div>
            <div className="rounded-lg border border-orange-400/20 bg-orange-500/10 px-2.5 py-1.5">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-orange-300">
                <span className="h-2 w-2 rounded-full bg-orange-400" />
                Built-up / Road
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-white">
                {landCover.built_up_percent}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-500/25 bg-slate-800/60 px-2.5 py-1.5">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-300">
                <span className="h-2 w-2 rounded-full bg-slate-400" />
                Other / Soil
              </div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-white">
                {landCover.bare_other_percent}%
              </div>
            </div>
          </div>
        )}

        {detectError && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span>{detectError}</span>
          </div>
        )}

        {detectionsResult && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-400/25 bg-indigo-500/10 px-3 py-2 text-[11px] text-indigo-100">
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-indigo-300" />
              <span>
                {detectionsResult.note} ({detectionsResult.processing_time_sec}s)
              </span>
            </div>
            {mlDetections.length > 0 && (
              <button
                type="button"
                onClick={() => setShowMlBoxes((v) => !v)}
                className="font-semibold text-indigo-200 underline underline-offset-2"
              >
                {showMlBoxes ? 'Hide ML Boxes' : 'Show ML Boxes'}
              </button>
            )}
          </div>
        )}

        <div className="flex items-start gap-2 text-[11px] text-slate-400">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400/80" />
          <span>
            Spectral overlays are computed directly from RGB pixel values (ExG, VARI, HSV, Canny
            edges). Because JPG/PNG lack NIR/SWIR bands, overlays represent visual approximations
            — use <strong className="text-slate-300">AI Object Detection</strong> for real
            Grounding DINO bounding boxes.
          </span>
        </div>
      </div>
    </div>
  );
}
