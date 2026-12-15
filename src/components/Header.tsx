import { ClipboardPaste } from 'lucide-react';

interface HeaderProps {
  onQuickPaste: () => void;
}

export function Header({ onQuickPaste }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <a
          href="#chuyen-doi"
          className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-rose-600 rounded-sm"
        >
          SóngMP3
        </a>

        <nav
          aria-label="Điều hướng chính"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <a
            href="#chuyen-doi"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Chuyển đổi
          </a>
          <a
            href="#chat-luong"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Chất lượng
          </a>
          <a
            href="#lich-su"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Lịch sử
          </a>
          <a
            href="#huong-dan"
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Hướng dẫn
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onQuickPaste}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 cursor-pointer"
          >
            <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
            <span>Dán link nhanh</span>
          </button>
        </div>
      </div>
    </header>
  );
}
