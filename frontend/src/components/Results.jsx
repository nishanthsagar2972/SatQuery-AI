import { useState } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  Download,
  RotateCcw,
  Trash2,
  Cpu,
  AlertTriangle,
  Eye,
  Type,
  GitMerge,
  Clock,
  Activity,
} from 'lucide-react';

export default function Results({
  uploadedImage,
  latestResult,
  detectionsResult,
  onClearResults,
  onNewAnalysis,
}) {
  const [copied, setCopied] = useState(false);

  if (!latestResult) {
    return null;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(latestResult.answer || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadAnnotated = () => {
    const dataUrl = uploadedImage?.spectral?.downloadable_annotated_png;
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    const baseName = (uploadedImage.metadata?.filename || 'satellite').replace(/\.[^.]+$/, '');
    link.download = `${baseName}-satquery-analyzed.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const landCover = latestResult.spectral_summary?.land_cover_estimates;
  const trace = latestResult.pipeline_trace;
  const modelInfo = latestResult.model_info;
  const confScore = latestResult.confidence_score;
  const confLevel = latestResult.confidence_level || 'unknown';

  const confStyles =
    confLevel === 'high'
      ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
      : confLevel === 'moderate'
      ? 'border-amber-400/35 bg-amber-500/15 text-amber-200'
      : confLevel === 'low'
      ? 'border-rose-400/35 bg-rose-500/15 text-rose-200'
      : 'border-slate-500/30 bg-slate-800/70 text-slate-300';

  const barItems = landCover
    ? [
        { label: 'Vegetation / Trees', val: landCover.vegetation_percent, color: 'bg-emerald-400' },
        { label: 'Water Bodies', val: landCover.water_percent, color: 'bg-cyan-400' },
        { label: 'Built-up / Roads', val: landCover.built_up_percent, color: 'bg-orange-400' },
        { label: 'Bare Soil / Other', val: landCover.bare_other_percent, color: 'bg-slate-400' },
      ]
    : [];

  return (
    <section className="glass-card animate-fade-in-up rounded-2xl p-5 sm:p-6">
      {/* Header Row */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/15 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/30 bg-gradient-to-br from-sky-500/25 to-blue-600/25 text-sky-300">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-white">Analysis Results Summary</h2>
            <p className="text-xs text-slate-400">
              Grounded Vision-Language inference &amp; spectral feature breakdown
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/25 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/20"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Response'}
          </button>

          {uploadedImage?.spectral?.downloadable_annotated_png && (
            <button
              type="button"
              onClick={handleDownloadAnnotated}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20"
            >
              <Download className="h-3.5 w-3.5" />
              Download Annotated
            </button>
          )}

          <button
            type="button"
            onClick={onClearResults}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-700 hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Results
          </button>

          <button
            type="button"
            onClick={onNewAnalysis}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/20 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-500/30"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            New Analysis
          </button>
        </div>
      </div>

      {/* Main Q&A Card Grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-xl border border-sky-400/15 bg-slate-900/60 p-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
              Question
            </span>
            <p className="mt-1 text-sm font-medium text-white">{latestResult.question}</p>
          </div>

          <div className="rounded-xl border border-sky-400/25 bg-gradient-to-br from-sky-500/10 to-slate-900/75 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                AI-Generated Answer
              </span>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className={`rounded-full border px-2.5 py-0.5 font-medium capitalize ${confStyles}`}>
                  {confLevel} confidence
                  {typeof confScore === 'number' ? ` (${Math.round(confScore * 100)}%)` : ''}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-slate-900/70 px-2.5 py-0.5 font-mono text-slate-300">
                  <Clock className="h-3 w-3 text-sky-400" />
                  {latestResult.processing_time_sec}s
                </span>
              </div>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-100">
              {latestResult.answer}
            </p>
          </div>

          {latestResult.uncertainty_note && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5 text-xs text-amber-100">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>{latestResult.uncertainty_note}</span>
            </div>
          )}

          {/* Identified Labels (Real Grounding DINO detections only, if executed) */}
          <div className="rounded-xl border border-white/10 bg-slate-900/55 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-white">
              <Activity className="h-4 w-4 text-indigo-400" />
              Detected Object Labels
            </div>
            {detectionsResult?.detections?.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {detectionsResult.detections.map((d, i) => (
                  <span
                    key={`${d.label}-${i}`}
                    style={{ borderColor: `${d.color}66` }}
                    className="inline-flex items-center gap-1.5 rounded-full border bg-slate-950/70 px-2.5 py-1 text-xs text-slate-200"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: d.color }} />
                    {d.label}
                    <span className="font-mono text-[10px] text-slate-400">
                      {Math.round(d.confidence * 100)}%
                    </span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                No ML bounding-box detection run yet. Click{' '}
                <strong className="text-indigo-300">AI Object Detection</strong> in the Image
                Viewer above to run real Grounding DINO detection — no fabricated labels are shown.
              </p>
            )}
          </div>
        </div>

        {/* Right Column: Spectral Chart & Vision-Language Pipeline Trace */}
        <div className="space-y-4 lg:col-span-5">
          {/* Spectral Coverage Bars */}
          {barItems.length > 0 && (
            <div className="rounded-xl border border-sky-400/15 bg-slate-900/60 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                  OpenCV RGB Land-Cover Proxy
                </h3>
                <span className="text-[10px] text-slate-500">Pixel-derived</span>
              </div>
              <div className="space-y-2.5">
                {barItems.map((item) => (
                  <div key={item.label}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-slate-300">{item.label}</span>
                      <span className="font-mono font-medium text-white">{item.val}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full ${item.color} transition-all duration-500`}
                        style={{ width: `${Math.min(100, item.val)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Vision-Language Pipeline Trace */}
          {trace && (
            <div className="rounded-xl border border-sky-400/15 bg-slate-900/60 p-4">
              <div className="mb-3 flex items-center gap-2">
                <Cpu className="h-4 w-4 text-sky-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Vision-Language Pipeline
                </h3>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-start gap-2.5 rounded-lg border border-white/5 bg-slate-950/50 p-2.5">
                  <Eye className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div>
                    <div className="font-semibold text-white">Image Encoder</div>
                    <div className="text-slate-400">{trace.image_encoder}</div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-lg border border-white/5 bg-slate-950/50 p-2.5">
                  <Type className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                  <div>
                    <div className="font-semibold text-white">Text Encoder</div>
                    <div className="text-slate-400">{trace.text_encoder}</div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-lg border border-white/5 bg-slate-950/50 p-2.5">
                  <GitMerge className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                  <div>
                    <div className="font-semibold text-white">Vision-Language Matching</div>
                    <div className="text-slate-400">{trace.vision_language_matching}</div>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 font-mono text-[10px] text-slate-400">
                <span className="truncate">{modelInfo?.model_id}</span>
                <span className="uppercase text-sky-300">
                  {modelInfo?.device || 'cpu'} &bull; Turn {trace.turns_used}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
