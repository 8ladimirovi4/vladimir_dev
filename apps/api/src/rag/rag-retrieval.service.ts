import {
  BadRequestException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { GeminiService } from '../ai/gemini.service';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentStatus } from '../storage/domain.types';
import { domainDocumentStatusToPrisma } from '../storage/prisma-mappers';
import { HybridMergeService } from './hybrid-merge.service';
import { LexicalSearchService } from './lexical-search.service';
import { RerankService } from './rerank.service';
import {
  VECTOR_STORE,
  type VectorStore,
} from './vector-store/vector-store.port';
import type { PublishedSnapshot, RagCandidate } from './rag.types';

@Injectable()
export class RagRetrievalService {
  private readonly retrievalLimit: number;
  private readonly semanticThreshold: number;
  private readonly sqlTimeoutMs: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly gemini: GeminiService,
    @Inject(VECTOR_STORE) private readonly vectors: VectorStore,
    private readonly lexical: LexicalSearchService,
    private readonly mergeService: HybridMergeService,
    private readonly rerankService: RerankService,
    config: ConfigService,
  ) {
    this.retrievalLimit = this.readInteger(
      config.get<string>('RAG_CHAT_RETRIEVAL_LIMIT'),
      5,
      1,
      20,
      'RAG_CHAT_RETRIEVAL_LIMIT',
    );
    this.semanticThreshold = this.readThreshold(
      config.get<string>('RAG_SEMANTIC_SCORE_THRESHOLD'),
      0.35,
    );
    this.sqlTimeoutMs = this.readInteger(
      config.get<string>('RAG_SQL_TIMEOUT_MS'),
      5000,
      100,
      30_000,
      'RAG_SQL_TIMEOUT_MS',
    );
  }

  async loadPublishedSnapshot(
    signal?: AbortSignal,
  ): Promise<PublishedSnapshot> {
    signal?.throwIfAborted();
    const rows = await this.prisma.$transaction(
      async (transaction) => {
        await transaction.$queryRaw`SELECT set_config('statement_timeout', ${String(this.sqlTimeoutMs)}, true)`;
        return transaction.document.findMany({
          where: {
            status: domainDocumentStatusToPrisma(DocumentStatus.PUBLISHED),
            ragIndexedContentHash: { not: null },
          },
          select: { id: true, ragIndexedContentHash: true },
          orderBy: { id: 'asc' },
        });
      },
      { timeout: this.sqlTimeoutMs + 1000 },
    );
    signal?.throwIfAborted();
    const pairs = rows.flatMap((row) =>
      row.ragIndexedContentHash
        ? [[row.id, row.ragIndexedContentHash] as const]
        : [],
    );
    return {
      hashes: new Map(pairs),
      revision: createHash('sha256')
        .update(JSON.stringify(pairs))
        .digest('hex'),
    };
  }

  async assertSnapshotCurrent(
    revision: string,
    signal?: AbortSignal,
  ): Promise<void> {
    const current = await this.loadPublishedSnapshot(signal);
    if (current.revision !== revision) {
      throw new ServiceUnavailableException(
        'Knowledge base changed during request',
      );
    }
  }

  async search(
    query: string,
    snapshot: PublishedSnapshot,
    signal: AbortSignal,
    requestedLimit?: number,
  ): Promise<RagCandidate[]> {
    if (snapshot.hashes.size === 0) return [];
    const limit = requestedLimit ?? this.retrievalLimit;
    if (!Number.isInteger(limit) || limit < 1 || limit > 20) {
      throw new BadRequestException('Search limit must be between 1 and 20');
    }
    const poolSize = limit * 4;
    const [vector, lexical] = await Promise.all([
      this.gemini
        .embedQuestion(query, signal)
        .then((embedding) =>
          this.vectors.searchSimilar(
            embedding,
            poolSize,
            signal,
            snapshot.hashes,
          ),
        ),
      this.lexical.search(query, snapshot, poolSize, signal),
    ]);
    signal.throwIfAborted();
    const currentSemantic = vector.filter(
      ({ payload, score }) =>
        snapshot.hashes.get(payload.documentId) === payload.indexHash &&
        score >= this.semanticThreshold,
    );
    return this.rerankService
      .rerank(query, this.mergeService.merge(currentSemantic, lexical))
      .slice(0, limit);
  }

  private readInteger(
    value: string | undefined,
    fallback: number,
    min: number,
    max: number,
    name: string,
  ): number {
    if (value === undefined || value.trim() === '') return fallback;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
      throw new Error(`${name} must be between ${min} and ${max}`);
    }
    return parsed;
  }

  private readThreshold(value: string | undefined, fallback: number): number {
    if (value === undefined || value.trim() === '') return fallback;
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < -1 || parsed > 1) {
      throw new Error('RAG_SEMANTIC_SCORE_THRESHOLD must be between -1 and 1');
    }
    return parsed;
  }
}
