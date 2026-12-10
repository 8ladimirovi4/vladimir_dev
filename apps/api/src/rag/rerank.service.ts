import { Injectable } from '@nestjs/common';
import { tokenizeSearchText } from './lexical-search.service';
import type { RagCandidate } from './rag.types';

@Injectable()
export class RerankService {
  rerank(query: string, candidates: readonly RagCandidate[]): RagCandidate[] {
    const tokens = tokenizeSearchText(query);
    return candidates
      .map((candidate) => {
        const text = candidate.payload.chunkText.toLocaleLowerCase();
        const overlap =
          tokens.length === 0
            ? 0
            : tokens.filter((token) => text.includes(token)).length /
              tokens.length;
        return { ...candidate, score: 0.4 * candidate.score + 0.6 * overlap };
      })
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  }
}
