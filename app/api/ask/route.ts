import { askUpstream } from '@/shared/api';
import type {
  AskErrorCode,
  AskErrorResponse,
  AskResponse,
} from '@/shared/api/ask-contract';
import {
  ASK_ERROR_STATUS,
  NO_STORE,
  RETRY_AFTER_HEADER,
} from '@/shared/const/ai/bff';
import { takeAskSlot } from './_lib/rate-limit';
import { readAskRequest } from './_lib/read-ask-request';
import { toCitations } from './_lib/to-citations';

export const runtime = 'nodejs';

function failure(code: AskErrorCode, retryAfter?: number): Response {
  const body: AskErrorResponse = { error: { code } };
  const headers = new Headers(NO_STORE);
  if (retryAfter !== undefined)
    headers.set(RETRY_AFTER_HEADER, String(retryAfter));

  return Response.json(body, { status: ASK_ERROR_STATUS[code], headers });
}

export async function POST(request: Request): Promise<Response> {
  const parsed = await readAskRequest(request);
  if ('error' in parsed) return failure(parsed.error);

  try {
    const slot = takeAskSlot(request.headers);
    if (!slot.allowed) return failure('rate_limited', slot.retryAfter);

    const result = await askUpstream(parsed.data);
    switch (result.kind) {
      case 'ok': {
        const body: AskResponse = {
          text: result.value.answer,
          citations: toCitations(result.value.sources),
          conversationId: result.value.conversationId,
          conversationTtlSeconds: result.value.conversationTtlSeconds,
          conversationMaxMessages: result.value.conversationMaxMessages,
          historyTruncated: result.value.historyTruncated,
        };
        return Response.json(body, { headers: NO_STORE });
      }
      case 'rate_limited':
        return failure('rate_limited', result.retryAfter);
      case 'timeout':
        return failure('upstream_timeout');
      case 'unavailable':
        return failure('upstream_unavailable');
      case 'misconfigured':
        console.error('[ask] invalid_api_internal_url');
        return failure('internal_error');
    }
  } catch {
    console.error('[ask] request_failed');
    return failure('internal_error');
  }
}
