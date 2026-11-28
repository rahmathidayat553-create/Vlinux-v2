import { useState } from 'react';
import {
  Lock,
  Play,
  RotateCcw,
  Star,
  Terminal,
  Shield,
  FolderOpen,
  Network,
  Globe,
  Mail,
  Server,
  Database,
  Compass,
  Copy,
  Check,
} from 'lucide-react';
import { getCompletedCount, getRankFromScore, getTotalScore } from '../engine/scoring';
import type { LevelDef, SaveData } from '../engine/types';
import { LEVELS, SANDBOX_LEVEL } from '../levels';
import { GENERAL_CHEATSHEET, SERVICE_MATERIALS } from '../content/materials';
import { ServiceProgressChart } from './ServiceProgressChart';

interface HomeViewProps {
  saveData: SaveData;
  activeTab: 'misi' | 'materi' | 'cheatsheet';
  onTabChange: (tab: 'misi' | 'materi' | 'cheatsheet') => void;
  onStartLevel: (levelId: number) => void;
  onOpenCertificate: () => void;
}

const LEVEL_ICONS: Record<string, typeof Shield> = {
  ssh: Shield,
  ftp: FolderOpen,
  dhcp: Network,
  dns: Globe,
  mail: Mail,
  web: Server,
  db: Database,
  sandbox: Compass,
};

export function HomeView({
  saveData,
  activeTab,
  onTabChange,
  onStartLevel,
  onOpenCertificate,
}: HomeViewProps) {
  const [selectedMaterialKey, setSelectedMaterialKey] = useState<string>('ssh');
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const totalScore = getTotalScore(saveData.scores);
  const completedCount = getCompletedCount(saveData.scores);
  const rank = getRankFromScore(totalScore);

  const isUnlocked = (lvl: LevelDef) => {
    if (saveData.settings.teacherMode) return true;
    if (lvl.id === 1) return true;
    const prev = saveData.scores[lvl.id - 1];
    return Boolean(prev && prev.stars > 0);
  };

  const nextLevel =
    LEVELS.find((l) => isUnlocked(l) && !(saveData.scores[l.id]?.stars > 0)) ?? LEVELS[0];

  const handleCopy = (cmd: string) => {
    navigator.clipboard?.writeText(cmd).catch(() => undefined);
    setCopiedCmd(cmd);
    setTimeout(() => setCopiedCmd(null), 1500);
  };

  const activeMaterial =
    SERVICE_MATERIALS.find((m) => m.key === selectedMaterialKey) ?? SERVICE_MATERIALS[0];

  return (
    <main className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      {/* Hero & Statistics */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-wider text-sky-600 dark:text-sky-400">
              Laboratorium Administrasi Sistem Jaringan · SMK TKJ
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
              Praktik Server Linux Tanpa Takut Salah
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              Konfigurasikan SSH, FTP, DHCP, DNS, Mail, Apache Web Server, dan MariaDB langsung di terminal simulasi dengan validasi konfigurasi nyata dan pendampingan AI Tutor Sokratik.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onStartLevel(nextLevel.id)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-500 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>
                {completedCount === 0
                  ? 'Mulai Level 1: OpenSSH'
                  : `Lanjutkan Level ${nextLevel.id}: ${nextLevel.serviceLabel}`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onStartLevel(SANDBOX_LEVEL.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Terminal className="w-4 h-4" aria-hidden="true" />
              <span>Mode Bebas</span>
            </button>
          </div>
        </div>

        {/* Summary Metrics & How-to-Play */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between space-y-6">
          <div className="grid grid-cols-3 gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Total Skor</div>
              <div className="text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                {totalScore}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Level Tuntas</div>
              <div className="text-2xl font-display font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                {completedCount}/7
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Pangkat</div>
              <div className="text-sm sm:text-base font-display font-bold text-sky-600 dark:text-sky-400 mt-2 leading-snug">
                {rank.title}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-sm font-display font-semibold text-slate-900 dark:text-white">
              Alur Kerja SysAdmin di Setiap Misi
            </h2>
            <ol className="space-y-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              <li>1. Pasang paket layanan dengan <code className="font-mono text-sky-600 dark:text-sky-400">sudo apt install</code></li>
              <li>2. Ubah konfigurasi di <code className="font-mono text-sky-600 dark:text-sky-400">/etc/...</code> memakai <code className="font-mono text-sky-600 dark:text-sky-400">sudo nano</code></li>
              <li>3. Muat ulang layanan lewat <code className="font-mono text-sky-600 dark:text-sky-400">sudo systemctl restart</code></li>
              <li>4. Uji koneksi dan tanyakan ke AI Tutor bila muncul error</li>
            </ol>
          </div>
        </div>
      </section>

      {/* Service Module Progress Visualization (Recharts) */}
      <ServiceProgressChart
        levels={LEVELS}
        scores={saveData.scores}
        theme={saveData.settings.theme}
      />

      {/* Section Tabs */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div role="tablist" aria-label="Konten beranda" className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              role="tab"
              aria-selected={activeTab === 'misi'}
              type="button"
              onClick={() => onTabChange('misi')}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'misi'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Daftar Misi (7)
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'materi'}
              type="button"
              onClick={() => onTabChange('materi')}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'materi'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Materi Layanan
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'cheatsheet'}
              type="button"
              onClick={() => onTabChange('cheatsheet')}
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'cheatsheet'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Cheat Sheet
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenCertificate}
            className="text-sm font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
          >
            Buat Sertifikat PNG →
          </button>
        </div>

        {/* Tab: Misi */}
        {activeTab === 'misi' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {LEVELS.map((lvl) => {
              const unlocked = isUnlocked(lvl);
              const score = saveData.scores[lvl.id];
              const done = Boolean(score && score.stars > 0);
              const Icon = LEVEL_ICONS[lvl.key] ?? Server;

              return (
                <article
                  key={lvl.id}
                  className={`rounded-xl border p-5 flex flex-col justify-between transition-colors ${
                    unlocked
                      ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-sky-500/60'
                      : 'border-slate-200/70 dark:border-slate-800/50 bg-slate-100/60 dark:bg-slate-900/40 opacity-65'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">
                        Level {String(lvl.id).padStart(2, '0')} · {lvl.ip}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {!unlocked ? (
                          <>
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Terkunci</span>
                          </>
                        ) : done ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            Tuntas · {score?.best ?? 0} poin
                          </span>
                        ) : (
                          <span className="text-sky-600 dark:text-sky-400 font-medium">Siap Dikerjakan</span>
                        )}
                      </span>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-sky-600 dark:text-sky-400 shrink-0">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                          {lvl.name}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {lvl.subtitle}
                        </p>
                      </div>
                    </div>

                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                      {lvl.story}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-1" aria-label={`Bintang: ${score?.stars ?? 0} dari 3`}>
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={`w-4 h-4 ${
                            (score?.stars ?? 0) >= n
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-slate-300 dark:text-slate-700'
                          }`}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onStartLevel(lvl.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        unlocked
                          ? 'bg-sky-600 text-white hover:bg-sky-500 cursor-pointer'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      {done ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Mainkan Lagi</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{unlocked ? 'Mulai Lab' : 'Terkunci'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}

            {/* Sandbox Card */}
            <article className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0E1420] p-5 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums">Sandbox · {SANDBOX_LEVEL.ip}</span>
                  <span>Selalu Terbuka</span>
                </div>
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-lg bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
                    <Compass className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                      {SANDBOX_LEVEL.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {SANDBOX_LEVEL.subtitle}
                    </p>
                  </div>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {SANDBOX_LEVEL.story}
                </p>
              </div>
              <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => onStartLevel(0)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Buka Terminal Bebas</span>
                </button>
              </div>
            </article>
          </div>
        )}

        {/* Tab: Materi */}
        {activeTab === 'materi' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-1.5">
              {SERVICE_MATERIALS.map((mat) => (
                <button
                  key={mat.key}
                  type="button"
                  onClick={() => setSelectedMaterialKey(mat.key)}
                  className={`w-full text-left px-4 py-3 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                    selectedMaterialKey === mat.key
                      ? 'border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {mat.title}
                </button>
              ))}
            </div>

            <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-6">
              <div>
                <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white">
                  {activeMaterial.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                  {activeMaterial.summary}
                </p>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Alur Konfigurasi Standar
                </h4>
                <ol className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside">
                  {activeMaterial.workflow.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  File Konfigurasi Terkait
                </h4>
                <div className="flex flex-wrap gap-4 text-xs font-mono text-sky-600 dark:text-sky-400">
                  {activeMaterial.configPaths.map((p) => (
                    <span key={p}>{p}</span>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Kesalahan Umum yang Sering Terjadi
                </h4>
                <ul className="space-y-1.5 text-sm text-rose-600 dark:text-rose-400 list-disc list-inside">
                  {activeMaterial.commonErrors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Tab: Cheat Sheet */}
        {activeTab === 'cheatsheet' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {GENERAL_CHEATSHEET.map((grp) => (
                <div
                  key={grp.group}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3"
                >
                  <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                    {grp.group}
                  </h3>
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {grp.items.map((item) => (
                      <div key={item.cmd} className="py-2.5 flex items-start justify-between gap-3">
                        <div>
                          <code className="text-xs font-mono text-sky-600 dark:text-sky-400 block">
                            {item.cmd}
                          </code>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                            {item.desc}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.cmd)}
                          aria-label={`Salin perintah ${item.cmd}`}
                          className="p-1.5 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                        >
                          {copiedCmd === item.cmd ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {SERVICE_MATERIALS.map((mat) => (
                <div
                  key={mat.key}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3"
                >
                  <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                    {mat.title}
                  </h3>
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {mat.cheatSheet.map((item) => (
                      <div key={item.cmd} className="py-2.5 flex items-start justify-between gap-3">
                        <div>
                          <code className="text-xs font-mono text-emerald-600 dark:text-emerald-400 block">
                            {item.cmd}
                          </code>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                            {item.desc}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.cmd)}
                          aria-label={`Salin perintah ${item.cmd}`}
                          className="p-1.5 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                        >
                          {copiedCmd === item.cmd ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
