import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import type { TutorReply, TutorRequest } from './src/engine/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRIMARY_MODEL = process.env.VLINUX_TUTOR_MODEL || 'gemini-4-hydrogen';
const FALLBACK_MODEL = process.env.VLINUX_TUTOR_FALLBACK_MODEL || 'gemini-3.1-flash-lite';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Simple stateless in-memory per-IP rate limiter
const ipBuckets = new Map<string, number[]>();

function checkIpRateLimit(ip: string, maxPerHour = 80): boolean {
  const now = Date.now();
  const cutoff = now - 3600_000;
  const arr = (ipBuckets.get(ip) ?? []).filter((t) => t > cutoff);
  if (arr.length >= maxPerHour) {
    ipBuckets.set(ip, arr);
    return false;
  }
  arr.push(now);
  ipBuckets.set(ip, arr);
  return true;
}

function buildTutorSystemInstruction(reqBody: TutorRequest): string {
  const modeRule =
    reqBody.mode === 'ujian'
      ? 'MODE UJIAN: Kamu hanya boleh menjelaskan arti pesan error baris per baris atau konsep umum. DILARANG KERAS memberi perintah lengkap, nama opsi pasti, atau mengisi suggestedCommand.'
      : reqBody.mode === 'latihan'
        ? 'MODE LATIHAN: Maksimal jenjang 2 (konsep dan lokasi file/opsi). JANGAN pernah memberikan perintah lengkap siap salin atau mengisi suggestedCommand.'
        : 'MODE BELAJAR: Ikuti jenjang bertahap: (1) pertanyaan pancingan -> (2) konsep + lokasi file/opsi -> (3) contoh perintah. Naik jenjang hanya jika siswa meminta penjelasan lebih lanjut atau sudah mencoba dan masih gagal.';

  return [
    'Kamu adalah Tutor AI Vlinux untuk siswa SMK jurusan TKJ/ASJ.',
    'Gaya bahasa: Bahasa Indonesia santai-sopan, kalimat ringkas dan jelas, pertahankan istilah teknis asli (Port, systemctl, VirtualHost, GRANT, dll).',
    modeRule,
    'Selalu kaitkan jawaban dengan kondisi server nyata siswa yang diberikan di konteks (misalnya: apakah paket sudah terinstal, apakah baris konfigurasi masih bertanda #, atau apakah layanan belum di-restart).',
    'Jika siswa bertanya di luar administrasi server Linux/jaringan, tolak dengan sopan dan arahkan kembali ke misi aktif.',
    'JANGAN mengarang perintah di luar daftar supportedCommands yang diberikan di konteks.',
    'Jika tidak ada perintah yang aman/perlu ditempel, biarkan suggestedCommand kosong atau tidak disertakan.',
  ].join('\n');
}

function formatContextPrompt(reqBody: TutorRequest): string {
  const { context, messages, objectiveIndex, explainOnly } = reqBody;
  const objs = context.objectives
    .map((o) => `  [${o.done ? 'SELESAI' : 'BELUM'}] #${o.index + 1}: ${o.text}`)
    .join('\n');

  const cmds = context.recentCommands
    .slice(-10)
    .map((c) => `$ ${c.cmd}\n${c.isError ? '[ERROR] ' : ''}${c.output}`)
    .join('\n---\n');

  const files = Object.entries(context.relevantFiles)
    .map(([fp, content]) => `=== ${fp} ===\n${content}`)
    .join('\n\n');

  const historyText = messages
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Siswa' : 'Tutor'}: ${m.text}`)
    .join('\n');

  return [
    `Level: ${context.levelName}`,
    `Cerita: ${context.levelStory}`,
    `Daftar Tujuan:\n${objs}`,
    `Fokus Tujuan Saat Ini: #${objectiveIndex + 1}`,
    `Permintaan khusus: ${explainOnly ? 'Siswa meminta penjelasan error/output terminal.' : 'Bimbingan interaktif Sokratik.'}`,
    `Snapshot Server: user=${context.serverSnapshot.user}, cwd=${context.serverSnapshot.cwd}, paket=[${context.serverSnapshot.pkgs.join(', ')}], layanan_aktif=[${context.serverSnapshot.activeServices.join(', ')}], ufw=${context.serverSnapshot.ufwEnabled ? 'active' : 'inactive'} (${context.serverSnapshot.ufwAllow.join(', ')})`,
    context.lastError ? `Error Terakhir: ${context.lastError}` : '',
    context.lastStatusOutput ? `Systemctl Status Terakhir:\n${context.lastStatusOutput}` : '',
    files ? `Isi File Konfigurasi Aktif:\n${files}` : '',
    cmds ? `Riwayat Terminal Terakhir:\n${cmds}` : '',
    `Perintah yang didukung simulator: ${context.supportedCommands.join(', ')}`,
    `Riwayat Percakapan:\n${historyText}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.post('/api/tutor', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkIpRateLimit(clientIp)) {
      res.status(429).json({ error: 'Batas permintaan ke AI Tutor per jam tercapai. Gunakan Petunjuk statis.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY belum dikonfigurasi di server. Gunakan tombol Petunjuk statis di panel Misi.',
      });
      return;
    }

    const body = req.body as TutorRequest;
    if (!body || !body.context || !Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Permintaan tutor tidak valid.' });
      return;
    }

    const systemInstruction = buildTutorSystemInstruction(body);
    const promptText = formatContextPrompt(body);

    const callModel = async (modelName: string, timeoutMs: number) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const config: Record<string, unknown> = {
        systemInstruction,
        abortSignal: controller.signal,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: {
              type: Type.STRING,
              description: 'Jawaban tutor dalam Bahasa Indonesia yang ringkas dan Sokratik.',
            },
            level: {
              type: Type.INTEGER,
              description: 'Jenjang bantuan: 1 (pertanyaan pancingan), 2 (konsep & lokasi), atau 3 (contoh perintah).',
            },
            suggestedCommand: {
              type: Type.STRING,
              description: 'Opsional: satu perintah terminal valid dari supportedCommands (kosongkan pada mode latihan/ujian).',
            },
            relatedObjective: {
              type: Type.INTEGER,
              description: 'Indeks tujuan terkait (0-based).',
            },
          },
          required: ['reply', 'level'],
        },
      };

      if (modelName.startsWith('gemini-4')) {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }

      try {
        return await ai.models.generateContent({
          model: modelName,
          contents: promptText,
          config,
        });
      } finally {
        clearTimeout(timer);
      }
    };

    try {
      let response;
      try {
        response = await callModel(PRIMARY_MODEL, 10000);
      } catch (primaryErr) {
        console.warn(`Primary model ${PRIMARY_MODEL} failed, trying fallback ${FALLBACK_MODEL}:`, primaryErr);
        response = await callModel(FALLBACK_MODEL, 10000);
      }

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText) as Partial<TutorReply>;

      let levelNum: 1 | 2 | 3 = parsed.level === 2 ? 2 : parsed.level === 3 ? 3 : 1;
      let suggested = parsed.suggestedCommand?.trim() || undefined;

      // Enforce tutor mode constraints server-side
      if (body.mode === 'ujian') {
        levelNum = 1;
        suggested = undefined;
      } else if (body.mode === 'latihan') {
        if (levelNum > 2) levelNum = 2;
        suggested = undefined;
      }

      // Validate suggestedCommand begins with a supported command
      if (suggested) {
        const firstWord = suggested.split(/\s+/)[0];
        if (!body.context.supportedCommands.includes(firstWord)) {
          suggested = undefined;
        }
      }

      const replyPayload: TutorReply = {
        reply: parsed.reply || 'Coba periksa kembali status layanan dengan systemctl status.',
        level: levelNum,
        suggestedCommand: suggested,
        relatedObjective:
          typeof parsed.relatedObjective === 'number'
            ? parsed.relatedObjective
            : body.objectiveIndex,
      };

      res.json(replyPayload);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Gemini /api/tutor error:', msg);
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({ error: 'Kuota Gemini sedang penuh. Gunakan Petunjuk statis sementara.' });
        return;
      }
      res.status(502).json({ error: 'Gagal mendapatkan jawaban dari Gemini AI Tutor.' });
    }
  });

  app.post('/api/quiz', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({ error: 'GEMINI_API_KEY belum tersedia.' });
      return;
    }

    const { levelName, concepts, recentCommands } = req.body as {
      levelName?: string;
      concepts?: string[];
      recentCommands?: string[];
    };

    try {
      const response = await ai.models.generateContent({
        model: PRIMARY_MODEL,
        contents: [
          `Buat tepat 3 soal pilihan ganda refleksi singkat dalam Bahasa Indonesia untuk siswa SMK TKJ yang baru menyelesaikan lab "${levelName ?? 'Server Linux'}".`,
          `Konsep inti: ${(concepts ?? []).join(', ')}.`,
          `Perintah yang dijalankan siswa: ${(recentCommands ?? []).slice(-10).join(' ; ')}.`,
          'Setiap soal memiliki 4 pilihan (options), 1 correctIndex (0-3), dan explanation 1 kalimat.',
        ].join('\n'),
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ questions: Array.isArray(parsed.questions) ? parsed.questions.slice(0, 3) : [] });
    } catch (err) {
      console.error('Gemini /api/quiz error:', err);
      res.status(502).json({ error: 'Gagal membuat kuis refleksi.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vlinux server running on http://localhost:${PORT}`);
  });
}

startServer();
