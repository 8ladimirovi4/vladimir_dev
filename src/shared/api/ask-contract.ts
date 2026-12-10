import type { ASK_ERROR_STATUS } from '@/shared/const/ai/bff';
import type { RagAskRequest } from './types';

export type AskRequest = RagAskRequest;
export type Citation = { label: string; href: string };

export type AskResponse = {
  text: string;
  citations: Citation[];
  conversationId: string;
  conversationTtlSeconds: number;
  conversationMaxMessages: number;
  historyTruncated: boolean;
};

export type AskErrorCode = keyof typeof ASK_ERROR_STATUS;
export type AskErrorResponse = { error: { code: AskErrorCode } };
