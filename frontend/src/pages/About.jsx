import { Cpu, Eye, Type, GitMerge, Server, ShieldCheck, Layers } from 'lucide-react';

const ENDPOINTS = [
  { method: 'GET', path: '/health', desc: 'Checks FastAPI status, uptime, and loaded AI model details.' },
  { method: 'POST', path: '/upload-image', desc: 'Validates JPG/JPEG/PNG image, saves temporarily, returns metadata & OpenCV spectral overlays.' },
  { method: 'POST', path: '/analyze-image', desc: 'Runs Vision-Language Model inference on an uploaded image + natural language question.' },
  { method: 'POST', path: '/follow-up', desc: 'Answers follow-up queries while retaining conversation context on the same image.' },
  { method: 'POST', path: '/detect-objects', desc: 'Runs optional Grounding DINO zero-shot object detection returning genuine bounding boxes.' },
  { method: 'GET', path: '/history', desc: 'Retrieves persisted analysis entries from the backend JSON store.' },
];

export default function About() {
  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
          Academic Project Overview
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
          About SatQuery AI
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-300">
          SatQuery AI makes satellite and remote-sensing image interpretation accessible through
          natural language. Users do not need specialized GIS software or remote-sensing training
          to explore land cover, urban infrastructure, vegetation, agriculture, or water bodies.
        </p>
      </div>

      {/* Vision-Language Architecture Diagram */}
      <section className="glass-card rounded-2xl p-6">
        <div className="mb-5 flex items-center gap-2">
          <Cpu className="h-5 w-5 text-sky-400" />
          <h2 className="font-display text-xl font-bold text-white">
            Vision-Language Processing Pipeline
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-4">
            <Eye className="mb-2 h-5 w-5 text-emerald-300" />
            <h3 className="font-display text-sm font-semibold text-white">1. Image Encoder</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Extracts dense visual feature tokens from the preprocessed satellite image using the
              model&apos;s native Vision Transformer (SigLIP ViT in SmolVLM, or dynamic-resolution ViT
              in Qwen2.5-VL).
            </p>
          </div>

          <div className="rounded-xl border border-sky-400/20 bg-sky-500/10 p-4">
            <Type className="mb-2 h-5 w-5 text-sky-300" />
            <h3 className="font-display text-sm font-semibold text-white">2. Text Encoder</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Tokenizes the natural language question and conversation context into transformer
              representations capturing semantic intent and spatial references.
            </p>
          </div>

          <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/10 p-4">
            <GitMerge className="mb-2 h-5 w-5 text-indigo-300" />
            <h3 className="font-display text-sm font-semibold text-white">
              3. Vision-Language Matching
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Projects visual embeddings into the language decoder space via pixel-shuffle
              connector or multimodal MLP merger to generate grounded answers and real token
              confidence scores.
            </p>
          </div>
        </div>
      </section>

      {/* Supported Models */}
      <section className="grid gap-5 md:grid-cols-2">
        <div className="glass-card rounded-2xl p-6">
          <div className="mb-3 flex items-center gap-2">
            <Layers className="h-5 w-5 text-sky-400" />
            <h2 className="font-display text-lg font-semibold text-white">
              Configurable Pretrained Models
            </h2>
          </div>
          <ul className="space-y-2.5 text-xs text-slate-300">
            <li className="rounded-lg border border-sky-400/20 bg-slate-900/60 p-3">
              <div className="font-mono font-semibold text-sky-300">
                HuggingFaceTB/SmolVLM-500M-Instruct
              </div>
              <div className="mt-1 text-slate-400">
                Default model. Lightweight (~1 GB) and practical on CPU laptops with full
                multi-turn chat support.
              </div>
            </li>
            <li className="rounded-lg border border-white/10 bg-slate-900/60 p-3">
              <div className="font-mono font-semibold text-indigo-300">
                Qwen/Qwen2.5-VL-3B-Instruct
              </div>
              <div className="mt-1 text-slate-400">
                Higher-accuracy option configurable via <code className="font-mono">SATQUERY_MODEL_ID</code>{' '}
                (recommended with GPU or high RAM).
              </div>
            </li>
            <li className="rounded-lg border border-white/10 bg-slate-900/60 p-3">
              <div className="font-mono font-semibold text-emerald-300">
                IDEA-Research/grounding-dino-tiny
              </div>
              <div className="mt-1 text-slate-400">
                Optional zero-shot open-vocabulary object detector triggered on demand from the
                Image Viewer for real bounding boxes.
              </div>
            </li>
          </ul>
        </div>

        <div className="glass-card rounded-2xl p-6">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h2 className="font-display text-lg font-semibold text-white">
              Integrity &amp; Transparency Principles
            </h2>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
              Zero hardcoded answers or random placeholder responses.
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
              Zero fabricated bounding boxes — detections appear only when a real detector finds
              objects above threshold.
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
              OpenCV RGB spectral overlays are explicitly labeled as pixel-based visual proxies
              rather than NIR/SWIR GIS ground truth.
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
              Token-level model confidence and uncertainty notes accompany responses whenever
              counts or features are ambiguous.
            </li>
          </ul>
        </div>
      </section>

      {/* REST API Reference */}
      <section className="glass-card rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2">
          <Server className="h-5 w-5 text-sky-400" />
          <h2 className="font-display text-lg font-semibold text-white">FastAPI REST Endpoints</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-sky-400/15 text-slate-400">
                <th className="py-2.5 pr-4 font-semibold">Method</th>
                <th className="py-2.5 pr-4 font-semibold">Endpoint</th>
                <th className="py-2.5 font-semibold">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {ENDPOINTS.map((ep) => (
                <tr key={ep.path}>
                  <td className="py-2.5 pr-4">
                    <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-300">
                      {ep.method}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-white">{ep.path}</td>
                  <td className="py-2.5 text-slate-300">{ep.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
