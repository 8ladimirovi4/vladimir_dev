'use client';

import { LoaderCircle, Plus, Trash2, X } from 'lucide-react';

import type { Dictionary } from '@/shared/i18n';
import type { AskController } from '../model/use-ask-controller';

type AskChatHistoryProps = {
  content: Dictionary['ask'];
  state: AskController;
  compact: boolean;
};

export function AskChatHistory({
  content,
  state,
  compact,
}: AskChatHistoryProps) {
  return (
    <aside
      aria-label={content.chatListLabel}
      className={`min-w-0 shrink-0 border-b border-border/50 px-3 py-2 ${compact ? '' : 'md:row-start-2 md:col-start-1 md:flex md:min-h-0 md:flex-col md:overflow-hidden md:border-b-0 md:border-r md:px-3 md:py-4'}`}
    >
      {!compact && (
        <h3 className="mb-3 hidden px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:block">
          {content.chatListLabel}
        </h3>
      )}
      <div className="flex min-h-0 flex-col gap-2">
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            onClick={state.newChat}
            disabled={state.limitReached || state.activeId === 'draft'}
            aria-label={content.newChatLabel}
            title={content.newChatLabel}
            className="flex size-8 items-center justify-center rounded-lg border border-border/60 text-muted-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="size-4" aria-hidden />
          </button>
          {state.chats.length > 0 && (
            <button
              type="button"
              onClick={() => void state.clearChats()}
              disabled={state.isRequesting || state.isDeleting}
              aria-label={content.clearChatsLabel}
              title={content.clearChatsLabel}
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          )}
        </div>
        <div
          className={`flex min-w-0 flex-1 gap-1.5 overflow-x-auto ${compact ? '' : 'md:min-h-0 md:flex-col md:overflow-y-auto md:overflow-x-hidden'}`}
          role="list"
          aria-label={content.chatListLabel}
        >
          {state.activeId === 'draft' && (
            <span
              role="listitem"
              aria-current="page"
              className={`shrink-0 truncate rounded-lg border border-violet-500/50 bg-violet-500/10 px-2.5 py-2 text-xs ${compact ? 'max-w-40' : 'md:max-w-none'}`}
            >
              {content.emptyChatLabel}
            </span>
          )}
          {state.chats.map((chat) => (
            <div
              key={chat.id}
              role="listitem"
              className={`flex shrink-0 items-center rounded-lg border ${compact ? 'max-w-48' : 'max-w-48 md:max-w-none'} ${state.activeId === chat.id ? 'border-violet-500/50 bg-violet-500/10' : 'border-border/50 bg-secondary/30'}`}
            >
              <button
                type="button"
                title={chat.title}
                aria-pressed={state.activeId === chat.id}
                onClick={() => state.selectChat(chat.id)}
                className="flex min-w-0 flex-1 items-center gap-1.5 px-2.5 py-2 text-left text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50"
              >
                {state.isRequesting &&
                  state.activeId !== chat.id &&
                  state.requestingChatId === chat.id && (
                    <LoaderCircle
                      className="size-3 shrink-0 animate-spin motion-reduce:animate-none"
                      aria-hidden
                    />
                  )}
                <span className="truncate">{chat.title}</span>
                {state.requestingChatId === chat.id &&
                  state.activeId !== chat.id && (
                    <span className="sr-only">{content.loading}</span>
                  )}
              </button>
              <button
                type="button"
                aria-label={`${content.deleteChatLabel}: ${chat.title}`}
                title={content.deleteChatLabel}
                onClick={() => void state.deleteChat(chat.id)}
                disabled={state.isRequesting || state.isDeleting}
                className="mr-1 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <X className="size-3" aria-hidden />
              </button>
            </div>
          ))}
        </div>
      </div>
      {state.limitReached && (
        <p className="mt-1 px-1 text-xs text-muted-foreground" role="status">
          {content.chatLimitHint}
        </p>
      )}
      {state.deleteError && (
        <p
          role="alert"
          className="mt-1 px-1 text-xs text-red-600 dark:text-red-400"
        >
          {content.deleteError}
        </p>
      )}
    </aside>
  );
}
