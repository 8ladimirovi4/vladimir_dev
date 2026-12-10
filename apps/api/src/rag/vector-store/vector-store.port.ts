export const VECTOR_STORE = Symbol('VECTOR_STORE');

export interface RagPointPayload {
  documentId: string;
  documentSlug: string;
  documentTitle: string;
  section: string;
  status: string;
  chunkIndex: number;
  chunkText: string;
  indexHash: string;
}

export interface RagPoint {
  id: string;
  vector: number[];
  payload: RagPointPayload;
}

export interface RagSearchHit {
  id: string;
  score: number;
  payload: RagPointPayload;
}

export interface VectorStore {
  ensureCollection(
    vectorSize: number,
    signal?: AbortSignal,
    beforeCreate?: () => Promise<void>,
  ): Promise<boolean>;
  upsertPoints(
    points: readonly RagPoint[],
    signal?: AbortSignal,
  ): Promise<void>;
  deleteTrailingPoints(
    documentId: string,
    firstUnused: number,
    signal?: AbortSignal,
  ): Promise<void>;
  deleteDocumentPoints(documentId: string, signal?: AbortSignal): Promise<void>;
  searchSimilar(
    vector: number[],
    limit: number,
    signal?: AbortSignal,
    indexedVersions?: ReadonlyMap<string, string>,
  ): Promise<RagSearchHit[]>;
}
