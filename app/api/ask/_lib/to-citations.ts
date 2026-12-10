import type { RagSource } from '@/shared/api';
import type { Citation } from '@/shared/api/ask-contract';
import {
  FALLBACK_CITATION_ANCHOR,
  SECTION_ANCHOR,
} from '@/shared/const/ai/bff';

export function toCitations(sources: RagSource[]): Citation[] {
  const seen = new Set<string>();
  const citations: Citation[] = [];

  for (const source of sources) {
    if (seen.has(source.documentId)) continue;
    seen.add(source.documentId);
    citations.push({
      label: source.documentTitle,
      href: SECTION_ANCHOR.get(source.section) ?? FALLBACK_CITATION_ANCHOR,
    });
  }

  return citations;
}
