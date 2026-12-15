import { RotateCw, Trash2 } from 'lucide-react';
import type { ConversionRecord } from '../types/converter.ts';
import { formatDuration } from '../utils/youtube.ts';

interface HistoryListProps {
  items: ConversionRecord[];
  onReuseRecord: (record: ConversionRecord) => void;
  onRemoveRecord: (id: string) => void;
  onClearAll: () => void;
}

function formatVietnameseTime(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    }).format(new Date(isoDate));
  } catch {
    return '';
  }
}

export function HistoryList({
  items,
  onReuseRecord,
  onRemoveRecord,
  onClearAll,
}: HistoryListProps) {
  return (
    <section id="lich-su" className="mx-auto max-w-5xl border-t border-slate-200 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Lịch sử chuyển đổi gần đây
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Lưu cục bộ trên trình duyệt của bạn (<span className="font-mono tabular-nums">{items.length}</span> mục).
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-rose-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Xóa lịch sử</span>
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            Chưa có video nào được chuyển đổi trong phiên này.
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Sau khi tải xuống tệp MP3, danh sách các bản nhạc gần đây sẽ xuất hiện tại đây để bạn tìm lại nhanh chóng.
          </p>
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
            >
              <div className="flex min-w-0 items-center gap-4">
                <img
                  src={item.thumbnailUrl}
                  alt={`Ảnh của ${item.title}`}
                  referrerPolicy="no-referrer"
                  className="h-14 w-24 shrink-0 rounded-lg bg-slate-100 object-cover"
                />
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-semibold text-slate-900 sm:text-base">
                    {item.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    <span className="truncate max-w-[180px]">{item.author}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{item.bitrate} kbps</span>
                    {item.durationSeconds !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatDuration(item.durationSeconds)}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatVietnameseTime(item.convertedAt)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={() => onReuseRecord(item)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Chuyển đổi lại</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveRecord(item.id)}
                  aria-label={`Xóa "${item.title}" khỏi lịch sử`}
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
