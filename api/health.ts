import type { VercelRequest, VercelResponse } from '@vercel/node';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  res.status(200).json({
    ok: true,
    supabaseConfigured: Boolean(supabaseUrl && serviceKey),
    geminiConfigured: Boolean(geminiKey),
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  });
}
