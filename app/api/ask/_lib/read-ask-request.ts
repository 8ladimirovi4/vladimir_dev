import { isConversationId, isRecord } from '@/shared/api';
import type { AskErrorCode, AskRequest } from '@/shared/api/ask-contract';
import {
  ASK_LOCALES,
  CONTENT_TYPE_HEADER,
  JSON_MEDIA_TYPE,
  MAX_BODY_BYTES,
  MAX_QUESTION_LENGTH,
} from '@/shared/const/ai/bff';

type RequestError = Extract<
  AskErrorCode,
  'invalid_request' | 'payload_too_large' | 'unsupported_media_type'
>;
type ReadResult = { data: AskRequest } | { error: RequestError };

export async function readAskRequest(request: Request): Promise<ReadResult> {
  const mediaType = request.headers
    .get(CONTENT_TYPE_HEADER)
    ?.split(';')[0]
    ?.trim()
    .toLowerCase();
  if (mediaType !== JSON_MEDIA_TYPE) {
    return { error: 'unsupported_media_type' };
  }
  if (!request.body) return { error: 'invalid_request' };

  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytesRead = 0;
  let body = '';
  let candidate: unknown;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      bytesRead += value.byteLength;
      if (bytesRead > MAX_BODY_BYTES) {
        return { error: 'payload_too_large' };
      }
      body += decoder.decode(value, { stream: true });
    }

    candidate = JSON.parse(body + decoder.decode());
  } catch {
    return { error: 'invalid_request' };
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }

  if (!isRecord(candidate) || typeof candidate.question !== 'string') {
    return { error: 'invalid_request' };
  }

  const question = candidate.question.trim();
  const { conversationId, locale: rawLocale } = candidate;
  const locale = ASK_LOCALES.find((supported) => supported === rawLocale);
  if (
    !question ||
    Array.from(question).length > MAX_QUESTION_LENGTH ||
    (conversationId !== undefined && !isConversationId(conversationId)) ||
    (rawLocale !== undefined && locale === undefined)
  ) {
    return { error: 'invalid_request' };
  }

  return { data: { question, conversationId, locale } };
}
