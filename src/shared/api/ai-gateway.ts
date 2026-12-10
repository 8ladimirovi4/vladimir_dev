import 'server-only';

import {
  ASK_ERROR_STATUS,
  CACHE_MODE,
  CONTENT_TYPE_HEADER,
  DEFAULT_RETRY_AFTER,
  JSON_MEDIA_TYPE,
  MILLISECONDS_PER_SECOND,
  RETRY_AFTER_HEADER,
  TIMEOUT_MS,
  UPSTREAM_ASK_PATH,
} from '@/shared/const/ai/bff';
import { isConversationId, isRecord } from './types';
import type { RagAskRequest, RagAskResponse, RagSource } from './types';

type AskUpstreamResult =
  | { kind: 'ok'; value: RagAskResponse }
  | { kind: 'rate_limited'; retryAfter: number }
  | { kind: 'timeout' }
  | { kind: 'unavailable' }
  | { kind: 'misconfigured' };

function isRagSource(value: unknown): value is RagSource {
  return (
    isRecord(value) &&
    typeof value.documentId === 'string' &&
    typeof value.documentSlug === 'string' &&
    typeof value.documentTitle === 'string' &&
    typeof value.section === 'string' &&
    typeof value.relevantChunk === 'string'
  );
}

function isRagAskResponse(value: unknown): value is RagAskResponse {
  return (
    isRecord(value) &&
    typeof value.answer === 'string' &&
    isConversationId(value.conversationId) &&
    typeof value.conversationTtlSeconds === 'number' &&
    Number.isSafeInteger(value.conversationTtlSeconds) &&
    value.conversationTtlSeconds > 0 &&
    typeof value.conversationMaxMessages === 'number' &&
    Number.isSafeInteger(value.conversationMaxMessages) &&
    value.conversationMaxMessages > 0 &&
    value.conversationMaxMessages % 2 === 0 &&
    typeof value.historyTruncated === 'boolean' &&
    Array.isArray(value.sources) &&
    value.sources.every(isRagSource)
  );
}

function retryAfterSeconds(header: string | null): number {
  if (!header) return DEFAULT_RETRY_AFTER;
  if (/^\d+$/.test(header)) {
    const seconds = Number(header);
    return Number.isSafeInteger(seconds)
      ? Math.max(1, seconds)
      : DEFAULT_RETRY_AFTER;
  }

  const date = Date.parse(header);
  return Number.isFinite(date)
    ? Math.max(1, Math.ceil((date - Date.now()) / MILLISECONDS_PER_SECOND))
    : DEFAULT_RETRY_AFTER;
}

export async function askUpstream(
  data: RagAskRequest
): Promise<AskUpstreamResult> {
  let target: URL;
  try {
    const base = new URL(
      process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:3001'
    );
    if (
      (base.protocol !== 'http:' && base.protocol !== 'https:') ||
      base.username ||
      base.password ||
      base.pathname !== '/' ||
      base.search ||
      base.hash
    ) {
      return { kind: 'misconfigured' };
    }
    target = new URL(UPSTREAM_ASK_PATH, base);
  } catch {
    return { kind: 'misconfigured' };
  }

  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    const response = await fetch(target, {
      method: 'POST',
      headers: {
        [CONTENT_TYPE_HEADER]: JSON_MEDIA_TYPE,
        Accept: JSON_MEDIA_TYPE,
      },
      body: JSON.stringify(data),
      signal,
      cache: CACHE_MODE,
      redirect: 'error',
    });

    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      return response.status === ASK_ERROR_STATUS.rate_limited
        ? {
            kind: 'rate_limited',
            retryAfter: retryAfterSeconds(
              response.headers.get(RETRY_AFTER_HEADER)
            ),
          }
        : { kind: 'unavailable' };
    }

    const payload: unknown = await response.json();
    return isRagAskResponse(payload)
      ? { kind: 'ok', value: payload }
      : { kind: 'unavailable' };
  } catch {
    return { kind: signal.aborted ? 'timeout' : 'unavailable' };
  }
}
