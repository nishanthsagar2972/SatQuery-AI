import {
  ArrowRight,
  Compass,
  Satellite,
  MessageSquareText,
  Layers,
  ShieldCheck,
  UploadCloud,
  Cpu,
  Sparkles,
  ScanSearch,
  Globe2,
  Building2,
  Trees,
  Waves,
  Wheat,
} from 'lucide-react';
import earthHero from '../assets/earth-hero.jpg';

const FEATURES = [
  {
    icon: MessageSquareText,
    title: 'Natural Language VQA',
    desc: 'Ask everyday questions about satellite scenes without learning GIS tools, spectral band math, or remote-sensing jargon.',
  },
  {
    icon: Cpu,
    title: 'Real Vision-Language AI',
    desc: 'Powered by pretrained Hugging Face VLMs (SmolVLM / Qwen2.5-VL) via PyTorch for genuine visual feature extraction and reasoning.',
  },
  {
    icon: Layers,
    title: 'Spectral Mask Highlighting',
    desc: 'OpenCV RGB indices generate transparent pixel-level masks for vegetation, water bodies, and built-up impervious regions.',
  },
  {
    icon: ScanSearch,
    title: 'Zero-Shot Object Detection',
    desc: 'Run optional Grounding DINO inference on demand to draw real bounding boxes with confidence scores — never fabricated.',
  },
  {
    icon: Globe2,
    title: 'Multi-Turn Follow-Up Chat',
    desc: 'Maintain conversation context across multiple questions about the same uploaded satellite scene with timestamps and export.',
  },
  {
    icon: ShieldCheck,
    title: 'Transparent Uncertainty',
    desc: 'Displays genuine token-level confidence scores and warns users when counts are approximate or visual cues are ambiguous.',
  },
];

const STEPS = [
  {
    num: '01',
    icon: UploadCloud,
    title: 'Upload Satellite Image',
    desc: 'Drag and drop a JPG, JPEG, or PNG aerial image — validated and preprocessed automatically with OpenCV & Pillow.',
  },
  {
    num: '02',
    icon: MessageSquareText,
    title: 'Ask a Question',
    desc: 'Type your own natural language query or pick a suggested remote-sensing prompt about land features or infrastructure.',
  },
  {
    num: '03',
    icon: Cpu,
    title: 'Vision-Language Fusion',
    desc: 'The image encoder extracts visual embeddings while the text encoder understands intent to generate an image-grounded answer.',
  },
  {
    num: '04',
    icon: Sparkles,
    title: 'Explore Insights & Masks',
    desc: 'Inspect zoomed regions, toggle spectral masks or ML boxes, copy answers, download annotated PNGs, and ask follow-ups.',
  },
];

const DOMAINS = [
  { icon: Building2, label: 'Urban Buildings' },
  { icon: Trees, label: 'Vegetation & Forests' },
  { icon: Waves, label: 'Rivers & Lakes' },
  { icon: Wheat, label: 'Agricultural Fields' },
];

export default function Home({ onNavigate }) {
  return (
    <div className="space-y-20 pb-20">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-sky-400/15">
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url(${earthHero})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#04091a]/95 via-[#04091a]/78 to-[#04091a]/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#04091a] via-transparent to-[#04091a]/60" />
        <div className="orbital-grid absolute inset-0 opacity-45" />

        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8 lg:py-32">
          <div className="max-w-2xl animate-fade-in-up">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/15 px-3.5 py-1.5 text-xs font-medium text-sky-200 backdrop-blur-md">
              <Satellite className="h-3.5 w-3.5 text-sky-300" />
              Vision-Language AI for Remote Sensing
            </div>

            <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              SatQuery <span className="bg-gradient-to-r from-sky-300 via-sky-400 to-blue-400 bg-clip-text text-transparent">AI</span>
            </h1>

            <p className="mt-3 font-display text-xl font-medium text-sky-200 sm:text-2xl">
              &ldquo;Ask Questions. Explore Earth. Discover Insights.&rdquo;
            </p>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300">
              Upload any satellite or remote sensing image and interact with it through plain
              English. SatQuery AI combines pretrained Vision-Language Models with OpenCV spectral
              analysis to deliver grounded answers, visual overlays, and interactive follow-up
              exploration.
            </p>

            <div className="mt-8 flex flex-wrap gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-sky-500/25 transition hover:from-sky-400 hover:to-blue-500"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('explore')}
                className="inline-flex items-center gap-2 rounded-xl border border-sky-400/30 bg-slate-900/65 px-6 py-3.5 text-sm font-semibold text-sky-100 backdrop-blur-md transition hover:border-sky-300/60 hover:bg-slate-800/80"
              >
                <Compass className="h-4 w-4 text-sky-300" />
                Explore Samples
              </button>
            </div>

            <div className="mt-10 flex flex-wrap gap-3">
              {DOMAINS.map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#050d24]/70 px-3 py-1.5 text-xs text-slate-200 backdrop-blur-sm"
                >
                  <Icon className="h-3.5 w-3.5 text-sky-400" />
                  {label}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES SECTION */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
            Capabilities
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
            Built for Accessible Earth Observation
          </h2>
          <p className="mt-3 text-slate-400">
            Every answer and visual overlay is produced through genuine AI inference and computer
            vision processing — no simulated answers or fake coordinates.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="glass-card glass-card-hover rounded-2xl p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-500/15 text-sky-300">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
            Workflow
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
            How SatQuery AI Works
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ num, icon: Icon, title, desc }) => (
            <div key={num} className="glass-card relative rounded-2xl p-6">
              <span className="font-mono text-xs font-bold text-sky-400/80">STEP {num}</span>
              <div className="my-4 flex h-11 w-11 items-center justify-center rounded-xl border border-sky-400/25 bg-gradient-to-br from-sky-500/20 to-blue-600/20 text-sky-200">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-display text-base font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ABOUT THE PROJECT */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="glass-card overflow-hidden rounded-3xl p-8 sm:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
                About the Project
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-white">
                Democratizing Remote Sensing Analysis
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-300">
                SatQuery AI is a B.Tech engineering project demonstrating how modern Vision-Language
                Models bridge computer vision and natural language understanding for Earth
                observation imagery. Instead of navigating complex GIS software, students,
                researchers, urban planners, and disaster-response teams can simply upload a
                satellite image and ask questions in everyday English.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-400"
                >
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="inline-flex items-center gap-2 rounded-xl border border-sky-400/25 bg-white/5 px-5 py-2.5 text-sm font-medium text-sky-200 transition hover:bg-white/10"
                >
                  Read Architecture
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:col-span-5">
              {[
                { k: 'Frontend', v: 'React + Vite + Tailwind' },
                { k: 'Backend', v: 'FastAPI + Python REST' },
                { k: 'VLM Engine', v: 'PyTorch + Transformers' },
                { k: 'CV Masks', v: 'OpenCV + Pillow + NumPy' },
              ].map((item) => (
                <div
                  key={item.k}
                  className="rounded-xl border border-sky-400/15 bg-slate-900/65 p-4"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                    {item.k}
                  </p>
                  <p className="mt-1.5 text-sm font-medium text-white">{item.v}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
