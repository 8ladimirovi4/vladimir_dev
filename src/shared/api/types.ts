import { UUID_V4 } from '@/shared/const/ai/bff';
import type { ASK_LOCALES } from '@/shared/const/ai/bff';

export type RagAskRequest = {
  question: string;
  conversationId?: string;
  locale?: (typeof ASK_LOCALES)[number];
};

export type RagSource = {
  documentId: string;
  documentSlug: string;
  documentTitle: string;
  section: string;
  relevantChunk: string;
};

export type RagAskResponse = {
  answer: string;
  sources: RagSource[];
  conversationId: string;
  conversationTtlSeconds: number;
  conversationMaxMessages: number;
  historyTruncated: boolean;
};

export function isConversationId(value: unknown): value is string {
  return typeof value === 'string' && UUID_V4.test(value);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
