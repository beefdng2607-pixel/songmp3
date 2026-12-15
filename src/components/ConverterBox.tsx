import { useRef, type FormEvent } from 'react';
import { ClipboardPaste, Link2, Loader2, PlayCircle, X } from 'lucide-react';
import type { AudioBitrate } from '../types/converter.ts';
import { VALID_BITRATES } from '../utils/youtube.ts';

interface ConverterBoxProps {
  url: string;
  bitrate: AudioBitrate;
  isLoading: boolean;
  hasActivePreview: boolean;
  validationError: string | null;
  clipboardHint: string | null;
  onUrlChange: (value: string) => void;
  onBitrateChange: (bitrate: AudioBitrate) => void;
  onSubmit: () => void;
  onPasteClick: () => void;
  onSampleClick: () => void;
  onClearClick: () => void;
}

export function ConverterBox({
  url,
  bitrate,
  isLoading,
  hasActivePreview,
  validationError,
  clipboardHint,
  onUrlChange,
  onBitrateChange,
  onSubmit,
  onPasteClick,
  onSampleClick,
  onClearClick,
}: ConverterBoxProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <section id="chuyen-doi" className="pt-10 pb-6 sm:pt-14 sm:pb-8">
      <div className="mx-auto max-w-4xl text-center">
        <h1 className="font-display text-[clamp(2rem,4.5vw,3.35rem)] font-bold leading-[1.12] tracking-tight text-slate-900 text-balance">
          Chuyển đổi link YouTube sang MP3 nhanh và đơn giản
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
          Dán đường dẫn video YouTube vào ô bên dưới, chọn tốc độ bit phù hợp và tải tệp âm thanh MP3 về thiết bị của bạn.
        </p>
      </div>

      <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <form onSubmit={handleFormSubmit} noValidate>
          <label
            htmlFor="youtube-url-input"
            className="block text-sm font-semibold text-slate-900"
          >
            Đường dẫn video YouTube
          </label>

          <div className="mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-stretch">
            <div className="relative flex flex-1 items-center">
              <Link2
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                id="youtube-url-input"
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                value={url}
                onChange={(e) => onUrlChange(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                aria-invalid={validationError ? 'true' : 'false'}
                aria-describedby={validationError ? 'url-error-msg' : undefined}
                className={`min-h-[48px] w-full rounded-xl border bg-slate-50/70 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:bg-white focus:outline-2 focus:outline-offset-0 sm:text-base ${
                  url.length > 0 ? 'pr-11' : 'pr-20'
                } ${
                  validationError
                    ? 'border-rose-400 focus:outline-rose-600'
                    : 'border-slate-200 focus:border-slate-400 focus:outline-slate-900'
                }`}
              />

              <div className="absolute right-2 flex items-center gap-1">
                {url.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClearClick();
                      inputRef.current?.focus();
                    }}
                    aria-label="Xóa đường dẫn đã nhập"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onPasteClick}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Dán</span>
                  </button>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold shadow-xs disabled:cursor-not-allowed disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 cursor-pointer sm:text-base ${
                hasActivePreview
                  ? 'bg-slate-900 text-white hover:bg-slate-800 focus-visible:outline-slate-900'
                  : 'bg-rose-600 text-white hover:bg-rose-700 focus-visible:outline-rose-600'
              }`}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Đang kiểm tra...</span>
                </>
              ) : (
                <span>Lấy thông tin video</span>
              )}
            </button>
          </div>

          {validationError && (
            <p
              id="url-error-msg"
              role="alert"
              className="mt-2.5 text-sm font-medium text-rose-700"
            >
              {validationError}
            </p>
          )}

          {clipboardHint && !validationError && (
            <p className="mt-2.5 text-sm text-slate-600">{clipboardHint}</p>
          )}
        </form>

        <div className="mt-5 flex flex-col gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-slate-700">Chất lượng MP3:</span>
            <div
              role="group"
              aria-label="Chọn tốc độ bit MP3"
              className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1"
            >
              {VALID_BITRATES.map((option) => {
                const active = bitrate === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onBitrateChange(option)}
                    className={`min-h-[36px] rounded-lg px-3.5 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {option} kbps
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onSampleClick}
            className="inline-flex min-h-[36px] items-center gap-1.5 self-start text-sm font-medium text-rose-700 hover:text-rose-800 hover:underline transition-colors whitespace-nowrap shrink-0 cursor-pointer sm:self-auto"
          >
            <PlayCircle className="h-4 w-4" aria-hidden="true" />
            <span>Thử video mẫu</span>
          </button>
        </div>
      </div>
    </section>
  );
}
