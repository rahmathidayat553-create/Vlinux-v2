import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import type { TutorRequest } from './src/engine/types.ts';
import { handleQuizRequest, handleTutorRequest } from './src/server/geminiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.post('/api/tutor', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    const result = await handleTutorRequest(req.body as TutorRequest | undefined, clientIp);
    res.status(result.status).json(result.body);
  });

  app.post('/api/quiz', async (req, res) => {
    const result = await handleQuizRequest(
      (req.body ?? {}) as { levelName?: string; concepts?: string[]; recentCommands?: string[] },
    );
    res.status(result.status).json(result.body);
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
