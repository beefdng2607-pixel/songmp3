export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-display font-semibold text-slate-900">SóngMP3</span>
          <span aria-hidden="true">·</span>
          <span>Chỉ sử dụng để chuyển đổi nội dung cá nhân và video được phép tải xuống.</span>
        </div>
        <a
          href="#chuyen-doi"
          className="font-medium text-slate-700 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
        >
          Lên đầu trang
        </a>
      </div>
    </footer>
  );
}
