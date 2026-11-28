import { handleQuizRequest } from '../src/server/geminiService';

interface VercelReq {
  method?: string;
  body?: unknown;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const body =
    typeof req.body === 'string'
      ? (JSON.parse(req.body) as { levelName?: string; concepts?: string[]; recentCommands?: string[] })
      : ((req.body ?? {}) as { levelName?: string; concepts?: string[]; recentCommands?: string[] });

  const result = await handleQuizRequest(body);
  res.status(result.status).json(result.body);
}
