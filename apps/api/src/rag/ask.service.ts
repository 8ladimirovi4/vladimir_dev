import { GatewayTimeoutException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { AiResponseCacheService } from '../ai/ai-response-cache.service';
import { GeminiService } from '../ai/gemini.service';
import { readTimeoutMs } from '../common/config-timeout';
import type { AskDto } from './dto/ask.dto';
import { ConversationService } from './conversation.service';
import { RagRetrievalService } from './rag-retrieval.service';
import { ASK_PROMPT_VERSION, buildAskPrompt } from './prompts/ask.prompt';
import type { ConversationMessage, RagCandidate, RagSource } from './rag.types';

const DEFAULT_ASK_TIMEOUT_MS = 40_000;

function noEvidenceMessage(locale: 'en' | 'ru'): string {
  return locale === 'ru'
    ? 'В портфолио нет информации, чтобы ответить на этот вопрос.'
    : 'The portfolio does not contain information to answer this question.';
}

function buildSearchText(
  question: string,
  history: readonly ConversationMessage[],
): string {
  const previousQuestions = history.filter(
    (message) => message.role === 'user',
  );
  const recentQuestion = previousQuestions[previousQuestions.length - 1];
  return recentQuestion
    ? `${question}\n${recentQuestion.text.slice(0, 200)}`
    : question;
}

function toSources(chunks: readonly RagCandidate[]): RagSource[] {
  const byDocument = new Map<string, RagSource>();
  for (const { payload } of chunks) {
    if (byDocument.has(payload.documentId)) continue;
    byDocument.set(payload.documentId, {
      documentId: payload.documentId,
      documentSlug: payload.documentSlug,
      documentTitle: payload.documentTitle,
      section: payload.section,
      relevantChunk: payload.chunkText,
    });
  }
  return [...byDocument.values()];
}

@Injectable()
export class AskService {
  private readonly logger = new Logger(AskService.name);
  private readonly timeoutMs: number;

  constructor(
    private readonly conversations: ConversationService,
    private readonly retrieval: RagRetrievalService,
    private readonly cache: AiResponseCacheService,
    private readonly gemini: GeminiService,
    config: ConfigService,
  ) {
    this.timeoutMs = readTimeoutMs(
      config.get<string>('ASK_TIMEOUT_MS'),
      DEFAULT_ASK_TIMEOUT_MS,
      'ASK_TIMEOUT_MS',
    );
  }

  async ask(dto: AskDto) {
    const operationId = randomUUID();
    const startedAt = Date.now();
    const signal = AbortSignal.timeout(this.timeoutMs);
    const conversationId = dto.conversationId ?? randomUUID();
    const locale = dto.locale ?? (/[а-яё]/i.test(dto.question) ? 'ru' : 'en');

    try {
      const result = await this.conversations.runTurn(
        conversationId,
        signal,
        async (conversation) => {
          const snapshot = await this.retrieval.loadPublishedSnapshot(signal);
          let history =
            conversation?.revision === snapshot.revision
              ? conversation.messages.slice()
              : [];
          const cacheInput = {
            corpus: snapshot.revision,
            question: dto.question,
            locale,
            history,
            generationModel: this.gemini.generationModelName,
            promptVersion: ASK_PROMPT_VERSION,
          };
          const key = this.cache.key(cacheInput);

          let cached = this.cache.get(key);
          const previousQuestion = history[history.length - 2];
          const previousAnswer = history[history.length - 1];
          if (
            !cached &&
            previousQuestion?.role === 'user' &&
            previousQuestion.text === dto.question &&
            previousAnswer?.role === 'model'
          ) {
            const previousKey = this.cache.key({
              ...cacheInput,
              history: history.slice(0, -2),
            });
            cached = this.cache.get(previousKey);
            if (cached?.answer !== previousAnswer.text) cached = undefined;
            if (cached) history = history.slice(0, -2);
          }
          let result = cached;
          let candidates: RagCandidate[] = [];
          if (!result) {
            if (snapshot.hashes.size > 0) {
              candidates = await this.retrieval.search(
                buildSearchText(dto.question, history),
                snapshot,
                signal,
              );
            }
            if (candidates.length === 0) {
              result = { answer: noEvidenceMessage(locale), sources: [] };
            } else {
              const { prompt, includedChunks } = buildAskPrompt({
                question: dto.question,
                history,
                locale,
                chunks: candidates,
              });
              if (includedChunks.length === 0) {
                result = { answer: noEvidenceMessage(locale), sources: [] };
              } else {
                const answer = await this.gemini.generateContent(
                  prompt,
                  signal,
                );
                result = { answer, sources: toSources(includedChunks) };
              }
            }
          }

          await this.retrieval.assertSnapshotCurrent(snapshot.revision, signal);
          signal.throwIfAborted();
          if (!cached && result.sources.length > 0) this.cache.set(key, result);
          return {
            ...result,
            question: dto.question,
            conversationId,
            revision: snapshot.revision,
            usedHistory: history,
          };
        },
      );
      this.logger.log(
        JSON.stringify({
          event: 'ask_completed',
          operationId,
          sourceCount: result.sources.length,
          durationMs: Date.now() - startedAt,
        }),
      );
      return {
        ...result,
        conversationTtlSeconds: this.conversations.ttlSeconds,
        conversationMaxMessages: this.conversations.maxHistoryMessages,
      };
    } catch (error) {
      this.logger.warn(
        JSON.stringify({
          event: 'ask_failed',
          operationId,
          durationMs: Date.now() - startedAt,
        }),
      );
      if (signal.aborted)
        throw new GatewayTimeoutException('Ask request timed out');
      throw error;
    }
  }
}
