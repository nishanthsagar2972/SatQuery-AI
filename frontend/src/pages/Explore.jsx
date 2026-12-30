import { useState } from 'react';
import { Compass, ArrowRight, Loader2, Tag } from 'lucide-react';

const SAMPLE_SCENES = [
  {
    id: 'coastal-urban',
    title: 'Coastal Urban Metropolis',
    category: 'Urban & Port',
    image: '/samples/coastal-urban.jpg',
    filename: 'sample-coastal-urban.jpg',
    description:
      'High-resolution top-down view featuring dense city building grids, highway networks, river mouth entering coastal water, and green urban parks.',
    samplePrompts: [
      'Is this area mostly urban or rural?',
      'Are there any water bodies in this image?',
      'Describe the road networks and buildings.',
    ],
  },
  {
    id: 'agriculture-river',
    title: 'Agricultural River Valley',
    category: 'Agriculture & Hydrology',
    image: '/samples/agriculture-river.jpg',
    filename: 'sample-agriculture-river.jpg',
    description:
      'Patchwork green and harvested golden crop fields divided by rural roads, bisected by a meandering turquoise river bordered by riparian forest.',
    samplePrompts: [
      'Can you identify agricultural fields?',
      'Identify the vegetation-covered areas.',
      'What percentage appears covered by vegetation?',
    ],
  },
  {
    id: 'mountain-lake',
    title: 'Alpine Lake & Forest',
    category: 'Terrain & Ecology',
    image: '/samples/mountain-lake.jpg',
    filename: 'sample-mountain-lake.jpg',
    description:
      'Deep blue mountain lake surrounded by dense coniferous woodland, exposed rocky ridges, and a winding highway tracing the southern shoreline.',
    samplePrompts: [
      'Describe the overall geographical characteristics.',
      'Are there any roads visible?',
      'What objects are visible in this satellite image?',
    ],
  },
];

export default function Explore({ onLoadSample }) {
  const [loadingId, setLoadingId] = useState(null);
  const [error, setError] = useState('');

  const handleUseSample = async (scene, presetQuestion = '') => {
    setError('');
    setLoadingId(scene.id);
    try {
      const response = await fetch(scene.image);
      if (!response.ok) throw new Error('Could not fetch sample satellite image.');
      const blob = await response.blob();
      const file = new File([blob], scene.filename, { type: 'image/jpeg' });
      await onLoadSample(file, presetQuestion);
    } catch (err) {
      setError(err.message || 'Failed to load sample image into Dashboard.');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
          <Compass className="h-4 w-4" />
          Explore Sample Imagery
        </div>
        <h1 className="font-display text-3xl font-bold text-white">
          Test SatQuery AI on Ready Satellite Scenes
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">
          Select any curated aerial scene below to upload it straight to the FastAPI backend and
          run real Vision-Language Model inference and OpenCV spectral analysis.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {SAMPLE_SCENES.map((scene) => {
          const busy = loadingId === scene.id;
          return (
            <article
              key={scene.id}
              className="glass-card glass-card-hover flex flex-col overflow-hidden rounded-2xl"
            >
              <div className="relative h-56 overflow-hidden border-b border-sky-400/15">
                <img
                  src={scene.image}
                  alt={scene.title}
                  className="h-full w-full object-cover transition duration-500 hover:scale-105"
                />
                <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-sky-300/35 bg-[#04091a]/80 px-2.5 py-1 text-[11px] font-medium text-sky-200 backdrop-blur-md">
                  <Tag className="h-3 w-3" />
                  {scene.category}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <h2 className="font-display text-lg font-semibold text-white">{scene.title}</h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{scene.description}</p>

                <div className="mt-4 space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                    Try asking:
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {scene.samplePrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={Boolean(loadingId)}
                        onClick={() => handleUseSample(scene, prompt)}
                        className="rounded-lg border border-sky-400/15 bg-slate-900/60 px-2.5 py-1.5 text-left text-[11px] text-sky-200 transition hover:border-sky-400/45 hover:bg-sky-500/15 disabled:opacity-50"
                      >
                        &ldquo;{prompt}&rdquo;
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={Boolean(loadingId)}
                  onClick={() => handleUseSample(scene)}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:from-sky-400 hover:to-blue-500 disabled:opacity-50"
                >
                  {busy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading into Dashboard...
                    </>
                  ) : (
                    <>
                      Analyze This Scene
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
