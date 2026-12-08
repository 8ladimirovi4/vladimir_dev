import type {
  RagPointPayload,
  RagSearchHit,
} from './vector-store/vector-store.port';

export type ConversationMessage = {
  role: 'user' | 'model';
  text: string;
};

export type PublishedSnapshot = {
  hashes: Map<string, string>;
  revision: string;
};

export type RagHit = RagSearchHit;

export type RagCandidate = {
  id: string;
  payload: RagPointPayload;
  semanticScore: number;
  lexicalScore: number;
  score: number;
};

export type RagSource = {
  documentId: string;
  documentSlug: string;
  documentTitle: string;
  section: string;
  relevantChunk: string;
};

export type AskResult = {
  answer: string;
  sources: RagSource[];
};
