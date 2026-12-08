import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentStatus } from '../storage/domain.types';
import {
  domainDocumentStatusToPrisma,
  prismaDocumentToDomain,
} from '../storage/prisma-mappers';
import { splitContent } from './chunking.service';
import { stableChunkPointUuid } from './rag-index.service';
import type { PublishedSnapshot, RagHit } from './rag.types';
import { fingerprint, getEmbeddingSettings } from './incremental-index.service';
import type { EmbeddingSettings } from './incremental-index.service';

const MAX_QUERY_TOKENS = 12;
const MAX_TOKEN_LENGTH = 50;

export function tokenizeSearchText(value: string): string[] {
  return [
    ...new Set(
      (value.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(
        (token) => token.length > 1 && token.length <= MAX_TOKEN_LENGTH,
      ),
    ),
  ].slice(0, MAX_QUERY_TOKENS);
}

@Injectable()
export class LexicalSearchService {
  private readonly chunkSize: number;
  private readonly overlap: number;
  private readonly embeddingSettings: EmbeddingSettings;
  private readonly sqlTimeoutMs: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.sqlTimeoutMs = this.readSqlTimeout(
      config.get<string>('RAG_SQL_TIMEOUT_MS'),
    );
    this.embeddingSettings = getEmbeddingSettings(config);
    this.chunkSize = this.embeddingSettings.chunkSize;
    this.overlap = this.embeddingSettings.overlap;
  }

  async search(
    query: string,
    snapshot: PublishedSnapshot,
    limit: number,
    signal?: AbortSignal,
  ): Promise<RagHit[]> {
    signal?.throwIfAborted();
    const tokens = tokenizeSearchText(query);
    if (tokens.length === 0 || snapshot.hashes.size === 0) return [];

    const ids = [...snapshot.hashes.keys()];
    const documents = await this.prisma.$transaction(
      async (transaction) => {
        await transaction.$queryRaw`SELECT set_config('statement_timeout', ${String(this.sqlTimeoutMs)}, true)`;
        return transaction.document.findMany({
          where: {
            id: { in: ids },
            status: domainDocumentStatusToPrisma(DocumentStatus.PUBLISHED),
            OR: tokens.flatMap((token) => [
              { title: { contains: token, mode: 'insensitive' as const } },
              { content: { contains: token, mode: 'insensitive' as const } },
            ]),
          },
        });
      },
      { timeout: this.sqlTimeoutMs + 1000 },
    );
    signal?.throwIfAborted();

    const candidates: RagHit[] = [];
    for (const document of documents) {
      const currentHash = snapshot.hashes.get(document.id);
      const domainDocument = prismaDocumentToDomain(document);
      if (
        !currentHash ||
        document.ragIndexedContentHash !== currentHash ||
        fingerprint(domainDocument, this.embeddingSettings) !== currentHash
      )
        continue;
      const chunks = splitContent(
        domainDocument.content,
        this.chunkSize,
        this.overlap,
      );
      chunks.forEach((chunkText, chunkIndex) => {
        const normalized = chunkText.toLocaleLowerCase();
        const occurrences = tokens.reduce((count, token) => {
          let from = 0;
          let tokenCount = 0;
          while ((from = normalized.indexOf(token, from)) !== -1) {
            tokenCount += 1;
            from += token.length;
          }
          return count + tokenCount;
        }, 0);
        if (occurrences === 0) return;
        candidates.push({
          id: stableChunkPointUuid(document.id, chunkIndex),
          score: occurrences,
          payload: {
            documentId: document.id,
            documentSlug: document.slug,
            documentTitle: document.title,
            section: domainDocument.section,
            status: domainDocument.status,
            chunkIndex,
            chunkText,
            indexHash: currentHash,
          },
        });
      });
    }
    return candidates
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
      .slice(0, limit);
  }

  private readSqlTimeout(value: string | undefined): number {
    if (value === undefined || value.trim() === '') return 5000;
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 100 || parsed > 30_000) {
      throw new Error('RAG_SQL_TIMEOUT_MS must be between 100 and 30000');
    }
    return parsed;
  }
}
