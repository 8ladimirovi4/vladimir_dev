import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export class QdrantHttpError extends Error {
  constructor(readonly status: number) {
    super(`Qdrant returned HTTP ${status}`);
    this.name = 'QdrantHttpError';
  }
}

export class QdrantUnavailableError extends Error {
  constructor() {
    super('Vector search service is unavailable');
    this.name = 'QdrantUnavailableError';
  }
}

function getNetworkErrorCode(error: unknown): string {
  if (typeof error !== 'object' || error === null || !('cause' in error)) {
    return 'UNKNOWN';
  }
  const cause = error.cause;
  if (
    typeof cause === 'object' &&
    cause !== null &&
    'code' in cause &&
    typeof cause.code === 'string' &&
    /^[A-Z0-9_]+$/.test(cause.code)
  ) {
    return cause.code;
  }
  return 'UNKNOWN';
}

function parseCollectionNames(body: unknown): string[] {
  if (typeof body !== 'object' || body === null || !('result' in body)) {
    throw new Error('Invalid Qdrant collections response');
  }
  const result = body.result;
  if (
    typeof result !== 'object' ||
    result === null ||
    !('collections' in result) ||
    !Array.isArray(result.collections)
  ) {
    throw new Error('Invalid Qdrant collections response');
  }
  return result.collections.map((collection: unknown) => {
    if (
      typeof collection !== 'object' ||
      collection === null ||
      !('name' in collection) ||
      typeof collection.name !== 'string'
    ) {
      throw new Error('Invalid Qdrant collections response');
    }
    return collection.name;
  });
}

@Injectable()
export class QdrantService {
  private readonly logger = new Logger(QdrantService.name);
  private readonly url: string;

  constructor(config: ConfigService) {
    this.url = (
      config.get<string>('RAG_VECTOR_DB_URL') || 'http://127.0.0.1:6333'
    ).replace(/\/$/, '');
  }

  async request(
    method: 'GET' | 'PUT' | 'POST',
    path: string,
    body?: unknown,
    signal?: AbortSignal,
  ): Promise<unknown> {
    let response: Response;
    try {
      response = await fetch(`${this.url}${path}`, {
        method,
        headers:
          body === undefined
            ? undefined
            : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal,
      });
    } catch (error) {
      this.logger.warn(
        JSON.stringify({
          event: 'qdrant_request_failed',
          method,
          networkCode: getNetworkErrorCode(error),
        }),
      );
      throw new QdrantUnavailableError();
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      if (response.status === 404) throw new QdrantHttpError(response.status);
      this.logger.warn(
        JSON.stringify({
          event: 'qdrant_request_failed',
          method,
          status: response.status,
        }),
      );
      throw new QdrantUnavailableError();
    }

    return response.json();
  }

  async getCollections(signal?: AbortSignal): Promise<string[]> {
    return parseCollectionNames(
      await this.request('GET', '/collections', undefined, signal),
    );
  }
}
