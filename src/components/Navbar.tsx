import { Settings, Award } from 'lucide-react';

interface NavbarProps {
  activeScreen: 'home' | 'game';
  activeHomeTab: 'misi' | 'materi' | 'cheatsheet';
  onNavigateHome: (tab?: 'misi' | 'materi' | 'cheatsheet') => void;
  onOpenSettings: () => void;
  onOpenCertificate: () => void;
  completedCount: number;
  teacherMode: boolean;
}

export function Navbar({
  activeScreen,
  activeHomeTab,
  onNavigateHome,
  onOpenSettings,
  onOpenCertificate,
  completedCount,
  teacherMode,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-[#0B0F17]/95 backdrop-blur-sm">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigateHome('misi')}
          className="text-lg font-display font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
        >
          Vlinux
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-6 text-sm font-medium">
          <button
            type="button"
            onClick={() => onNavigateHome('misi')}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
              activeScreen === 'home' && activeHomeTab === 'misi'
                ? 'text-sky-600 dark:text-sky-400 underline underline-offset-8 decoration-2'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Misi Lab
          </button>
          <button
            type="button"
            onClick={() => onNavigateHome('materi')}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
              activeScreen === 'home' && activeHomeTab === 'materi'
                ? 'text-sky-600 dark:text-sky-400 underline underline-offset-8 decoration-2'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Materi
          </button>
          <button
            type="button"
            onClick={() => onNavigateHome('cheatsheet')}
            className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
              activeScreen === 'home' && activeHomeTab === 'cheatsheet'
                ? 'text-sky-600 dark:text-sky-400 underline underline-offset-8 decoration-2'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Cheat Sheet
          </button>
          <button
            type="button"
            onClick={onOpenCertificate}
            className="whitespace-nowrap shrink-0 py-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Award className="w-4 h-4" aria-hidden="true" />
            <span>Sertifikat ({completedCount}/7)</span>
          </button>
          {teacherMode && (
            <span className="text-xs font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap shrink-0">
              Mode Guru Aktif
            </span>
          )}
        </nav>

        {/* Zone 3: Single primary utility action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Buka Pengaturan"
            className="inline-flex items-center gap-2 px-3.5 py-1.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
            <span>Pengaturan</span>
          </button>
        </div>
      </div>
    </header>
  );
}
