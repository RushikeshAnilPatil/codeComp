import type { Challenge } from '../types/challenge';
import { SUBJECT_REGISTRY } from '../data/subjects/registry';

/** Deterministic PRNG (Mulberry32) */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function shuffleSeeded<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  const rand = mulberry32(hashString(seedStr));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Returns current date key YYYY-MM-DD in Asia/Kolkata (IST) */
export function getIstDateKey(now = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now);
}

/** Returns milliseconds remaining until next midnight IST */
export function getMsUntilNextIstMidnight(now = new Date()): number {
  const istParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const h = Number(istParts.find((p) => p.type === 'hour')?.value ?? '0');
  const m = Number(istParts.find((p) => p.type === 'minute')?.value ?? '0');
  const s = Number(istParts.find((p) => p.type === 'second')?.value ?? '0');
  const elapsedSec = h * 3600 + m * 60 + s;
  return Math.max(0, (86400 - elapsedSec) * 1000);
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

/** Builds the deterministic 8-question Daily Campus Blitz for a given IST date */
export function getDailyBlitzQuestions(dateKey = getIstDateKey()): Challenge[] {
  const picked: Challenge[] = [];
  const subjects = shuffleSeeded(SUBJECT_REGISTRY, `daily-subj-${dateKey}`);
  for (const subject of subjects) {
    const shuffled = shuffleSeeded(subject.questions, `daily-${dateKey}-${subject.id}`);
    if (shuffled[0]) picked.push(shuffled[0]);
  }
  const all = shuffleSeeded(
    SUBJECT_REGISTRY.flatMap((s) => s.questions),
    `daily-fill-${dateKey}`
  );
  for (const q of all) {
    if (picked.length >= 8) break;
    if (!picked.some((p) => p.id === q.id)) {
      picked.push(q);
    }
  }
  return picked.slice(0, 8);
}
