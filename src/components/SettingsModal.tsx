import { useRef, useState } from 'react';
import { X, Download, Upload, Trash2 } from 'lucide-react';
import type { AppSettings, SaveData, TutorMode } from '../engine/types';
import { validateImportedSaveData } from '../store/persistence';

interface SettingsModalProps {
  open: boolean;
  saveData: SaveData;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onImportSave: (data: SaveData) => void;
  onResetProgress: () => void;
}

export function SettingsModal({
  open,
  saveData,
  onClose,
  onUpdateSettings,
  onImportSave,
  onResetProgress,
}: SettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);

  if (!open) return null;

  const { settings } = saveData;

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(saveData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vlinux-progres-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMsg({ text: 'Progres berhasil diekspor ke file JSON.', kind: 'ok' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const validated = validateImportedSaveData(text);
      if (!validated) {
        setStatusMsg({ text: 'File JSON tidak valid atau skema tidak cocok.', kind: 'err' });
        return;
      }
      onImportSave(validated);
      setStatusMsg({ text: 'Progres berhasil dimuat dari file JSON.', kind: 'ok' });
    } catch {
      setStatusMsg({ text: 'Gagal membaca file JSON.', kind: 'err' });
    } finally {
      e.target.value = '';
    }
  };

  const tutorModes: { id: TutorMode; label: string; desc: string }[] = [
    { id: 'belajar', label: 'Belajar', desc: 'Jenjang 1–3 aktif (−5 poin jika naik ke contoh perintah).' },
    { id: 'latihan', label: 'Latihan', desc: 'Maks. jenjang 2 (konsep & lokasi, −10 poin per sesi).' },
    { id: 'ujian', label: 'Ujian', desc: 'Tutor nonaktif untuk petunjuk, hanya bisa menjelaskan pesan error.' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-2xl max-h-[90vh] overflow-y-auto vlinux-scroll">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 id="settings-title" className="text-lg font-display font-bold">
            Pengaturan Vlinux
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Mode Tutor */}
          <fieldset className="space-y-2.5">
            <legend className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Mode AI Tutor
            </legend>
            <div className="grid grid-cols-1 gap-2">
              {tutorModes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateSettings({ tutorMode: m.id })}
                  className={`text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer ${
                    settings.tutorMode === m.id
                      ? 'border-sky-500 bg-sky-500/10 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-sm font-semibold">
                    <span>{m.label}</span>
                    {settings.tutorMode === m.id && (
                      <span className="text-xs text-sky-600 dark:text-sky-400">Aktif</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{m.desc}</p>
                </button>
              ))}
            </div>
          </fieldset>

          {/* Toggles */}
          <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-5">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium">Mode Guru (Buka Semua Level)</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Membuka Level 1–7 secara langsung untuk demo di kelas.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.teacherMode}
                onChange={(e) => onUpdateSettings({ teacherMode: e.target.checked })}
                className="w-5 h-5 accent-sky-600 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium">Efek Suara Umpan Balik</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Nada singkat saat tujuan selesai, error, atau level tuntas.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.sound}
                onChange={(e) => onUpdateSettings({ sound: e.target.checked })}
                className="w-5 h-5 accent-sky-600 cursor-pointer"
              />
            </label>
          </div>

          {/* Theme & Terminal Font Size */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-200 dark:border-slate-800 pt-5">
            <div>
              <label className="block text-sm font-medium mb-2">Tema Tampilan</label>
              <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ theme: 'dark' })}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    settings.theme === 'dark'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Gelap
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ theme: 'light' })}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    settings.theme === 'light'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Terang
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="term-font-size" className="block text-sm font-medium mb-2">
                Ukuran Huruf Terminal: <span className="font-mono tabular-nums">{settings.fontSize}px</span>
              </label>
              <input
                id="term-font-size"
                type="range"
                min={12}
                max={18}
                step={1}
                value={settings.fontSize}
                onChange={(e) => onUpdateSettings({ fontSize: Number(e.target.value) })}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </div>
          </div>

          {/* Progres JSON Export / Import / Reset */}
          <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-5">
            <div className="text-sm font-semibold">Cadangkan &amp; Kelola Progres</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Ekspor JSON</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Impor JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Hapus Progres</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                      setStatusMsg({ text: 'Semua progres lokal telah dihapus.', kind: 'ok' });
                    }}
                    className="px-3 py-2 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                  >
                    Ya, Hapus Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              )}
            </div>

            {statusMsg && (
              <p
                role="status"
                className={`text-xs ${
                  statusMsg.kind === 'ok'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {statusMsg.text}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
