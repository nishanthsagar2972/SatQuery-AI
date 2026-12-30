import { useEffect, useState } from 'react';
import {
  History as HistoryIcon,
  Trash2,
  Search,
  RefreshCw,
  Clock,
  AlertCircle,
  Cpu,
} from 'lucide-react';
import {
  clearAllHistory,
  deleteHistoryEntry,
  fetchHistory,
  resolveUploadUrl,
} from '../services/api';

export default function History() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const loadHistory = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchHistory();
      setEntries(data.entries || []);
    } catch (err) {
      setError(err.message || 'Unable to load analysis history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleDelete = async (id) => {
    try {
      await deleteHistoryEntry(id);
      setEntries((prev) => prev.filter((e) => e.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleClearAll = async () => {
    try {
      await clearAllHistory();
      setEntries([]);
    } catch (err) {
      setError(err.message);
    }
  };

  const filtered = entries.filter((e) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (e.question || '').toLowerCase().includes(q) ||
      (e.answer || '').toLowerCase().includes(q) ||
      (e.filename || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-1 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
            <HistoryIcon className="h-4 w-4" />
            Saved Queries
          </div>
          <h1 className="font-display text-3xl font-bold text-white">Analysis History</h1>
          <p className="mt-1 text-sm text-slate-400">
            Persistent log of genuine AI analyses stored by the FastAPI backend.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadHistory}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/25 bg-slate-900/70 px-3.5 py-2 text-xs font-medium text-sky-200 transition hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {entries.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search questions, answers, or filenames..."
          className="w-full rounded-xl border border-sky-400/20 bg-slate-900/70 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
        />
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {!loading && filtered.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center">
          <HistoryIcon className="mx-auto mb-3 h-10 w-10 text-sky-400/60" />
          <h2 className="font-display text-lg font-semibold text-white">No History Entries Yet</h2>
          <p className="mt-1 text-sm text-slate-400">
            Analyze a satellite image on the Dashboard and your real Q&amp;A results will appear
            here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="glass-card flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-start"
            >
              {item.preview_url && (
                <img
                  src={resolveUploadUrl(item.preview_url)}
                  alt={item.filename}
                  className="h-24 w-full shrink-0 rounded-xl border border-white/10 object-cover sm:w-28"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              )}

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="font-semibold text-sky-300">{item.filename}</span>
                    {item.is_follow_up && (
                      <span className="rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2 py-0.5 text-[10px] text-indigo-200">
                        Follow-up
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(item.timestamp).toLocaleString()}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
                    title="Delete entry"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <p className="text-sm font-semibold text-white">Q: {item.question}</p>
                <p className="text-sm leading-relaxed text-slate-300">{item.answer}</p>

                <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1 font-mono text-sky-300/90">
                    <Cpu className="h-3 w-3" />
                    {item.model_id}
                  </span>
                  {item.confidence_level && (
                    <span className="capitalize">
                      Confidence: {item.confidence_level}
                      {typeof item.confidence_score === 'number'
                        ? ` (${Math.round(item.confidence_score * 100)}%)`
                        : ''}
                    </span>
                  )}
                  {typeof item.processing_time_sec === 'number' && (
                    <span className="font-mono">{item.processing_time_sec}s</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
