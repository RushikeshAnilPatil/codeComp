export interface ChallengeSharePayload {
  v: 1;
  senderName: string;
  senderBatch: string;
  subjectId: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'adaptive';
  score: number;
  accuracy: number;
  durationSec: number;
  questionIds: string[];
  createdAt: string;
}

function toUrlSafeBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromUrlSafeBase64(b64: string): string {
  const normalized = b64.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeChallengePayload(payload: ChallengeSharePayload): string {
  return toUrlSafeBase64(JSON.stringify(payload));
}

export function decodeChallengePayload(raw: string): ChallengeSharePayload | null {
  try {
    let token = raw.trim();
    if (token.includes('data=')) {
      const idx = token.indexOf('data=');
      token = token.slice(idx + 5).split('&')[0].split('#')[0];
    } else if (token.includes('challenge=')) {
      const idx = token.indexOf('challenge=');
      token = token.slice(idx + 10).split('&')[0];
    }
    const decoded = JSON.parse(fromUrlSafeBase64(decodeURIComponent(token))) as ChallengeSharePayload;
    if (
      decoded &&
      decoded.v === 1 &&
      typeof decoded.senderName === 'string' &&
      Array.isArray(decoded.questionIds) &&
      decoded.questionIds.length > 0
    ) {
      return decoded;
    }
    return null;
  } catch {
    return null;
  }
}

export function buildChallengeShareUrl(payload: ChallengeSharePayload): string {
  const encoded = encodeChallengePayload(payload);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/challenge?data=${encoded}`;
}
