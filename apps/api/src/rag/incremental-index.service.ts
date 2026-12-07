import { createHash } from 'node:crypto';
import type { Document } from '../storage/domain.types';

export interface EmbeddingSettings {
  model: string;
  collection: string;
  vectorSize: number;
  chunkSize: number;
  overlap: number;
  formatVersion: string;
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
