import { useRef, useState } from 'react';
import {
  UploadCloud,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Trash2,
  RefreshCw,
  Loader2,
  FileImage,
  Maximize2,
  HardDrive,
  Compass,
} from 'lucide-react';

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];
const ALLOWED_EXTS = ['.jpg', '.jpeg', '.png'];
const MAX_MB = 20;

export default function ImageUpload({
  uploadedImage,
  isUploading,
  uploadError,
  uploadSuccess,
  onUploadFile,
  onRemoveImage,
  onOpenExplore,
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState('');

  const validateFile = (file) => {
    if (!file) return 'No file selected.';
    const lowerName = (file.name || '').toLowerCase();
    const hasValidExt = ALLOWED_EXTS.some((ext) => lowerName.endsWith(ext));
    const hasValidType = !file.type || ALLOWED_TYPES.includes(file.type.toLowerCase());
    if (!hasValidExt || !hasValidType) {
      return 'Unsupported file format. Please upload a JPG, JPEG, or PNG satellite image.';
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      return `File size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds the ${MAX_MB} MB limit.`;
    }
    if (file.size === 0) {
      return 'The selected file is empty.';
    }
    return '';
  };

  const handleFileSelected = async (file) => {
    const err = validateFile(file);
    if (err) {
      setLocalError(err);
      return;
    }
    setLocalError('');
    await onUploadFile(file);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      await handleFileSelected(file);
    }
  };

  const activeError = localError || uploadError;

  return (
    <div className="glass-card rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-500/15 text-sky-300">
            <ImageIcon className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Satellite Image Input
            </h2>
            <p className="text-xs text-slate-400">JPG, JPEG, or PNG &bull; Max {MAX_MB} MB</p>
          </div>
        </div>

        {onOpenExplore && !uploadedImage && (
          <button
            type="button"
            onClick={onOpenExplore}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/25 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-300 transition hover:bg-sky-500/20"
          >
            <Compass className="h-3.5 w-3.5" />
            Try Sample Image
          </button>
        )}
      </div>

      {/* Hidden file input */}
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) await handleFileSelected(file);
        }}
      />

      {/* Upload Dropzone OR Uploaded Image Summary Card */}
      {!uploadedImage ? (
        <div
          onDragEnter={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragging(false);
          }}
          onDrop={handleDrop}
          onClick={() => !isUploading && inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !isUploading) {
              inputRef.current?.click();
            }
          }}
          className={`group relative cursor-pointer overflow-hidden rounded-xl border-2 border-dashed p-7 text-center transition-all ${
            isDragging
              ? 'border-sky-400 bg-sky-500/15 shadow-inner shadow-sky-400/20'
              : 'border-sky-400/25 bg-slate-900/45 hover:border-sky-400/60 hover:bg-sky-500/5'
          }`}
        >
          {isUploading ? (
            <div className="flex flex-col items-center gap-3 py-3">
              <Loader2 className="h-10 w-10 animate-spin text-sky-400" />
              <div>
                <p className="font-medium text-white">Uploading & preprocessing image...</p>
                <p className="mt-1 text-xs text-slate-400">
                  Validating format and computing OpenCV RGB spectral masks
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-2">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-400/25 bg-sky-500/10 text-sky-300 transition group-hover:scale-105 group-hover:bg-sky-500/20">
                <UploadCloud className="h-7 w-7" />
              </div>
              <div>
                <p className="text-sm font-medium text-white">
                  Drag & drop your satellite image here
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  or <span className="font-semibold text-sky-300 underline decoration-sky-400/40 underline-offset-2">browse from your device</span>
                </p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-col gap-3 rounded-xl border border-sky-400/20 bg-slate-900/60 p-3 sm:flex-row sm:items-center">
            <img
              src={uploadedImage.localPreviewUrl || uploadedImage.previewUrl}
              alt={uploadedImage.metadata?.filename || 'Uploaded satellite preview'}
              className="h-20 w-full rounded-lg border border-white/10 object-cover sm:w-24"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-2">
                <FileImage className="h-4 w-4 shrink-0 text-sky-400" />
                <p className="truncate text-sm font-semibold text-white">
                  {uploadedImage.metadata?.filename}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1 rounded-md border border-sky-400/20 bg-sky-500/10 px-2 py-0.5 font-mono text-sky-200">
                  <Maximize2 className="h-3 w-3" />
                  {uploadedImage.metadata?.dimensions}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono">
                  <HardDrive className="h-3 w-3 text-slate-400" />
                  {uploadedImage.metadata?.file_size_formatted}
                </span>
                <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono uppercase">
                  {uploadedImage.metadata?.format}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-xs font-medium text-sky-200 transition hover:bg-sky-500/20 disabled:opacity-50"
            >
              {isUploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Replace Image
            </button>
            <button
              type="button"
              disabled={isUploading}
              onClick={() => {
                setLocalError('');
                onRemoveImage();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </button>
          </div>
        </div>
      )}

      {/* Status messages */}
      {uploadSuccess && !activeError && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{uploadSuccess}</span>
        </div>
      )}

      {activeError && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{activeError}</span>
        </div>
      )}
    </div>
  );
}
