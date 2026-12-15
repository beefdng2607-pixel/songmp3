import type { AudioBitrate } from '../types/converter.ts';

interface QualityGuideProps {
  selectedBitrate: AudioBitrate;
  onSelectBitrate: (bitrate: AudioBitrate) => void;
}

const QUALITY_TIERS: Array<{
  bitrate: AudioBitrate;
  label: string;
  summary: string;
  detail: string;
}> = [
  {
    bitrate: 128,
    label: '128 kbps · Tiết kiệm dung lượng',
    summary: 'Phù hợp cho podcast, bài giảng và lưu trữ gọn nhẹ.',
    detail: 'Khoảng 0.9 MB mỗi phút âm thanh, tải nhanh trên mạng di động.',
  },
  {
    bitrate: 192,
    label: '192 kbps · Cân bằng khuyên dùng',
    summary: 'Âm thanh rõ ràng cho nghe nhạc hằng ngày trên điện thoại.',
    detail: 'Khoảng 1.4 MB mỗi phút âm thanh, tối ưu giữa độ chi tiết và dung lượng.',
  },
  {
    bitrate: 320,
    label: '320 kbps · Chất lượng cao nhất',
    summary: 'Dành cho tai nghe chất lượng cao và loa ngoài.',
    detail: 'Khoảng 2.3 MB mỗi phút âm thanh, giữ trọn dải tần của bản gốc.',
  },
];

const STEPS = [
  {
    num: '01.',
    title: 'Dán đường dẫn YouTube',
    description:
      'Sao chép link từ thanh địa chỉ trình duyệt hoặc nút Chia sẻ trên YouTube (hỗ trợ youtube.com, youtu.be, Shorts và YouTube Music).',
  },
  {
    num: '02.',
    title: 'Chọn chất lượng MP3',
    description:
      'Kiểm tra tên video, thời lượng và chọn tốc độ bit 128, 192 hoặc 320 kbps tùy theo nhu cầu nghe của bạn.',
  },
  {
    num: '03.',
    title: 'Chuyển đổi và tải về',
    description:
      'Nhấn nút Tải xuống MP3 để máy chủ tách âm thanh và chuyển đổi trực tiếp sang định dạng MP3 tương thích mọi thiết bị.',
  },
];

export function QualityGuide({ selectedBitrate, onSelectBitrate }: QualityGuideProps) {
  return (
    <div className="space-y-16 py-8">
      <section id="chat-luong" className="mx-auto max-w-5xl">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Chọn chất lượng âm thanh phù hợp
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
            Nhấp trực tiếp vào mức chất lượng bên dưới để áp dụng ngay cho lần chuyển đổi tiếp theo.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {QUALITY_TIERS.map((tier) => {
            const isSelected = selectedBitrate === tier.bitrate;
            return (
              <div
                key={tier.bitrate}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                  isSelected
                    ? 'border-rose-300 bg-rose-50/40'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                      {tier.bitrate} kbps
                    </span>
                    {isSelected && (
                      <span className="text-xs font-semibold text-rose-700">Đang chọn</span>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-medium text-slate-900">{tier.summary}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{tier.detail}</p>
                </div>

                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => onSelectBitrate(tier.bitrate)}
                    className={`inline-flex min-h-[40px] w-full items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-rose-600 text-white hover:bg-rose-700'
                        : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {isSelected ? `Đang dùng ${tier.bitrate} kbps` : `Chọn ${tier.bitrate} kbps`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section id="huong-dan" className="mx-auto max-w-5xl border-t border-slate-200 pt-12">
        <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Hướng dẫn sử dụng nhanh
        </h2>

        <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.num} className="space-y-2">
              <div className="font-mono text-sm font-semibold text-rose-600 tabular-nums">
                {step.num}
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-900">{step.title}</h3>
              <p className="text-sm leading-relaxed text-slate-600">{step.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
