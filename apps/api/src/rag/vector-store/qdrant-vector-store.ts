import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QdrantHttpError, QdrantService } from './qdrant.service';
import type {
  RagPoint,
  RagPointPayload,
  RagSearchHit,
  VectorStore,
} from './vector-store.port';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseCollectionVectorSize(body: unknown): number {
  if (
    !isRecord(body) ||
    !isRecord(body.result) ||
    !isRecord(body.result.config)
  ) {
    throw new Error('Invalid Qdrant collection response');
  }
  const params = body.result.config.params;
  if (!isRecord(params) || !isRecord(params.vectors)) {
    throw new Error('Invalid Qdrant collection vector configuration');
  }
  const vectors = params.vectors;
  if (typeof vectors.size !== 'number' || vectors.distance !== 'Cosine') {
    throw new Error('Qdrant collection must use a Cosine vector configuration');
  }
  return vectors.size;
}

function parsePayload(value: unknown): RagPointPayload {
  if (
    !isRecord(value) ||
    typeof value.documentId !== 'string' ||
    typeof value.documentSlug !== 'string' ||
    typeof value.documentTitle !== 'string' ||
    typeof value.section !== 'string' ||
    typeof value.status !== 'string' ||
    typeof value.chunkIndex !== 'number' ||
    typeof value.chunkText !== 'string' ||
    typeof value.indexHash !== 'string'
  ) {
    throw new Error('Invalid Qdrant point payload');
  }
  return {
    documentId: value.documentId,
    documentSlug: value.documentSlug,
    documentTitle: value.documentTitle,
    section: value.section,
    status: value.status,
    chunkIndex: value.chunkIndex,
    chunkText: value.chunkText,
    indexHash: value.indexHash,
  };
}

function parseSearchHits(body: unknown): RagSearchHit[] {
  if (
    !isRecord(body) ||
    !isRecord(body.result) ||
    !Array.isArray(body.result.points)
  ) {
    throw new Error('Invalid Qdrant search response');
  }
  return body.result.points.map((point: unknown) => {
    if (
      !isRecord(point) ||
      typeof point.id !== 'string' ||
      typeof point.score !== 'number'
    ) {
      throw new Error('Invalid Qdrant search point');
    }
    return {
      id: point.id,
      score: point.score,
      payload: parsePayload(point.payload),
    };
  });
}

@Injectable()
export class QdrantVectorStore implements VectorStore {
  private readonly collection: string;

  constructor(
    private readonly http: QdrantService,
    config: ConfigService,
  ) {
    this.collection =
      config.get<string>('RAG_VECTOR_COLLECTION') || 'portfolio_documents';
  }

  async ensureCollection(
    vectorSize: number,
    signal?: AbortSignal,
    beforeCreate?: () => Promise<void>,
  ): Promise<boolean> {
    const collectionPath = `/collections/${encodeURIComponent(this.collection)}`;
    try {
      const body = await this.http.request(
        'GET',
        collectionPath,
        undefined,
        signal,
      );
      if (parseCollectionVectorSize(body) !== vectorSize) {
        throw new Error(
          `Qdrant collection vector size does not match configured size ${vectorSize}`,
        );
      }
      return false;
    } catch (error) {
      if (!(error instanceof QdrantHttpError) || error.status !== 404)
        throw error;
      await beforeCreate?.();
      signal?.throwIfAborted();
      const body = await this.http.request('PUT', collectionPath, {
        vectors: { size: vectorSize, distance: 'Cosine' },
      });
      if (!isRecord(body) || body.result !== true) {
        throw new Error('Qdrant did not confirm collection creation');
      }
      return true;
    }
  }

  async upsertPoints(
    points: readonly RagPoint[],
    signal?: AbortSignal,
  ): Promise<void> {
    if (points.length === 0) return;
    await this.http.request(
      'PUT',
      `${this.pointsPath}?wait=true`,
      { points },
      signal,
    );
  }

  async deleteTrailingPoints(
    documentId: string,
    firstUnused: number,
    signal?: AbortSignal,
  ): Promise<void> {
    await this.http.request(
      'POST',
      `${this.pointsPath}/delete?wait=true`,
      {
        filter: {
          must: [
            { key: 'documentId', match: { value: documentId } },
            { key: 'chunkIndex', range: { gte: firstUnused } },
          ],
        },
      },
      signal,
    );
  }

  async deleteDocumentPoints(
    documentId: string,
    signal?: AbortSignal,
  ): Promise<void> {
    await this.http.request(
      'POST',
      `${this.pointsPath}/delete?wait=true`,
      {
        filter: { must: [{ key: 'documentId', match: { value: documentId } }] },
      },
      signal,
    );
  }

  async searchSimilar(
    vector: number[],
    limit: number,
    signal?: AbortSignal,
    indexedVersions?: ReadonlyMap<string, string>,
  ): Promise<RagSearchHit[]> {
    const versionFilters = indexedVersions
      ? [...indexedVersions].map(([documentId, indexHash]) => ({
          must: [
            { key: 'documentId', match: { value: documentId } },
            { key: 'indexHash', match: { value: indexHash } },
          ],
        }))
      : undefined;
    const body = await this.http.request(
      'POST',
      `${this.pointsPath}/query`,
      {
        query: vector,
        limit,
        with_payload: true,
        with_vector: false,
        filter: {
          must: [{ key: 'status', match: { value: 'published' } }],
          ...(versionFilters ? { should: versionFilters } : {}),
        },
      },
      signal,
    );
    return parseSearchHits(body);
  }

  private get pointsPath(): string {
    return `/collections/${encodeURIComponent(this.collection)}/points`;
  }
}
