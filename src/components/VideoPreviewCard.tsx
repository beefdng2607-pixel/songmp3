import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Music2,
  RotateCcw,
} from 'lucide-react';
import type { AudioBitrate, ConverterStatus, VideoMetadata } from '../types/converter.ts';
import {
  estimateMp3SizeMb,
  formatDuration,
  sanitizeDownloadFilename,
} from '../utils/youtube.ts';

interface VideoPreviewCardProps {
  status: ConverterStatus;
  metadata: VideoMetadata | null;
  bitrate: AudioBitrate;
  errorMessage: string | null;
  errorCode: string | null;
  downloadBlobUrl: string | null;
  onConvertAndDownload: () => void;
  onRetryInfo: () => void;
  onReset: () => void;
}

export function VideoPreviewCard({
  status,
  metadata,
  bitrate,
  errorMessage,
  errorCode,
  downloadBlobUrl,
  onConvertAndDownload,
  onRetryInfo,
  onReset,
}: VideoPreviewCardProps) {
  const [imageFailed, setImageFailed] = useState(false);

  if (status === 'idle') {
    return null;
  }

  if (status === 'fetching-info') {
    return (
      <section aria-live="polite" className="mx-auto max-w-3xl pb-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row">
            <div className="aspect-video w-full animate-pulse rounded-xl bg-slate-200 sm:w-64 shrink-0" />
            <div className="flex flex-1 flex-col justify-between gap-4 py-1">
              <div className="space-y-2.5">
                <div className="h-4 w-44 animate-pulse rounded bg-slate-200" />
                <div className="h-6 w-5/6 animate-pulse rounded bg-slate-200" />
                <div className="h-5 w-1/2 animate-pulse rounded bg-slate-100" />
              </div>
              <div className="h-11 w-48 animate-pulse rounded-xl bg-slate-200" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (status === 'error' && !metadata) {
    return (
      <section role="alert" className="mx-auto max-w-3xl pb-8">
        <div className="rounded-2xl border border-rose-200 bg-white p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
            <div className="flex-1">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Không thể đọc thông tin video
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                {errorMessage || 'Đã có lỗi xảy ra khi kiểm tra đường dẫn YouTube.'}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onRetryInfo}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Thử lại</span>
                </button>
                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Nhập link khác
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!metadata) {
    return null;
  }

  const estimatedSize = estimateMp3SizeMb(metadata.durationSeconds, bitrate);
  const filename = sanitizeDownloadFilename(metadata.title, bitrate);
  const isConverting = status === 'converting';
  const isCompleted = status === 'completed' && Boolean(downloadBlobUrl);

  return (
    <section aria-live="polite" className="mx-auto max-w-3xl pb-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-stretch">
          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-100 sm:w-64 shrink-0">
            {!imageFailed && metadata.thumbnailUrl ? (
              <img
                src={metadata.thumbnailUrl}
                alt={`Ảnh thu nhỏ của ${metadata.title}`}
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-slate-100 px-4 text-center text-slate-500">
                <Music2 className="h-8 w-8 text-slate-400" aria-hidden="true" />
                <span className="text-xs font-medium line-clamp-2">{metadata.title}</span>
              </div>
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500">
                <span className="truncate max-w-[220px]">{metadata.author}</span>
                {metadata.durationSeconds !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatDuration(metadata.durationSeconds)}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">MP3 {bitrate} kbps</span>
                {estimatedSize && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{estimatedSize}</span>
                  </>
                )}
              </div>

              <h2 className="mt-1.5 font-display text-lg font-bold leading-snug text-slate-900 sm:text-xl">
                {metadata.title}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onConvertAndDownload}
                disabled={isConverting}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-65 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 cursor-pointer"
              >
                {isConverting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Đang chuyển đổi MP3...</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Tải xuống MP3 ({bitrate} kbps)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onReset}
                disabled={isConverting}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Đổi video khác
              </button>
            </div>
          </div>
        </div>

        {isCompleted && downloadBlobUrl && (
          <div className="mt-5 border-t border-slate-100 pt-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-sm font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Đã chuyển đổi xong. Bạn có thể nghe thử hoặc lưu lại tệp MP3.</span>
              </div>
              <a
                href={downloadBlobUrl}
                download={filename}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Lưu lại tệp MP3</span>
              </a>
            </div>
            <audio
              controls
              src={downloadBlobUrl}
              className="mt-3 w-full"
              aria-label={`Nghe thử ${metadata.title}`}
            />
          </div>
        )}

        {errorMessage && status === 'error' && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-slate-800"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <div className="space-y-2">
                <p className="font-medium text-slate-900">{errorMessage}</p>
                {errorCode === 'YOUTUBE_BOT_CHECK' && (
                  <p className="text-xs leading-relaxed text-slate-600">
                    Khi triển khai trên máy chủ đám mây, YouTube thường chặn luồng tải trực tiếp nếu thiếu cookie phiên đăng nhập. Bạn có thể mở video gốc hoặc cấu hình biến môi trường <code className="font-mono text-slate-800">YOUTUBE_COOKIE</code> trên máy chủ để tải trực tiếp.
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onConvertAndDownload}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Thử chuyển đổi lại</span>
                  </button>
                  <a
                    href={metadata.canonicalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
                  >
                    <span>Mở trên YouTube</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
