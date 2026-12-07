import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  GeminiGenerationError,
  GeminiRateLimitError,
  GeminiUnavailableError,
} from './gemini.errors';

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com';
const RATE_WINDOW_MS = 60_000;
const DEFAULT_RETRY_AFTER_SECONDS = 60;
const MAX_TRANSIENT_RETRIES = 2;
const EMBEDDING_BATCH_SIZE = 100;

type GeminiMethod = 'batchEmbedContents' | 'embedContent' | 'generateContent';

@Injectable()
export class GeminiService {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly embeddingModel: string;
  private readonly generationModel: string;
  private readonly vectorSize: number;
  private readonly httpTimeoutMs: number;
  private readonly limitRpm: number;
  private readonly timestamps: number[] = [];

  constructor(config: ConfigService) {
    this.apiKey = config.get<string>('GEMINI_API_KEY')?.trim() ?? '';
    this.baseUrl = this.getBaseUrl(config.get<string>('GEMINI_API_BASE_URL'));
    this.embeddingModel = this.getModel(
      config.get<string>('GEMINI_EMBEDDING_MODEL'),
      'gemini-embedding-2',
    );
    this.generationModel = this.getModel(
      config.get<string>('GEMINI_MODEL'),
      'gemini-3.1-flash-lite',
    );
    this.vectorSize = this.getPositiveInteger(
      config.get<string>('RAG_EMBEDDING_VECTOR_SIZE'),
      3072,
      'RAG_EMBEDDING_VECTOR_SIZE',
    );
    this.httpTimeoutMs = this.getPositiveInteger(
      config.get<string>('GEMINI_HTTP_TIMEOUT_MS'),
      120_000,
      'GEMINI_HTTP_TIMEOUT_MS',
    );
    this.limitRpm = this.getPositiveInteger(
      config.get<string>('AI_RATE_LIMIT_RPM'),
      20,
      'AI_RATE_LIMIT_RPM',
    );
  }

  async embedDocuments(
    title: string,
    chunks: string[],
    signal?: AbortSignal,
  ): Promise<number[][]> {
    this.assertSupportedEmbeddingModel();
    if (chunks.length === 0) return [];

    const vectors: number[][] = [];
    for (let start = 0; start < chunks.length; start += EMBEDDING_BATCH_SIZE) {
      const batch = chunks.slice(start, start + EMBEDDING_BATCH_SIZE);
      const model = `models/${this.embeddingModel}`;
      const response = await this.callGemini<{ embeddings?: unknown }>(
        this.embeddingModel,
        'batchEmbedContents',
        {
          requests: batch.map((chunk) => ({
            model,
            content: {
              parts: [{ text: `title: ${title} | text: ${chunk}` }],
            },
            outputDimensionality: this.vectorSize,
          })),
        },
        signal,
      );

      if (
        !Array.isArray(response.embeddings) ||
        response.embeddings.length !== batch.length
      ) {
        throw new GeminiUnavailableError();
      }
      vectors.push(
        ...response.embeddings.map((embedding) =>
          this.readVector(embedding, 'values'),
        ),
      );
    }
    return vectors;
  }

  async embedQuestion(
    question: string,
    signal?: AbortSignal,
  ): Promise<number[]> {
    this.assertSupportedEmbeddingModel();
    const response = await this.callGemini<{ embedding?: unknown }>(
      this.embeddingModel,
      'embedContent',
      {
        content: {
          parts: [{ text: `task: question answering | query: ${question}` }],
        },
        outputDimensionality: this.vectorSize,
      },
      signal,
    );
    return this.readVector(response.embedding, 'values');
  }

  async generateContent(prompt: string, signal?: AbortSignal): Promise<string> {
    const response = await this.callGemini<{
      candidates?: Array<{
        content?: { parts?: Array<{ text?: unknown }> };
        finishReason?: string;
      }>;
    }>(
      this.generationModel,
      'generateContent',
      { contents: [{ parts: [{ text: prompt }] }] },
      signal,
    );

    const candidate = response.candidates?.[0];
    const finishReason = candidate?.finishReason;
    const text = candidate?.content?.parts
      ?.map((part) => (typeof part.text === 'string' ? part.text : ''))
      .join('')
      .trim();

    if (!text || (finishReason && finishReason !== 'STOP')) {
      throw new GeminiGenerationError(finishReason);
    }
    return text;
  }

  private async callGemini<T>(
    model: string,
    method: GeminiMethod,
    body: unknown,
    operationSignal?: AbortSignal,
  ): Promise<T> {
    if (!this.apiKey) throw new GeminiUnavailableError();
    for (let attempt = 0; ; attempt += 1) {
      operationSignal?.throwIfAborted();
      const request = new Request(
        new URL(`/v1beta/models/${model}:${method}`, this.baseUrl),
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': this.apiKey,
          },
          body: JSON.stringify(body),
          signal: this.getRequestSignal(operationSignal),
        },
      );

      this.takeSlot(Date.now());
      let response: Response;
      try {
        response = await fetch(request);
      } catch (error) {
        if (operationSignal?.aborted) throw error;
        if (attempt < MAX_TRANSIENT_RETRIES) {
          await this.pause(200 * 2 ** attempt, operationSignal);
          continue;
        }
        throw new GeminiUnavailableError();
      }

      if (!response.ok) {
        const status = response.status;
        const retryAfter = response.headers.get('Retry-After');
        await response.body?.cancel().catch(() => undefined);
        if (status === 429) {
          throw new GeminiRateLimitError(this.parseRetryAfter(retryAfter));
        }
        if (
          [502, 503, 504].includes(status) &&
          attempt < MAX_TRANSIENT_RETRIES
        ) {
          await this.pause(200 * 2 ** attempt, operationSignal);
          continue;
        }
        throw new GeminiUnavailableError(status);
      }

      try {
        const payload: unknown = await response.json();
        if (payload === null || typeof payload !== 'object') {
          throw new GeminiUnavailableError();
        }
        return payload as T;
      } catch {
        throw new GeminiUnavailableError();
      }
    }
  }

  private readVector(value: unknown, key: string): number[] {
    const vector =
      value !== null && typeof value === 'object'
        ? (value as Record<string, unknown>)[key]
        : undefined;
    if (
      !Array.isArray(vector) ||
      vector.length !== this.vectorSize ||
      vector.some((item) => typeof item !== 'number' || !Number.isFinite(item))
    ) {
      throw new GeminiUnavailableError();
    }
    return vector as number[];
  }

  private takeSlot(now: number): void {
    while (
      this.timestamps.length > 0 &&
      this.timestamps[0] <= now - RATE_WINDOW_MS
    ) {
      this.timestamps.shift();
    }
    if (this.timestamps.length >= this.limitRpm) {
      const seconds = Math.max(
        1,
        Math.ceil((this.timestamps[0] + RATE_WINDOW_MS - now) / 1000),
      );
      throw new GeminiRateLimitError(seconds);
    }
    this.timestamps.push(now);
  }

  private parseRetryAfter(value: string | null): number {
    if (!value) return DEFAULT_RETRY_AFTER_SECONDS;
    const seconds = Number(value);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.max(1, Math.ceil(seconds));
    }
    const date = Date.parse(value);
    if (Number.isFinite(date)) {
      return Math.max(1, Math.ceil((date - Date.now()) / 1000));
    }
    return DEFAULT_RETRY_AFTER_SECONDS;
  }

  private getRequestSignal(operationSignal?: AbortSignal): AbortSignal {
    const timeoutSignal = AbortSignal.timeout(this.httpTimeoutMs);
    return operationSignal
      ? AbortSignal.any([operationSignal, timeoutSignal])
      : timeoutSignal;
  }

  private pause(milliseconds: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(signal.reason);
        return;
      }
      const timeout = setTimeout(done, milliseconds);
      function done() {
        signal?.removeEventListener('abort', abort);
        resolve();
      }
      function abort() {
        clearTimeout(timeout);
        signal?.removeEventListener('abort', abort);
        reject(signal?.reason);
      }
      signal?.addEventListener('abort', abort, { once: true });
    });
  }

  private getModel(value: string | undefined, fallback: string): string {
    const model = (value || fallback).trim().replace(/^models\//, '');
    if (!/^[a-zA-Z0-9._-]+$/.test(model)) {
      throw new Error('Gemini model configuration is invalid');
    }
    return model;
  }

  private assertSupportedEmbeddingModel(): void {
    if (this.embeddingModel !== 'gemini-embedding-2') {
      throw new GeminiUnavailableError();
    }
  }

  private getBaseUrl(value: string | undefined): string {
    const raw = value?.trim() || GEMINI_BASE_URL;
    try {
      const url = new URL(raw);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
      return url.toString().replace(/\/$/, '');
    } catch {
      throw new Error('GEMINI_API_BASE_URL must be a valid HTTP URL');
    }
  }

  private getPositiveInteger(
    value: string | undefined,
    fallback: number,
    name: string,
  ): number {
    if (value === undefined || value.trim() === '') return fallback;
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      throw new Error(`${name} must be a positive integer`);
    }
    return parsed;
  }
}
