import { createHash } from 'node:crypto';
import type { ConfigService } from '@nestjs/config';
import type { Document } from '../storage/domain.types';

export interface EmbeddingSettings {
  model: string;
  collection: string;
  vectorSize: number;
  chunkSize: number;
  overlap: number;
  formatVersion: string;
}

export function getEmbeddingSettings(config: ConfigService): EmbeddingSettings {
  const positiveInteger = (name: string, fallback: number): number => {
    const raw = config.get<string>(name);
    if (raw === undefined) return fallback;
    const parsed = Number(raw);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      throw new Error(`${name} must be a positive integer`);
    }
    return parsed;
  };
  const nonNegativeInteger = (name: string, fallback: number): number => {
    const raw = config.get<string>(name);
    if (raw === undefined) return fallback;
    const parsed = Number(raw);
    if (!Number.isSafeInteger(parsed) || parsed < 0) {
      throw new Error(`${name} must be a non-negative integer`);
    }
    return parsed;
  };
  const chunkSize = positiveInteger('RAG_CHUNK_SIZE', 800);
  const overlap = nonNegativeInteger('RAG_CHUNK_OVERLAP', 200);
  if (overlap >= chunkSize) {
    throw new Error('RAG_CHUNK_OVERLAP must be smaller than RAG_CHUNK_SIZE');
  }
  return {
    model: config.get<string>('GEMINI_EMBEDDING_MODEL') || 'gemini-embedding-2',
    collection:
      config.get<string>('RAG_VECTOR_COLLECTION') || 'portfolio_documents',
    vectorSize: positiveInteger('RAG_EMBEDDING_VECTOR_SIZE', 3072),
    chunkSize,
    overlap,
    formatVersion: 'title-text-v1',
  };
}

export function fingerprint(
  doc: Document,
  settings: EmbeddingSettings,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        doc.title,
        doc.content,
        doc.section,
        doc.status,
        doc.slug,
        settings.model,
        settings.collection,
        settings.vectorSize,
        settings.chunkSize,
        settings.overlap,
        settings.formatVersion,
      ]),
    )
    .digest('hex');
}
