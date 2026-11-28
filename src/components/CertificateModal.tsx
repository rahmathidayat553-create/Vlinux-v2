import { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import type { SaveData } from '../engine/types';
import { downloadCanvasAsPng, renderCertificateToCanvas } from '../utils/certificate';

interface CertificateModalProps {
  open: boolean;
  saveData: SaveData;
  onClose: () => void;
}

export function CertificateModal({ open, saveData, onClose }: CertificateModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [studentName, setStudentName] = useState('Siswa SMK TKJ');

  useEffect(() => {
    if (open && canvasRef.current) {
      renderCertificateToCanvas(canvasRef.current, studentName, saveData);
    }
  }, [open, studentName, saveData]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cert-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 id="cert-title" className="text-lg font-display font-bold">
            Sertifikat Penyelesaian Vlinux
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup sertifikat"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1">
              <label htmlFor="cert-student-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Nama Lengkap pada Sertifikat
              </label>
              <input
                id="cert-student-name"
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Masukkan nama lengkap..."
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (canvasRef.current) {
                  downloadCanvasAsPng(canvasRef.current, 'sertifikat-vlinux.png');
                }
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Unduh PNG</span>
            </button>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden bg-[#0B0F17]">
            <canvas
              ref={canvasRef}
              aria-label="Pratinjau sertifikat penyelesaian"
              className="w-full h-auto block"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
