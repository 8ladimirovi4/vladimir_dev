'use client';

import { Bot, LoaderCircle, Send, Sparkles } from 'lucide-react';
import { useEffect, useRef } from 'react';

import type { Dictionary } from '@/shared/i18n';
import { MAX_QUESTION_LENGTH } from '@/shared/const/ai/bff';
import type { AskController } from '../model/use-ask-controller';
import { AskChatHistory } from './ask-chat-history';

type AskFormProps = {
  content: Dictionary['ask'];
  state: AskController;
  compact?: boolean;
  onContact: () => void;
};

function renderAnswer(text: string) {
  return text
    .split(/(\*\*[^*\n]+\*\*)/g)
    .map((part, index) =>
      index % 2 === 1 ? <strong key={index}>{part.slice(2, -2)}</strong> : part
    );
}

export function AskForm({
  content,
  state,
  compact = false,
  onContact,
}: AskFormProps) {
  const transcriptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (transcript) transcript.scrollTop = transcript.scrollHeight;
  }, [state.messages]);

  return (
    <div
      className={
        compact
          ? 'flex h-full min-h-0 flex-col'
          : 'grid min-h-0 grid-cols-1 grid-rows-[auto_auto_minmax(0,1fr)_auto] overflow-hidden rounded-3xl border border-border/70 bg-background/75 shadow-2xl shadow-violet-500/[0.07] backdrop-blur-xl md:grid-cols-[170px_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)_auto]'
      }
    >
      {!compact && (
        <div className="col-span-full flex h-16 shrink-0 items-center justify-between border-b border-border/60 px-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 text-emerald-600 ring-1 ring-emerald-500/20 dark:text-emerald-400">
              <Bot className="size-4" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {content.chatTitle}
              </p>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span
                  className="size-1.5 rounded-full bg-emerald-500"
                  aria-hidden
                />
                {content.onlineLabel}
              </div>
            </div>
          </div>
          <span className="rounded-full border border-border/60 bg-secondary/50 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            RAG AI
          </span>
        </div>
      )}

      <AskChatHistory content={content} state={state} compact={compact} />

      <div
        ref={transcriptRef}
        className={`flex min-h-0 flex-col overflow-y-auto overscroll-contain px-4 py-5 sm:px-5 ${compact ? 'flex-1' : 'h-[360px] sm:h-[440px] md:col-start-2 md:row-start-2'}`}
        role="log"
        aria-live="polite"
        aria-label={content.historyLabel}
      >
        {state.messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/15 to-blue-500/15 text-violet-600 ring-1 ring-violet-500/20 dark:text-violet-400">
              <Sparkles className="size-5" aria-hidden />
            </div>
            <h3 className="mb-2 text-base font-semibold">
              {content.emptyTitle}
            </h3>
            <p className="mb-6 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {content.emptyDescription}
            </p>
            <div className="flex max-w-lg flex-wrap justify-center gap-2">
              {content.chips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => state.setQuestion(chip.question)}
                  className="rounded-full border border-border/80 bg-background/60 px-3.5 py-2 text-xs text-muted-foreground transition-all duration-200 hover:border-violet-500/40 hover:bg-violet-500/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/30"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {state.messages.map((message) =>
              message.role === 'user' ? (
                <div key={message.id} className="flex justify-end">
                  <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-md bg-violet-500/10 px-4 py-3 text-sm leading-relaxed">
                    {message.text}
                  </p>
                </div>
              ) : (
                <div key={message.id} className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/20 dark:text-emerald-400">
                    <Sparkles className="size-3.5" aria-hidden />
                  </div>
                  <div className="max-w-[92%] rounded-2xl rounded-tl-md border border-border/60 bg-secondary/50 px-4 py-3 text-sm leading-relaxed">
                    <p className="whitespace-pre-wrap">
                      {renderAnswer(message.text)}
                    </p>
                    {message.citations.length > 0 && (
                      <ul className="mt-3 flex flex-wrap gap-1.5">
                        {message.citations.map((citation, index) => (
                          <li
                            key={`${message.id}-${citation.href}-${citation.label}-${index}`}
                          >
                            <a
                              href={citation.href}
                              className="rounded-full border border-emerald-500/30 px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400"
                            >
                              {citation.label}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                    <a
                      href="#contact"
                      onClick={(event) => {
                        if (
                          compact ||
                          window.matchMedia('(min-width: 768px)').matches
                        ) {
                          event.preventDefault();
                          onContact();
                        }
                      }}
                      className="mt-2 inline-flex text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/40"
                    >
                      {content.discuss}
                    </a>
                  </div>
                </div>
              )
            )}
            {state.historyLimitReached && (
              <p
                role="status"
                className="text-sm text-red-600 dark:text-red-400"
              >
                {content.historyLimitReached.replace(
                  '{messages}',
                  String(state.conversationMaxMessages)
                )}
              </p>
            )}
            {state.isLoading && (
              <div className="flex items-start gap-2.5" role="status">
                <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/20 dark:text-emerald-400">
                  <Sparkles className="size-3.5" aria-hidden />
                </div>
                <div className="flex items-center gap-3 rounded-2xl rounded-tl-md border border-border/60 bg-secondary/50 px-4 py-3.5">
                  <span className="flex gap-1" aria-hidden="true">
                    <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 motion-reduce:animate-none" />
                    <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:150ms] motion-reduce:animate-none" />
                    <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:300ms] motion-reduce:animate-none" />
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {content.loading}...
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <form
        data-segment="ask-input"
        className="col-span-full shrink-0 border-t border-border/60 bg-background/70 p-3 sm:p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void state.submit();
        }}
      >
        <div className="relative">
          <textarea
            name="ask"
            rows={2}
            autoComplete="off"
            aria-label={content.title}
            placeholder={content.placeholder}
            value={state.question}
            disabled={state.isLoading || state.historyLimitReached}
            onChange={(event) => state.setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                (event.ctrlKey || event.metaKey) &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                void state.submit();
              }
            }}
            className="block max-h-28 min-h-12 w-full resize-y rounded-xl border border-violet-500/25 bg-secondary/50 py-3 pl-4 pr-14 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground transition-colors duration-200 focus:border-violet-500/60 focus:outline-none focus:ring-2 focus:ring-violet-500/20 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[52px]"
          />
          <button
            type="submit"
            disabled={
              !state.canSubmit ||
              Array.from(state.question.trim()).length > MAX_QUESTION_LENGTH
            }
            aria-label={state.isLoading ? content.loading : content.sendLabel}
            aria-keyshortcuts="Control+Enter Meta+Enter"
            className="absolute bottom-2 right-4 flex size-9 items-center justify-center rounded-lg bg-violet-600 text-white transition-all duration-200 hover:bg-violet-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/40 disabled:cursor-not-allowed disabled:bg-violet-600/30"
          >
            {state.isLoading ? (
              <LoaderCircle
                className="size-4 animate-spin motion-reduce:animate-none"
                aria-hidden
              />
            ) : (
              <Send className="size-4" aria-hidden />
            )}
          </button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {content.keyboardHint}
        </p>
        {Array.from(state.question.trim()).length > MAX_QUESTION_LENGTH && (
          <p role="status" className="mt-2 text-sm text-muted-foreground">
            {content.tooLong}
          </p>
        )}
        {state.secondsLeft > 0 && (
          <p role="status" className="mt-2 text-sm text-muted-foreground">
            {content.rateLimited}{' '}
            {content.retryIn.replace('{seconds}', String(state.secondsLeft))}
          </p>
        )}
        {state.hasError && (
          <p role="alert" className="mt-2 text-sm text-red-500">
            {content.error}
          </p>
        )}
      </form>
    </div>
  );
}
