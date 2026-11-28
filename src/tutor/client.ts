import type { LevelDef, QuizQuestion, TutorReply, TutorRequest } from '../engine/types';

const RATE_STORAGE_KEY = 'vlinux.tutor.rate.v1';

interface RateState {
  lastRequestAt: number;
  hourlyTimestamps: number[];
}

function getRateState(): RateState {
  try {
    const raw = sessionStorage.getItem(RATE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as RateState;
      const oneHourAgo = Date.now() - 3600_000;
      return {
        lastRequestAt: parsed.lastRequestAt || 0,
        hourlyTimestamps: (parsed.hourlyTimestamps || []).filter((t) => t > oneHourAgo),
      };
    }
  } catch {
    // ignore storage errors
  }
  return { lastRequestAt: 0, hourlyTimestamps: [] };
}

function recordRequestTimestamp(): void {
  try {
    const cur = getRateState();
    const now = Date.now();
    cur.lastRequestAt = now;
    cur.hourlyTimestamps.push(now);
    sessionStorage.setItem(RATE_STORAGE_KEY, JSON.stringify(cur));
  } catch {
    // ignore
  }
}

export class TutorClientError extends Error {
  code: 'RATE_LIMIT' | 'HOURLY_QUOTA' | 'OFFLINE' | 'TIMEOUT' | 'SERVER_ERROR';
  constructor(message: string, code: TutorClientError['code']) {
    super(message);
    this.code = code;
  }
}

export function getStaticFallbackHint(level: LevelDef, objectiveIndex: number): TutorReply {
  const obj = level.objectives[objectiveIndex] ?? level.objectives[0];
  if (!obj) {
    return {
      reply: 'Di Mode Bebas, kamu dapat mencoba perintah Linux apa saja. Ketik `help` untuk melihat daftar perintah.',
      level: 1,
    };
  }
  return {
    reply: `Petunjuk cadangan untuk tujuan "${obj.text}":\n${obj.hints[0]}\n\nTips: ${obj.hints[1]}`,
    level: 2,
    relatedObjective: objectiveIndex,
  };
}

export async function requestTutorReply(payload: TutorRequest): Promise<TutorReply> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new TutorClientError('Peramban sedang offline. Gunakan tombol Petunjuk statis di panel Misi.', 'OFFLINE');
  }

  const rate = getRateState();
  const now = Date.now();
  const waitMs = 4000 - (now - rate.lastRequestAt);
  if (waitMs > 0) {
    throw new TutorClientError(
      `Tunggu ${Math.ceil(waitMs / 1000)} detik sebelum bertanya lagi.`,
      'RATE_LIMIT',
    );
  }
  if (rate.hourlyTimestamps.length >= 40) {
    throw new TutorClientError(
      'Batas 40 pertanyaan per jam tercapai. Gunakan Petunjuk statis sementara waktu.',
      'HOURLY_QUOTA',
    );
  }

  recordRequestTimestamp();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 22000);

  try {
    const res = await fetch('/api/tutor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as Partial<TutorReply> & { error?: string };

    if (!res.ok) {
      if (res.status === 429) {
        throw new TutorClientError(
          data.error || 'Kuota AI Tutor sedang penuh. Coba lagi sebentar atau pakai Petunjuk statis.',
          'HOURLY_QUOTA',
        );
      }
      throw new TutorClientError(
        data.error || `Gagal menghubungi AI Tutor (HTTP ${res.status}).`,
        'SERVER_ERROR',
      );
    }

    if (!data.reply) {
      throw new TutorClientError('Respons tutor kosong.', 'SERVER_ERROR');
    }

    return {
      reply: data.reply,
      level: data.level === 2 || data.level === 3 ? data.level : 1,
      suggestedCommand: data.suggestedCommand,
      relatedObjective: data.relatedObjective,
    };
  } catch (err) {
    if (err instanceof TutorClientError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new TutorClientError('Waktu tunggu tutor habis (15 detik). Silakan coba lagi atau gunakan Petunjuk.', 'TIMEOUT');
    }
    throw new TutorClientError('Koneksi ke layanan AI Tutor gagal.', 'SERVER_ERROR');
  } finally {
    clearTimeout(timeout);
  }
}

export async function requestReflectionQuiz(params: {
  levelName: string;
  concepts: string[];
  recentCommands: string[];
}): Promise<QuizQuestion[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch('/api/quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as { questions?: QuizQuestion[] };
    return Array.isArray(data.questions) ? data.questions.slice(0, 3) : [];
  } finally {
    clearTimeout(timeout);
  }
}
