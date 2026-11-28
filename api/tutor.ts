import type { TutorRequest } from '../src/engine/types';
import { handleTutorRequest } from '../src/server/geminiService';

interface VercelReq {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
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

  const forwarded = req.headers['x-forwarded-for'];
  const clientIp =
    (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : undefined) ||
    req.socket?.remoteAddress ||
    'unknown';

  const body =
    typeof req.body === 'string'
      ? (JSON.parse(req.body) as TutorRequest)
      : (req.body as TutorRequest | undefined);

  const result = await handleTutorRequest(body, clientIp);
  res.status(result.status).json(result.body);
}
