import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import type { ConversationMessage, AskResult } from '../rag/rag.types';

type CacheEntry = { value: AskResult; expiresAt: number };
type CacheKeyInput = {
  corpus: string;
  question: string;
  locale: string;
  history: readonly ConversationMessage[];
  generationModel: string;
  promptVersion: string;
};

const MAX_CACHE_ENTRIES = 5000;

@Injectable()
export class AiResponseCacheService {
  private readonly entries = new Map<string, CacheEntry>();
  private readonly ttlMs: number;

  constructor(config: ConfigService) {
    const raw = config.get<string>('AI_CACHE_TTL_SEC');
    const ttlSeconds =
      raw === undefined || raw.trim() === '' ? 300 : Number(raw);
    if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 1) {
      throw new Error('AI_CACHE_TTL_SEC must be a positive integer');
    }
    this.ttlMs = ttlSeconds * 1000;
  }

  key(input: CacheKeyInput): string {
    return createHash('sha256')
      .update(
        JSON.stringify([
          input.corpus,
          input.question,
          input.locale,
          input.history,
          input.generationModel,
          input.promptVersion,
        ]),
      )
      .digest('hex');
  }

  get(key: string): AskResult | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return {
      answer: entry.value.answer,
      sources: entry.value.sources.map((source) => ({ ...source })),
    };
  }

  set(key: string, value: AskResult): void {
    this.pruneExpired();
    if (!this.entries.has(key) && this.entries.size >= MAX_CACHE_ENTRIES) {
      const oldest = this.entries.keys().next().value as string | undefined;
      if (oldest) this.entries.delete(oldest);
    }
    this.entries.set(key, {
      value: {
        answer: value.answer,
        sources: value.sources.map((source) => ({ ...source })),
      },
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.entries) {
      if (entry.expiresAt <= now) this.entries.delete(key);
    }
  }
}
