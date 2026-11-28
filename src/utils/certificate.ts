import { getCompletedCount, getRankFromScore, getTotalScore } from '../engine/scoring';
import type { SaveData } from '../engine/types';
import { LEVELS } from '../levels';

export function renderCertificateToCanvas(
  canvas: HTMLCanvasElement,
  studentName: string,
  saveData: SaveData,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = 1200;
  const H = 820;
  canvas.width = W;
  canvas.height = H;

  // Deep slate backdrop
  ctx.fillStyle = '#0B0F17';
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural border
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  ctx.strokeStyle = '#0284C7';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(52, 52, W - 104, H - 104);

  // Header brand
  ctx.fillStyle = '#38BDF8';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('VLINUX · LABORATORIUM ADMINISTRASI SERVER LINUX', 96, 122);

  // Title
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 52px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Sertifikat Penyelesaian', 96, 198);

  // Subtitle
  ctx.fillStyle = '#94A3B8';
  ctx.font = '400 22px "DM Sans", sans-serif';
  ctx.fillText('Diberikan kepada peserta didik yang telah menyelesaikan praktik konfigurasi layanan server:', 96, 248);

  // Student Name
  const displayName = studentName.trim() || 'Siswa SMK TKJ';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(displayName, 96, 326);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 348);
  ctx.lineTo(740, 348);
  ctx.stroke();

  // Stats summary
  const totalScore = getTotalScore(saveData.scores);
  const completedCount = getCompletedCount(saveData.scores);
  const rank = getRankFromScore(totalScore);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 20px "DM Sans", sans-serif';
  ctx.fillText(`Total Skor: ${totalScore} poin   ·   Level Tuntas: ${completedCount} / ${LEVELS.length}   ·   Pangkat: ${rank.title}`, 96, 396);

  // Completed modules grid
  let y = 456;
  LEVELS.forEach((lvl, idx) => {
    const colX = idx < 4 ? 96 : 620;
    const rowY = idx < 4 ? y + idx * 54 : y + (idx - 4) * 54;
    const sc = saveData.scores[lvl.id];
    const done = Boolean(sc && sc.stars > 0);

    ctx.fillStyle = done ? '#10B981' : '#475569';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText(done ? '[SELESAI]' : '[BELUM]  ', colX, rowY);

    ctx.fillStyle = done ? '#F1F5F9' : '#64748B';
    ctx.font = '500 19px "DM Sans", sans-serif';
    ctx.fillText(`L${lvl.id}. ${lvl.serviceLabel}`, colX + 115, rowY);

    if (done && sc) {
      ctx.fillStyle = '#FBBF24';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText(`${sc.best} pts (${sc.stars}★)`, colX + 320, rowY);
    }
  });

  // Footer date
  const today = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  ctx.fillStyle = '#94A3B8';
  ctx.font = '400 17px "DM Sans", sans-serif';
  ctx.fillText(`Diterbitkan secara lokal melalui Vlinux pada ${today}`, 96, 725);
}

export function downloadCanvasAsPng(canvas: HTMLCanvasElement, filename: string): void {
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
