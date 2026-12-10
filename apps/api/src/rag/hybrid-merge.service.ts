import { Injectable } from '@nestjs/common';
import type { RagCandidate, RagHit } from './rag.types';

function normalizedScores(hits: readonly RagHit[]): Map<string, number> {
  if (hits.length === 0) return new Map();
  const scores = hits.map((hit) => hit.score);
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  return new Map(
    hits.map((hit) => [
      hit.id,
      max === min ? (max === 0 ? 0 : 1) : (hit.score - min) / (max - min),
    ]),
  );
}

@Injectable()
export class HybridMergeService {
  merge(
    semantic: readonly RagHit[],
    lexical: readonly RagHit[],
  ): RagCandidate[] {
    const semanticScores = normalizedScores(semantic);
    const lexicalScores = normalizedScores(lexical);
    const candidates = new Map<string, RagCandidate>();

    for (const hit of [...semantic, ...lexical]) {
      const semanticScore = semanticScores.get(hit.id) ?? 0;
      const lexicalScore = lexicalScores.get(hit.id) ?? 0;
      candidates.set(hit.id, {
        id: hit.id,
        payload: hit.payload,
        semanticScore,
        lexicalScore,
        score: 0.7 * semanticScore + 0.3 * lexicalScore,
      });
    }
    return [...candidates.values()];
  }
}
