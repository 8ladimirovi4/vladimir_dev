import { isConversationId, isRecord } from '@/shared/api';
import { MAX_BODY_BYTES, NO_STORE, TIMEOUT_MS } from '@/shared/const/ai/bff';

export const runtime = 'nodejs';

export async function POST(request: Request): Promise<Response> {
  if (
    request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !==
      'application/json' ||
    !request.body
  ) {
    return Response.json(
      { error: 'invalid_request' },
      { status: 400, headers: NO_STORE }
    );
  }
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let text = '';
  let body: unknown;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES)
        return Response.json(
          { error: 'payload_too_large' },
          { status: 413, headers: NO_STORE }
        );
      text += decoder.decode(value, { stream: true });
    }
    body = JSON.parse(text + decoder.decode());
  } catch {
    return Response.json(
      { error: 'invalid_request' },
      { status: 400, headers: NO_STORE }
    );
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
  if (
    !isRecord(body) ||
    !Array.isArray(body.conversationIds) ||
    body.conversationIds.length < 1 ||
    body.conversationIds.length > 10 ||
    !body.conversationIds.every(isConversationId) ||
    new Set(body.conversationIds).size !== body.conversationIds.length
  ) {
    return Response.json(
      { error: 'invalid_request' },
      { status: 400, headers: NO_STORE }
    );
  }
  try {
    const base = new URL(
      process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:3001'
    );
    if (
      !['http:', 'https:'].includes(base.protocol) ||
      base.username ||
      base.password ||
      base.pathname !== '/' ||
      base.search ||
      base.hash
    )
      throw new Error('Invalid API URL');
    const response = await fetch(new URL('/ai/conversations/delete', base), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationIds: body.conversationIds }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
      redirect: 'error',
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      return Response.json(
        { error: 'upstream_unavailable' },
        { status: 502, headers: NO_STORE }
      );
    }
    return new Response(null, { status: 204, headers: NO_STORE });
  } catch {
    return Response.json(
      { error: 'upstream_unavailable' },
      { status: 502, headers: NO_STORE }
    );
  }
}
