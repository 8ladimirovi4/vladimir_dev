import type { AskRequest, AskResponse } from '@/shared/api/ask-contract';
import {
  ASK_BFF_PATH,
  ASK_ERROR_STATUS,
  CONTENT_TYPE_HEADER,
  DEFAULT_RETRY_AFTER,
  JSON_MEDIA_TYPE,
  RETRY_AFTER_HEADER,
} from '@/shared/const/ai/bff';

type AskClientResult =
  | { kind: 'ok'; value: AskResponse }
  | { kind: 'rate_limited'; retryAfter: number }
  | { kind: 'error' };

export async function askClient(
  data: AskRequest,
  signal: AbortSignal
): Promise<AskClientResult> {
  const response = await fetch(ASK_BFF_PATH, {
    method: 'POST',
    headers: { [CONTENT_TYPE_HEADER]: JSON_MEDIA_TYPE },
    body: JSON.stringify(data),
    signal,
  });

  if (response.status === ASK_ERROR_STATUS.rate_limited) {
    const seconds = Number(response.headers.get(RETRY_AFTER_HEADER));
    const retryAfter =
      Number.isSafeInteger(seconds) && seconds > 0
        ? seconds
        : DEFAULT_RETRY_AFTER;
    return { kind: 'rate_limited', retryAfter };
  }
  if (!response.ok) return { kind: 'error' };

  const value: AskResponse = await response.json();
  return { kind: 'ok', value };
}
