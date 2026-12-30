import { useEffect, useRef, useState } from 'react';
import {
  Send,
  Sparkles,
  Bot,
  User,
  Trash2,
  PlusCircle,
  Copy,
  Check,
  Loader2,
  Clock,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';

export const SUGGESTED_QUESTIONS = [
  'What objects are visible in this satellite image?',
  'How many buildings can be identified?',
  'Are there any water bodies in this image?',
  'Identify the vegetation-covered areas.',
  'Describe the land features in this image.',
  'Are there any roads visible?',
  'What percentage of the area appears to be covered by vegetation?',
  'Is this area mostly urban or rural?',
  'Can you identify agricultural fields?',
  'Describe the overall geographical characteristics.',
];

function formatTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function ChatInterface({
  uploadedImage,
  messages,
  isAnalyzing,
  chatError,
  onAskQuestion,
  onClearChat,
  onNewAnalysis,
  questionInput,
  setQuestionInput,
}) {
  const endRef = useRef(null);
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, isAnalyzing]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = questionInput.trim();
    if (!trimmed || !uploadedImage || isAnalyzing) return;
    await onAskQuestion(trimmed);
  };

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const badgeClass = (level) => {
    if (level === 'high') return 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300';
    if (level === 'moderate') return 'border-amber-400/30 bg-amber-500/15 text-amber-300';
    if (level === 'low') return 'border-rose-400/30 bg-rose-500/15 text-rose-300';
    return 'border-slate-500/30 bg-slate-700/40 text-slate-300';
  };

  return (
    <div className="glass-card flex h-full min-h-[540px] flex-col rounded-2xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/15 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-500/15 text-sky-300">
            <MessageSquare className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Natural Language Analysis Chat
            </h2>
            <p className="text-xs text-slate-400">
              {messages.length > 0
                ? 'Conversation context active — ask follow-up questions'
                : 'Ask anything about the uploaded satellite image'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-700 hover:text-white disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Chat
            </button>
          )}
          {uploadedImage && (
            <button
              type="button"
              onClick={onNewAnalysis}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/25 bg-sky-500/10 px-2.5 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/20 disabled:opacity-50"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              New Analysis
            </button>
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-8 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-400/25 bg-gradient-to-br from-sky-500/20 to-blue-700/20 text-sky-300">
              <Sparkles className="h-7 w-7" />
            </div>
            <h3 className="font-display text-lg font-semibold text-white">
              {uploadedImage
                ? 'Ready to Explore Your Image'
                : 'Upload a Satellite Image to Begin'}
            </h3>
            <p className="mt-1.5 max-w-md text-sm text-slate-400">
              {uploadedImage
                ? 'Type a question below or select one of the suggested prompts to run real Vision-Language Model inference.'
                : 'Once you upload a JPG or PNG satellite image, you can ask questions about buildings, roads, vegetation, water bodies, and terrain.'}
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-300">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? 'border border-sky-400/30 bg-gradient-to-br from-sky-600/80 to-blue-700/80 text-white shadow-lg shadow-sky-900/30'
                      : 'border border-sky-400/15 bg-slate-900/80 text-slate-100'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  <div
                    className={`mt-2.5 flex flex-wrap items-center gap-2 text-[11px] ${
                      isUser ? 'text-sky-100/80' : 'text-slate-400'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatTime(msg.timestamp)}
                    </span>

                    {!isUser && msg.confidence_level && msg.confidence_level !== 'unknown' && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize ${badgeClass(
                          msg.confidence_level
                        )}`}
                      >
                        {msg.confidence_level} confidence
                        {typeof msg.confidence_score === 'number'
                          ? ` (${Math.round(msg.confidence_score * 100)}%)`
                          : ''}
                      </span>
                    )}

                    {!isUser && typeof msg.processing_time_sec === 'number' && (
                      <span className="font-mono text-[10px] text-slate-400">
                        {msg.processing_time_sec}s
                      </span>
                    )}

                    {!isUser && (
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="ml-auto inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-sky-300 transition hover:bg-white/5"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {isUser && (
                  <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-blue-400/30 bg-blue-500/20 text-blue-200">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            );
          })
        )}

        {isAnalyzing && (
          <div className="flex items-start gap-3">
            <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-300">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
            <div className="rounded-2xl border border-sky-400/20 bg-slate-900/80 px-4 py-3 text-sm text-sky-200">
              <p className="font-medium">Analyzing satellite image with Vision-Language Model...</p>
              <p className="mt-1 text-xs text-slate-400">
                First query may take extra time while downloading &amp; loading pretrained weights.
              </p>
            </div>
          </div>
        )}

        {chatError && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{chatError}</span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input Form & Suggested Questions */}
      <div className="space-y-3 border-t border-sky-400/15 bg-slate-900/45 p-4">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder={
              uploadedImage
                ? messages.length > 0
                  ? 'Ask a follow-up question about this image...'
                  : 'Ask a question about this satellite image...'
                : 'Upload a satellite image first...'
            }
            disabled={isAnalyzing}
            className="flex-1 rounded-xl border border-sky-400/25 bg-[#040a1d] px-4 py-3 text-sm text-white placeholder-slate-500 transition focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!uploadedImage || !questionInput.trim() || isAnalyzing}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-500/20 transition hover:from-sky-400 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isAnalyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">
              {messages.length > 0 ? 'Send Follow-Up' : 'Analyze Image'}
            </span>
          </button>
        </form>

        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Suggested Questions
          </p>
          <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto pr-1">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isAnalyzing}
                onClick={() => {
                  setQuestionInput(q);
                  if (uploadedImage) onAskQuestion(q);
                }}
                className="rounded-full border border-sky-400/20 bg-slate-900/70 px-3 py-1 text-left text-[11px] text-sky-200/90 transition hover:border-sky-400/50 hover:bg-sky-500/15 hover:text-white disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
