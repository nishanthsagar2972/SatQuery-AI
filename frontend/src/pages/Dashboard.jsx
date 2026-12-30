import { AlertCircle, Cpu, Loader2, RefreshCw } from 'lucide-react';
import ImageUpload from '../components/ImageUpload';
import ImageViewer from '../components/ImageViewer';
import ChatInterface from '../components/ChatInterface';
import Results from '../components/Results';

export default function Dashboard({
  backendStatus,
  uploadedImage,
  isUploading,
  uploadError,
  uploadSuccess,
  messages,
  latestResult,
  isAnalyzing,
  chatError,
  questionInput,
  setQuestionInput,
  detectionsResult,
  isDetecting,
  detectError,
  onUploadFile,
  onRemoveImage,
  onAskQuestion,
  onClearChat,
  onClearResults,
  onNewAnalysis,
  onRunDetection,
  onPreloadModel,
  onOpenExplore,
}) {
  const vlm = backendStatus?.vlm;
  const backendOnline = backendStatus?.online;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Page Header & Model Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Analysis Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Upload a satellite image, inspect spectral layers, and ask natural language questions.
          </p>
        </div>

        {/* Active VLM Info & Preload Button */}
        <div className="glass-card flex flex-wrap items-center gap-3 rounded-xl px-4 py-2.5 text-xs">
          <Cpu className="h-4 w-4 text-sky-400" />
          <div>
            <div className="font-mono font-medium text-sky-200">
              {vlm?.model_id || 'HuggingFaceTB/SmolVLM-500M-Instruct'}
            </div>
            <div className="text-[10px] text-slate-400">
              {backendOnline
                ? `Status: ${vlm?.status || 'standby'} • Device: ${vlm?.device || 'cpu'}`
                : 'Backend disconnected — start FastAPI on port 8000'}
            </div>
          </div>

          {backendOnline && vlm?.status === 'not_loaded' && (
            <button
              type="button"
              onClick={onPreloadModel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/25"
            >
              <RefreshCw className="h-3 w-3" />
              Preload Model
            </button>
          )}
          {backendOnline && vlm?.status === 'loading' && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-[11px] text-amber-200">
              <Loader2 className="h-3 w-3 animate-spin" />
              Loading...
            </span>
          )}
        </div>
      </div>

      {/* Offline Backend Banner */}
      {backendStatus && !backendOnline && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3.5 text-sm text-rose-100">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          <div>
            <p className="font-semibold">Backend server is not reachable</p>
            <p className="mt-0.5 text-xs text-rose-200/85">
              Start the FastAPI server from <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono">backend/</code> using{' '}
              <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono">uvicorn main:app --reload</code>{' '}
              and this dashboard will reconnect automatically.
            </p>
          </div>
        </div>
      )}

      {/* Main Workspace Grid */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left Column: Upload + Image Viewer */}
        <div className="space-y-6 xl:col-span-6">
          <ImageUpload
            uploadedImage={uploadedImage}
            isUploading={isUploading}
            uploadError={uploadError}
            uploadSuccess={uploadSuccess}
            onUploadFile={onUploadFile}
            onRemoveImage={onRemoveImage}
            onOpenExplore={onOpenExplore}
          />

          <ImageViewer
            uploadedImage={uploadedImage}
            isAnalyzing={isAnalyzing}
            detectionsResult={detectionsResult}
            isDetecting={isDetecting}
            detectError={detectError}
            onRunDetection={onRunDetection}
          />
        </div>

        {/* Right Column: Interactive Natural Language Chat */}
        <div className="xl:col-span-6">
          <ChatInterface
            uploadedImage={uploadedImage}
            messages={messages}
            isAnalyzing={isAnalyzing}
            chatError={chatError}
            onAskQuestion={onAskQuestion}
            onClearChat={onClearChat}
            onNewAnalysis={onNewAnalysis}
            questionInput={questionInput}
            setQuestionInput={setQuestionInput}
          />
        </div>
      </div>

      {/* Results Dashboard Summary */}
      <Results
        uploadedImage={uploadedImage}
        latestResult={latestResult}
        detectionsResult={detectionsResult}
        onClearResults={onClearResults}
        onNewAnalysis={onNewAnalysis}
      />
    </div>
  );
}
