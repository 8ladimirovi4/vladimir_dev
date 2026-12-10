import { useCallback, useEffect, useRef, useState } from 'react';

import type { AskRequest, AskResponse } from '@/shared/api/ask-contract';
import {
  MAX_QUESTION_LENGTH,
  MILLISECONDS_PER_SECOND,
  UUID_V4,
} from '@/shared/const/ai/bff';
import { askClient } from '../api/ask-client';
import { deleteConversations } from '../api/delete-conversations';

const STORAGE_KEY = 'portfolio-ask-chats-v1';
const CHAT_LIMIT = 10;
export type AskMessage =
  | { id: number; role: 'user'; text: string }
  | {
      id: number;
      role: 'assistant';
      text: string;
      citations: AskResponse['citations'];
    };
export type AskChat = {
  id: string;
  conversationId: string | null;
  title: string;
  expiresAt?: number;
  conversationMaxMessages?: number;
  historyTruncated?: boolean;
  messages: AskMessage[];
};
type Saved = {
  chats: AskChat[];
  activeId: string | null;
  order?: 'newest-first';
};
type RequestState = {
  id: string;
  messageId: number;
  controller: AbortController;
};
const newId = () =>
  `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;

function readSaved(): Saved {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { chats: [], activeId: null };
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object')
      return { chats: [], activeId: null };
    const data = value as Saved;
    const chats = Array.isArray(data.chats)
      ? data.chats.filter((chat) => {
          if (
            !chat ||
            typeof chat.id !== 'string' ||
            typeof chat.title !== 'string' ||
            (chat.expiresAt !== undefined &&
              (typeof chat.expiresAt !== 'number' ||
                !Number.isFinite(chat.expiresAt))) ||
            !(
              chat.conversationId === null ||
              (typeof chat.conversationId === 'string' &&
                UUID_V4.test(chat.conversationId))
            ) ||
            !Array.isArray(chat.messages) ||
            chat.messages.length === 0
          )
            return false;
          return chat.messages.every(
            (message) =>
              message &&
              Number.isInteger(message.id) &&
              (message.role === 'user'
                ? typeof message.text === 'string'
                : message.role === 'assistant' &&
                  typeof message.text === 'string' &&
                  Array.isArray(message.citations) &&
                  message.citations.every(
                    (citation) =>
                      citation &&
                      typeof citation.label === 'string' &&
                      typeof citation.href === 'string'
                  ))
          );
        })
      : [];
    if (data.order !== 'newest-first') chats.reverse();
    const recentChats = chats.slice(0, CHAT_LIMIT);
    return {
      chats: recentChats,
      activeId: recentChats.some((chat) => chat.id === data.activeId)
        ? data.activeId
        : null,
    };
  } catch {
    return { chats: [], activeId: null };
  }
}

function titleFromQuestion(question: string) {
  const firstLine =
    question
      .trim()
      .split(/\r?\n/u)
      .find((line) => line.trim())
      ?.trim() ?? '';
  const chars = Array.from(firstLine);
  return chars.length > 48 || question.trim().includes('\n')
    ? `${chars.slice(0, 47).join('')}…`
    : firstLine;
}

function hasReachedHistoryLimit(chat: AskChat | undefined): boolean {
  if (!chat) return false;
  if (chat.historyTruncated) return true;
  return (
    chat.conversationMaxMessages !== undefined &&
    chat.messages.filter((message) => message.role === 'assistant').length *
      2 >=
      chat.conversationMaxMessages
  );
}

function removeMessage(chats: AskChat[], chatId: string, messageId: number) {
  return chats.flatMap((chat) => {
    if (chat.id !== chatId) return [chat];
    const messages = chat.messages.filter(
      (message) => message.id !== messageId
    );
    return messages.length ? [{ ...chat, messages }] : [];
  });
}

export function useAskController(locale: AskRequest['locale']) {
  const [chats, setChats] = useState<AskChat[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [hydrated, setHydrated] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [pendingRequest, setPendingRequest] = useState<{
    id: string;
    messageId: number;
  } | null>(null);
  const request = useRef<RequestState | null>(null);
  const deleting = useRef(false);
  const retryUntil = useRef(0);
  const nextMessageId = useRef(0);
  const activeRef = useRef<string | null>('draft');

  useEffect(() => {
    if (!hydrated) return;
    const expire = () => {
      const now = Date.now();
      const expired = chats.filter(
        (chat) =>
          chat.expiresAt !== undefined &&
          chat.expiresAt <= now &&
          chat.id !== request.current?.id
      );
      if (!expired.length) return;
      const ids = new Set(expired.map((chat) => chat.id));
      setChats((items) => items.filter((chat) => !ids.has(chat.id)));
      setDrafts((items) =>
        Object.fromEntries(Object.entries(items).filter(([id]) => !ids.has(id)))
      );
      if (activeRef.current && ids.has(activeRef.current)) {
        activeRef.current = 'draft';
        setActiveId('draft');
        setHasError(false);
      }
    };
    expire();
    const nextExpiry = chats
      .filter(
        (chat) =>
          chat.id !== requestId &&
          chat.expiresAt !== undefined &&
          chat.expiresAt > Date.now()
      )
      .reduce((nearest, chat) => Math.min(nearest, chat.expiresAt!), Infinity);
    let timer: number | undefined;
    const schedule = () => {
      const remaining = nextExpiry - Date.now();
      if (remaining <= 0) expire();
      else
        timer = window.setTimeout(schedule, Math.min(remaining, 2_147_483_647));
    };
    if (Number.isFinite(nextExpiry)) schedule();
    window.addEventListener('focus', expire);
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener('focus', expire);
    };
  }, [chats, hydrated, requestId]);

  /* Hydrate browser-only state after the first SSR-matching render. */
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const saved = readSaved();
    activeRef.current = saved.activeId ?? 'draft';
    setChats(saved.chats);
    setActiveId(saved.activeId);
    nextMessageId.current = saved.chats
      .flatMap((chat) => chat.messages)
      .reduce((max, message) => Math.max(max, message.id + 1), 0);
    setHydrated(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!hydrated) return;
    const pending = pendingRequest;
    const persistedChats = chats.flatMap((chat) => {
      const messages =
        pending?.id === chat.id
          ? chat.messages.filter((message) => message.id !== pending.messageId)
          : chat.messages;
      return messages.some((message) => message.role === 'assistant')
        ? [{ ...chat, messages }]
        : [];
    });
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          chats: persistedChats,
          order: 'newest-first',
          activeId: persistedChats.some((chat) => chat.id === activeId)
            ? activeId
            : null,
        })
      );
    } catch {
      /* Storage may be disabled or full. */
    }
  }, [chats, activeId, hydrated, pendingRequest]);
  useEffect(() => () => request.current?.controller.abort(), []);
  useEffect(() => {
    if (!secondsLeft) return;
    const timer = window.setInterval(
      () =>
        setSecondsLeft(
          Math.max(
            0,
            Math.ceil(
              (retryUntil.current - Date.now()) / MILLISECONDS_PER_SECOND
            )
          )
        ),
      MILLISECONDS_PER_SECOND
    );
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  const current = chats.find((chat) => chat.id === activeId);
  const draftId = 'draft';
  const selectedId = activeId ?? draftId;
  const question = drafts[selectedId] ?? '';
  const messages = current?.messages ?? [];
  const setQuestionForActive = useCallback((value: string) => {
    const targetId = activeRef.current;
    if (targetId) setDrafts((items) => ({ ...items, [targetId]: value }));
  }, []);
  const selectChat = useCallback(
    (id: string) => {
      const previousId = activeRef.current;
      const previousQuestion =
        request.current?.id === previousId ? '' : question;
      if (previousId)
        setDrafts((items) => ({
          ...items,
          [previousId]: previousQuestion,
        }));
      activeRef.current = id;
      setActiveId(id);
      setHasError(false);
    },
    [question]
  );
  const newChat = useCallback(() => {
    if (activeRef.current === 'draft' || chats.length >= CHAT_LIMIT) return;
    const previousId = activeRef.current;
    const previousQuestion = request.current?.id === previousId ? '' : question;
    if (previousId)
      setDrafts((items) => ({ ...items, [previousId]: previousQuestion }));
    activeRef.current = draftId;
    setActiveId(draftId);
    setHasError(false);
  }, [chats.length, question]);
  const deleteChat = useCallback(
    async (id: string) => {
      if (request.current || deleting.current) return;
      const chat = chats.find((item) => item.id === id);
      if (!chat) return;
      deleting.current = true;
      setIsDeleting(true);
      setDeleteError(false);
      try {
        await deleteConversations(
          chat.conversationId ? [chat.conversationId] : []
        );
        setChats((items) => items.filter((chat) => chat.id !== id));
        setDrafts((items) => {
          const next = { ...items };
          delete next[id];
          return next;
        });
        if (activeRef.current === id) {
          activeRef.current = draftId;
          setActiveId(draftId);
          setHasError(false);
        }
      } catch {
        setDeleteError(true);
      } finally {
        deleting.current = false;
        setIsDeleting(false);
      }
    },
    [chats, draftId]
  );
  const clearChats = useCallback(async () => {
    if (request.current || deleting.current) return;
    deleting.current = true;
    setIsDeleting(true);
    setDeleteError(false);
    try {
      await deleteConversations([
        ...new Set(
          chats.flatMap((chat) =>
            chat.conversationId ? [chat.conversationId] : []
          )
        ),
      ]);
      setChats([]);
      setDrafts({ draft: '' });
      activeRef.current = draftId;
      setActiveId(draftId);
      setHasError(false);
    } catch {
      setDeleteError(true);
    } finally {
      deleting.current = false;
      setIsDeleting(false);
    }
  }, [chats, draftId]);

  const submit = useCallback(async () => {
    const targetId = activeRef.current;
    const trimmedQuestion = question.trim();
    if (
      !trimmedQuestion ||
      Array.from(trimmedQuestion).length > MAX_QUESTION_LENGTH ||
      deleting.current ||
      request.current ||
      Date.now() < retryUntil.current
    )
      return;
    let chat = chats.find((item) => item.id === targetId);
    if (hasReachedHistoryLimit(chat)) return;
    if (!chat && chats.length >= CHAT_LIMIT) return;
    const isNewConversation = !chat;
    const id = chat?.id ?? newId();
    const userMessageId = nextMessageId.current++;
    const submittedQuestion = trimmedQuestion;
    const userMessage: AskMessage = {
      id: userMessageId,
      role: 'user',
      text: submittedQuestion,
    };
    if (chat) {
      setChats((items) =>
        items.map((item) =>
          item.id === id
            ? { ...item, messages: [...item.messages, userMessage] }
            : item
        )
      );
    } else {
      chat = {
        id,
        conversationId: null,
        title: titleFromQuestion(submittedQuestion),
        messages: [userMessage],
      };
      setChats((items) => [chat!, ...items]);
      activeRef.current = id;
      setActiveId(id);
    }
    setHasError(false);
    const controller = new AbortController();
    request.current = { id, messageId: userMessageId, controller };
    setRequestId(id);
    setPendingRequest({ id, messageId: userMessageId });
    setSecondsLeft(0);
    setDrafts((items) => ({
      ...items,
      [id]: '',
      ...(targetId === 'draft' ? { draft: '' } : {}),
    }));
    try {
      const result = await askClient(
        {
          question: submittedQuestion,
          locale,
          conversationId: chat.conversationId ?? undefined,
        },
        controller.signal
      );
      if (controller.signal.aborted) return;
      if (result.kind === 'rate_limited') {
        setChats((items) => removeMessage(items, id, userMessageId));
        retryUntil.current =
          Date.now() + result.retryAfter * MILLISECONDS_PER_SECOND;
        setSecondsLeft(result.retryAfter);
        if (isNewConversation && activeRef.current === id) {
          activeRef.current = 'draft';
          setActiveId('draft');
        }
        setDrafts((items) => ({
          ...items,
          [isNewConversation ? 'draft' : id]: submittedQuestion,
        }));
      } else if (result.kind === 'ok') {
        const assistant: AskMessage = {
          id: nextMessageId.current++,
          role: 'assistant',
          text: result.value.text,
          citations: result.value.citations,
        };
        setChats((items) =>
          items.map((item) =>
            item.id === id
              ? {
                  ...item,
                  conversationId: result.value.conversationId,
                  conversationMaxMessages: result.value.conversationMaxMessages,
                  historyTruncated:
                    item.historyTruncated || result.value.historyTruncated,
                  expiresAt:
                    Date.now() +
                    result.value.conversationTtlSeconds *
                      MILLISECONDS_PER_SECOND,
                  messages: [...item.messages, assistant],
                }
              : item
          )
        );
        if (activeRef.current === id) {
          setDrafts((items) => ({ ...items, [id]: '' }));
        }
      } else {
        setChats((items) => removeMessage(items, id, userMessageId));
        if (activeRef.current === id) setHasError(true);
        if (isNewConversation && activeRef.current === id) {
          activeRef.current = 'draft';
          setActiveId('draft');
        }
        setDrafts((items) => ({
          ...items,
          [isNewConversation ? 'draft' : id]: submittedQuestion,
        }));
      }
    } catch {
      if (!controller.signal.aborted) {
        setChats((items) => removeMessage(items, id, userMessageId));
        if (activeRef.current === id) setHasError(true);
        if (isNewConversation && activeRef.current === id) {
          activeRef.current = 'draft';
          setActiveId('draft');
        }
        setDrafts((items) => ({
          ...items,
          [isNewConversation ? 'draft' : id]: submittedQuestion,
        }));
      }
    } finally {
      if (request.current?.controller === controller) {
        request.current = null;
        setRequestId(null);
        setPendingRequest(null);
      }
    }
  }, [chats, locale, question]);

  const isLoading = requestId !== null && requestId === activeId;
  const isRateLimited = secondsLeft > 0;
  return {
    question,
    setQuestion: setQuestionForActive,
    messages,
    historyLimitReached: hasReachedHistoryLimit(current),
    conversationMaxMessages: current?.conversationMaxMessages,
    chats,
    activeId: selectedId,
    requestingChatId: requestId,
    hasError,
    deleteError,
    isDeleting,
    isLoading,
    isRequesting: requestId !== null,
    secondsLeft,
    isRateLimited,
    canSubmit:
      Boolean(question.trim()) &&
      !requestId &&
      !isDeleting &&
      !isRateLimited &&
      !hasReachedHistoryLimit(current) &&
      (Boolean(current) || chats.length < CHAT_LIMIT),
    limitReached: chats.length >= CHAT_LIMIT,
    selectChat,
    newChat,
    deleteChat,
    clearChats,
    submit,
  };
}

export type AskController = ReturnType<typeof useAskController>;
