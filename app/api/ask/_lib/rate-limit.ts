import { isIP } from 'node:net';

import {
  DEFAULT_ASK_RATE_LIMIT_RPM,
  LOCAL_RATE_LIMIT_KEY,
  MAX_KEYS,
  MILLISECONDS_PER_SECOND,
  REAL_IP_HEADER,
  UNKNOWN_RATE_LIMIT_KEY,
  WINDOW_MS,
} from '@/shared/const/ai/bff';

let windowStart = -1;
const hits = new Map<string, number>();

type LimitResult = { allowed: true } | { allowed: false; retryAfter: number };

export function takeAskSlot(headers: Headers, now = Date.now()): LimitResult {
  const limit = Number(
    process.env.ASK_RATE_LIMIT_RPM ?? DEFAULT_ASK_RATE_LIMIT_RPM
  );
  if (!Number.isSafeInteger(limit) || limit < 1) {
    throw new Error('Invalid ASK_RATE_LIMIT_RPM');
  }

  const start = Math.floor(now / WINDOW_MS) * WINDOW_MS;
  if (windowStart !== start) {
    hits.clear();
    windowStart = start;
  }

  const peer = headers.get(REAL_IP_HEADER)?.trim() ?? '';
  const key =
    process.env.NODE_ENV === 'production'
      ? isIP(peer)
        ? peer
        : UNKNOWN_RATE_LIMIT_KEY
      : LOCAL_RATE_LIMIT_KEY;
  const count = hits.get(key) ?? 0;

  if (count >= limit || (count === 0 && hits.size >= MAX_KEYS)) {
    return {
      allowed: false,
      retryAfter: Math.max(
        1,
        Math.ceil((start + WINDOW_MS - now) / MILLISECONDS_PER_SECOND)
      ),
    };
  }

  hits.set(key, count + 1);
  return { allowed: true };
}
