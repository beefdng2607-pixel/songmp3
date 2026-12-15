import { useCallback, useEffect, useState } from 'react';
import { ConverterBox } from './components/ConverterBox.tsx';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { HistoryList } from './components/HistoryList.tsx';
import { QualityGuide } from './components/QualityGuide.tsx';
import { VideoPreviewCard } from './components/VideoPreviewCard.tsx';
import type {
  AudioBitrate,
  ConversionRecord,
  ConverterStatus,
  VideoMetadata,
} from './types/converter.ts';
import {
  addConversionToHistory,
  clearConversionHistory,
  loadConversionHistory,
  removeConversionFromHistory,
} from './utils/history.ts';
import { extractYouTubeVideoId, sanitizeDownloadFilename } from './utils/youtube.ts';

const SAMPLE_YOUTUBE_URL = 'https://www.youtube.com/watch?v=jNQXAC9IVRw';

export default function App() {
  const [url, setUrl] = useState('');
  const [bitrate, setBitrate] = useState<AudioBitrate>(192);
  const [status, setStatus] = useState<ConverterStatus>('idle');
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [clipboardHint, setClipboardHint] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [apiErrorCode, setApiErrorCode] = useState<string | null>(null);
  const [downloadBlobUrl, setDownloadBlobUrl] = useState<string | null>(null);
  const [history, setHistory] = useState<ConversionRecord[]>(() => loadConversionHistory());

  useEffect(() => {
    return () => {
      if (downloadBlobUrl) {
        URL.revokeObjectURL(downloadBlobUrl);
      }
    };
  }, [downloadBlobUrl]);

  const revokeCurrentBlob = useCallback(() => {
    setDownloadBlobUrl((prev) => {
      if (prev) {
        URL.revokeObjectURL(prev);
      }
      return null;
    });
  }, []);

  const fetchVideoInfo = useCallback(
    async (targetUrl: string) => {
      const trimmed = targetUrl.trim();
      setClipboardHint(null);

      if (!trimmed) {
        setValidationError('Vui lòng dán đường dẫn video YouTube trước khi tiếp tục.');
        return;
      }

      const videoId = extractYouTubeVideoId(trimmed);
      if (!videoId) {
        setValidationError(
          'Đường dẫn chưa đúng định dạng YouTube (ví dụ: https://www.youtube.com/watch?v=... hoặc https://youtu.be/...).'
        );
        return;
      }

      setValidationError(null);
      setApiError(null);
      setApiErrorCode(null);
      revokeCurrentBlob();
      setMetadata(null);
      setStatus('fetching-info');

      try {
        const res = await fetch(`/api/info?url=${encodeURIComponent(trimmed)}`);
        const payload = await res.json();

        if (!res.ok) {
          setStatus('error');
          setApiError(
            typeof payload?.error === 'string'
              ? payload.error
              : 'Không thể lấy thông tin video từ YouTube.'
          );
          setApiErrorCode(typeof payload?.code === 'string' ? payload.code : null);
          return;
        }

        setMetadata(payload as VideoMetadata);
        setStatus('ready');
      } catch {
        setStatus('error');
        setApiError('Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại.');
        setApiErrorCode('NETWORK_ERROR');
      }
    },
    [revokeCurrentBlob]
  );

  const handleUrlChange = (nextUrl: string) => {
    setUrl(nextUrl);
    if (validationError) {
      setValidationError(null);
    }
    if (clipboardHint) {
      setClipboardHint(null);
    }
  };

  const handlePaste = useCallback(async () => {
    setValidationError(null);
    try {
      if (!navigator.clipboard?.readText) {
        setClipboardHint('Trình duyệt không hỗ trợ đọc khay nhớ tạm. Bạn hãy nhấn Ctrl+V hoặc giữ ô nhập để dán link.');
        return;
      }
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setClipboardHint('Khay nhớ tạm đang trống. Hãy sao chép link YouTube trước.');
        return;
      }
      setUrl(text.trim());
      setClipboardHint(null);
      if (extractYouTubeVideoId(text.trim())) {
        void fetchVideoInfo(text.trim());
      }
    } catch {
      setClipboardHint('Không thể truy cập khay nhớ tạm tự động. Bạn hãy dán link trực tiếp vào ô bên trên.');
    }
  }, [fetchVideoInfo]);

  const handleQuickPasteFromHeader = useCallback(() => {
    const input = document.getElementById('youtube-url-input');
    input?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    input?.focus();
    void handlePaste();
  }, [handlePaste]);

  const handleSampleClick = () => {
    setUrl(SAMPLE_YOUTUBE_URL);
    setValidationError(null);
    setClipboardHint(null);
    void fetchVideoInfo(SAMPLE_YOUTUBE_URL);
  };

  const handleReset = () => {
    revokeCurrentBlob();
    setUrl('');
    setMetadata(null);
    setValidationError(null);
    setClipboardHint(null);
    setApiError(null);
    setApiErrorCode(null);
    setStatus('idle');
  };

  const handleConvertAndDownload = async () => {
    if (!metadata) return;

    setApiError(null);
    setApiErrorCode(null);
    revokeCurrentBlob();
    setStatus('converting');

    try {
      const endpoint = `/api/convert?url=${encodeURIComponent(
        metadata.canonicalUrl
      )}&bitrate=${bitrate}`;
      const res = await fetch(endpoint);

      if (!res.ok) {
        let errorMsg = 'Không thể chuyển đổi video này sang MP3.';
        let errorCode: string | null = null;
        try {
          const payload = await res.json();
          if (typeof payload?.error === 'string') {
            errorMsg = payload.error;
          }
          if (typeof payload?.code === 'string') {
            errorCode = payload.code;
          }
        } catch {
          // Non-JSON error response
        }
        setStatus('error');
        setApiError(errorMsg);
        setApiErrorCode(errorCode);
        return;
      }

      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const filename = sanitizeDownloadFilename(metadata.title, bitrate);

      setDownloadBlobUrl(objectUrl);
      setStatus('completed');

      const record: ConversionRecord = {
        id: `${metadata.videoId}-${bitrate}-${Date.now()}`,
        videoId: metadata.videoId,
        url: metadata.canonicalUrl,
        title: metadata.title,
        author: metadata.author,
        thumbnailUrl: metadata.thumbnailUrl,
        bitrate,
        durationSeconds: metadata.durationSeconds,
        convertedAt: new Date().toISOString(),
      };
      setHistory((prev) => addConversionToHistory(prev, record));

      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch {
      setStatus('error');
      setApiError('Mất kết nối trong khi chuyển đổi âm thanh. Vui lòng thử lại.');
      setApiErrorCode('NETWORK_ERROR');
    }
  };

  const handleBitrateChange = (nextBitrate: AudioBitrate) => {
    setBitrate(nextBitrate);
    if (metadata && (status === 'completed' || status === 'error')) {
      revokeCurrentBlob();
      setApiError(null);
      setApiErrorCode(null);
      setStatus('ready');
    }
  };

  const handleReuseRecord = (record: ConversionRecord) => {
    setUrl(record.url);
    setBitrate(record.bitrate);
    setValidationError(null);
    document.getElementById('chuyen-doi')?.scrollIntoView({ behavior: 'smooth' });
    void fetchVideoInfo(record.url);
  };

  const handleRemoveRecord = (id: string) => {
    setHistory((prev) => removeConversionFromHistory(prev, id));
  };

  const handleClearHistory = () => {
    setHistory(clearConversionHistory());
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header onQuickPaste={handleQuickPasteFromHeader} />

      <main className="flex-1 px-4 sm:px-6">
        <ConverterBox
          url={url}
          bitrate={bitrate}
          isLoading={status === 'fetching-info'}
          hasActivePreview={Boolean(metadata)}
          validationError={validationError}
          clipboardHint={clipboardHint}
          onUrlChange={handleUrlChange}
          onBitrateChange={handleBitrateChange}
          onSubmit={() => void fetchVideoInfo(url)}
          onPasteClick={() => void handlePaste()}
          onSampleClick={handleSampleClick}
          onClearClick={handleReset}
        />

        <VideoPreviewCard
          status={status}
          metadata={metadata}
          bitrate={bitrate}
          errorMessage={apiError}
          errorCode={apiErrorCode}
          downloadBlobUrl={downloadBlobUrl}
          onConvertAndDownload={() => void handleConvertAndDownload()}
          onRetryInfo={() => void fetchVideoInfo(url)}
          onReset={handleReset}
        />

        <QualityGuide
          selectedBitrate={bitrate}
          onSelectBitrate={(b) => {
            handleBitrateChange(b);
            document.getElementById('chuyen-doi')?.scrollIntoView({ behavior: 'smooth' });
          }}
        />

        <HistoryList
          items={history}
          onReuseRecord={handleReuseRecord}
          onRemoveRecord={handleRemoveRecord}
          onClearAll={handleClearHistory}
        />
      </main>

      <Footer />
    </div>
  );
}
