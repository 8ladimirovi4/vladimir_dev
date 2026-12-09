import {
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { abortable } from '../common/abortable';
import type { ConversationMessage } from './rag.types';
import type { AskResult } from './rag.types';

type ConversationState = {
  revision: string;
  messages: ConversationMessage[];
  lastUsedAt: number;
  pending: Promise<void>;
  queued: number;
  deleted: boolean;
};

type TurnResult = {
  answer: string;
  sources: AskResult['sources'];
  conversationId: string;
  question: string;
};

type ConversationSnapshot =
  { revision: string; messages: readonly ConversationMessage[] } | undefined;
type TurnResultWithRevision = TurnResult & {
  revision: string;
  usedHistory: readonly ConversationMessage[];
};
type TurnHandler = (
  state: ConversationSnapshot,
) => Promise<TurnResultWithRevision>;

const DEFAULT_MAX_MESSAGES = 20;
const DEFAULT_MAX_CONVERSATIONS = 1000;
const DEFAULT_TTL_MS = 30 * 60_000;
const MAX_QUEUED_TURNS = 4;

@Injectable()
export class ConversationService {
  private readonly conversations = new Map<string, ConversationState>();
  private readonly maxMessages: number;
  private readonly maxConversations: number;
  private readonly ttlMs: number;

  get ttlSeconds(): number {
    return this.ttlMs / 1000;
  }

  get maxHistoryMessages(): number {
    return this.maxMessages;
  }

  constructor(config: ConfigService) {
    this.maxMessages = this.readPositiveInteger(
      config.get<string>('RAG_CONVERSATION_MAX_MESSAGES'),
      DEFAULT_MAX_MESSAGES,
      'RAG_CONVERSATION_MAX_MESSAGES',
    );
    if (this.maxMessages % 2 !== 0) {
      throw new Error('RAG_CONVERSATION_MAX_MESSAGES must be even');
    }
    this.maxConversations = this.readPositiveInteger(
      config.get<string>('RAG_CONVERSATION_MAX_CONVERSATIONS'),
      DEFAULT_MAX_CONVERSATIONS,
      'RAG_CONVERSATION_MAX_CONVERSATIONS',
    );
    this.ttlMs =
      this.readPositiveInteger(
        config.get<string>('RAG_CONVERSATION_TTL_SEC'),
        DEFAULT_TTL_MS / 1000,
        'RAG_CONVERSATION_TTL_SEC',
      ) * 1000;
  }

  runTurn(
    id: string,
    signal: AbortSignal,
    work: TurnHandler,
  ): Promise<Omit<TurnResult, 'question'> & { historyTruncated: boolean }> {
    this.removeExpired(Date.now());
    let state = this.conversations.get(id);
    if (!state) {
      if (this.conversations.size >= this.maxConversations) {
        this.removeOldestIdle();
      }
      if (this.conversations.size >= this.maxConversations) {
        throw new ServiceUnavailableException(
          'Conversation capacity is temporarily exhausted',
        );
      }
      state = {
        revision: '',
        messages: [],
        lastUsedAt: Date.now(),
        pending: Promise.resolve(),
        queued: 0,
        deleted: false,
      };
      this.conversations.set(id, state);
    }
    if (state.queued >= MAX_QUEUED_TURNS) {
      throw new HttpException(
        'Too many queued turns for conversation',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    state.queued += 1;

    const queuedState = state;
    const turn = queuedState.pending
      .then(async () => {
        if (queuedState.deleted)
          throw new HttpException('Conversation deleted', HttpStatus.GONE);
        signal.throwIfAborted();
        const current = queuedState.revision
          ? {
              revision: queuedState.revision,
              messages: queuedState.messages.slice(),
            }
          : undefined;
        const result = await work(current);
        signal.throwIfAborted();
        if (queuedState.deleted)
          throw new HttpException('Conversation deleted', HttpStatus.GONE);
        const { question, revision, usedHistory, ...response } = result;
        queuedState.revision = revision;
        const nextMessages: ConversationMessage[] = [
          ...usedHistory,
          { role: 'user', text: question },
          { role: 'model', text: response.answer },
        ];
        queuedState.messages = nextMessages.slice(-this.maxMessages);
        queuedState.lastUsedAt = Date.now();
        return {
          ...response,
          historyTruncated: nextMessages.length > this.maxMessages,
        };
      })
      .finally(() => {
        queuedState.queued -= 1;
        queuedState.lastUsedAt = Date.now();
      });
    queuedState.pending = turn.then(
      () => undefined,
      () => undefined,
    );
    return abortable(turn, signal);
  }

  deleteMany(ids: readonly string[]): void {
    for (const id of ids) {
      const state = this.conversations.get(id);
      if (!state) continue; //no error if id not esist
      state.deleted = true;
      state.messages = [];
      this.conversations.delete(id);
      
    }
  }

  private removeExpired(now: number): void {
    for (const [id, state] of this.conversations) {
      if (state.queued === 0 && now - state.lastUsedAt >= this.ttlMs) {
        this.conversations.delete(id);
      }
    }
  }

  private removeOldestIdle(): void {
    let oldestId: string | undefined;
    let oldestTime = Number.POSITIVE_INFINITY;
    for (const [id, state] of this.conversations) {
      if (state.queued === 0 && state.lastUsedAt < oldestTime) {
        oldestId = id;
        oldestTime = state.lastUsedAt;
      }
    }
    if (oldestId) this.conversations.delete(oldestId);
  }

  private readPositiveInteger(
    value: string | undefined,
    fallback: number,
    name: string,
  ): number {
    if (value === undefined || value.trim() === '') return fallback;
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      throw new Error(`${name} must be a positive integer`);
    }
    return parsed;
  }
}
