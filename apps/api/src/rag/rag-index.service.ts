import {
  BadRequestException,
  GatewayTimeoutException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'node:crypto';
import { GeminiService } from '../ai/gemini.service';
import { abortable } from '../common/abortable';
import { readTimeoutMs } from '../common/config-timeout';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentStatus, type Document } from '../storage/domain.types';
import {
  domainDocumentSectionToPrisma,
  domainDocumentStatusToPrisma,
  prismaDocumentToDomain,
} from '../storage/prisma-mappers';
import { splitContent } from './chunking.service';
import {
  fingerprint,
  getEmbeddingSettings,
  type EmbeddingSettings,
} from './incremental-index.service';
import { QdrantHttpError } from './vector-store/qdrant.service';
import {
  VECTOR_STORE,
  type RagPoint,
  type VectorStore,
} from './vector-store/vector-store.port';
import type { RagIndexDto } from './dto/rag-index.dto';

const DOCUMENT_BATCH_SIZE = 50;
const DEFAULT_RAG_INDEX_TIMEOUT_MS = 120_000;

export function stableChunkPointUuid(
  documentId: string,
  chunkIndex: number,
): string {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      documentId,
    ) ||
    !Number.isInteger(chunkIndex) ||
    chunkIndex < 0
  ) {
    throw new Error('Invalid document ID or chunk index for Qdrant point ID');
  }
  const hash = createHash('sha256')
    .update(`${documentId}:${chunkIndex}`)
    .digest('hex')
    .slice(0, 32)
    .split('');
  hash[12] = '5';
  hash[16] = ((parseInt(hash[16], 16) & 0x3) | 0x8).toString(16);
  const hex = hash.join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

@Injectable()
export class RagIndexService {
  private readonly logger = new Logger(RagIndexService.name);
  private readonly settings: EmbeddingSettings;
  private readonly collection: string;
  private readonly timeoutMs: number;
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly prisma: PrismaService,
    private readonly gemini: GeminiService,
    @Inject(VECTOR_STORE) private readonly vectors: VectorStore,
    config: ConfigService,
  ) {
    this.settings = getEmbeddingSettings(config);
    this.collection = this.settings.collection;
    this.timeoutMs = readTimeoutMs(
      config.get<string>('RAG_INDEX_TIMEOUT_MS'),
      DEFAULT_RAG_INDEX_TIMEOUT_MS,
      'RAG_INDEX_TIMEOUT_MS',
    );
  }

  index(dto: RagIndexDto): Promise<{
    indexedDocuments: number;
    indexedChunks: number;
    skipped: number;
    collection: string;
  }> {
    const signal = AbortSignal.timeout(this.timeoutMs);
    const operation = this.enqueue(() => this.indexQueued(dto, signal));
    return abortable(operation, signal).catch((error: unknown) => {
      if (signal.aborted)
        throw new GatewayTimeoutException('RAG indexing request timed out');
      throw error;
    });
  }

  unindex(documentId: string): Promise<void> {
    return this.enqueue(async () => {
      await this.prisma.document.updateMany({
        where: { id: documentId },
        data: { ragIndexedContentHash: null, ragIndexedAt: null },
      });
      try {
        await this.vectors.deleteDocumentPoints(documentId);
      } catch (error) {
        if (!(error instanceof QdrantHttpError) || error.status !== 404)
          throw error;
      }
    });
  }

  private async indexQueued(dto: RagIndexDto, signal: AbortSignal) {
    signal.throwIfAborted();
    const operationId = randomUUID();
    const startedAt = Date.now();
    await this.vectors.ensureCollection(this.settings.vectorSize, signal, () =>
      this.invalidateAllIndexedDocuments(signal),
    );
    signal.throwIfAborted();

    let indexedDocuments = 0;
    let indexedChunks = 0;
    let skipped = 0;
    let cursor: string | undefined;
    const baseWhere = {
      ...(dto.documentIds ? { id: { in: dto.documentIds } } : {}),
      status:
        dto.onlyPublished === false
          ? { not: domainDocumentStatusToPrisma(DocumentStatus.ARCHIVED) }
          : domainDocumentStatusToPrisma(DocumentStatus.PUBLISHED),
    };

    while (true) {
      const rows = await this.prisma.document.findMany({
        where: {
          ...baseWhere,
          ...(cursor
            ? {
                id: {
                  ...(dto.documentIds ? { in: dto.documentIds } : {}),
                  gt: cursor,
                },
              }
            : {}),
        },
        orderBy: { id: 'asc' },
        take: DOCUMENT_BATCH_SIZE,
      });
      signal.throwIfAborted();
      if (rows.length === 0) break;
      for (const row of rows) {
        const result = await this.indexOne(
          prismaDocumentToDomain(row),
          dto.force === true,
          signal,
        );
        if (result.skipped) skipped += 1;
        else {
          indexedDocuments += 1;
          indexedChunks += result.indexedChunks;
        }
      }
      if (rows.length < DOCUMENT_BATCH_SIZE) break;
      cursor = rows[rows.length - 1].id;
    }

    this.logger.log(
      JSON.stringify({
        operationId,
        indexedDocuments,
        indexedChunks,
        skipped,
        durationMs: Date.now() - startedAt,
      }),
    );
    return {
      indexedDocuments,
      indexedChunks,
      skipped,
      collection: this.collection,
    };
  }

  private async indexOne(doc: Document, force: boolean, signal: AbortSignal) {
    signal.throwIfAborted();
    const indexHash = fingerprint(doc, this.settings);
    if (!force && doc.ragIndexedContentHash === indexHash)
      return { skipped: true };

    const chunks = splitContent(
      doc.content,
      this.settings.chunkSize,
      this.settings.overlap,
    );
    if (chunks.length === 0)
      throw new BadRequestException('Document content is empty');

    const vectors = await this.gemini.embedDocuments(doc.title, chunks, signal);
    signal.throwIfAborted();
    if (
      vectors.length !== chunks.length ||
      vectors.some(
        (vector) =>
          vector.length !== this.settings.vectorSize ||
          vector.some((value) => !Number.isFinite(value)),
      )
    ) {
      throw new Error('Gemini returned embeddings with an invalid shape');
    }

    const snapshotWhere = {
      id: doc.id,
      updatedAt: new Date(doc.updatedAt),
      slug: doc.slug,
      title: doc.title,
      content: doc.content,
      section: domainDocumentSectionToPrisma(doc.section),
      status: domainDocumentStatusToPrisma(doc.status),
    };
    const invalidated = await this.prisma.document.updateMany({
      where: snapshotWhere,
      data: {
        ragIndexedContentHash: null,
        ragIndexedAt: null,
        updatedAt: new Date(doc.updatedAt),
      },
    });
    signal.throwIfAborted();
    if (invalidated.count !== 1) return { skipped: true };

    const points: RagPoint[] = chunks.map((chunkText, chunkIndex) => ({
      id: stableChunkPointUuid(doc.id, chunkIndex),
      vector: vectors[chunkIndex],
      payload: {
        documentId: doc.id,
        documentSlug: doc.slug,
        documentTitle: doc.title,
        section: doc.section,
        status: doc.status,
        chunkIndex,
        chunkText,
        indexHash,
      },
    }));
    signal.throwIfAborted();
    // Let started Qdrant writes finish before the queue advances.
    // Keep the indexed hash invalid until both writes are confirmed.
    await this.vectors.upsertPoints(points);
    signal.throwIfAborted();
    await this.vectors.deleteTrailingPoints(doc.id, points.length);
    signal.throwIfAborted();

    const confirmed = await this.prisma.document.updateMany({
      where: snapshotWhere,
      data: {
        ragIndexedContentHash: indexHash,
        ragIndexedAt: new Date(),
        updatedAt: new Date(doc.updatedAt),
      },
    });
    signal.throwIfAborted();
    return confirmed.count === 1
      ? { skipped: false, indexedChunks: points.length }
      : { skipped: true };
  }

  private async invalidateAllIndexedDocuments(
    signal: AbortSignal,
  ): Promise<void> {
    signal.throwIfAborted();
    const rows = await this.prisma.document.findMany({
      where: { ragIndexedContentHash: { not: null } },
      select: { id: true, updatedAt: true },
    });
    signal.throwIfAborted();
    for (const row of rows) {
      await this.prisma.document.updateMany({
        where: {
          id: row.id,
          updatedAt: row.updatedAt,
          ragIndexedContentHash: { not: null },
        },
        data: {
          ragIndexedContentHash: null,
          ragIndexedAt: null,
          updatedAt: row.updatedAt,
        },
      });
      signal.throwIfAborted();
    }
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.queue.then(operation);
    this.queue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
}
