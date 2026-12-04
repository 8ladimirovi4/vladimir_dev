import { useEffect, useRef, useState } from 'react';

import type { AskRequest, AskResponse } from '@/shared/api/ask-contract';
import { MILLISECONDS_PER_SECOND } from '@/shared/const/ai/bff';
import { askClient } from '../api/ask-client';

export function useAskController(locale: AskRequest['locale']) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<AskResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const pendingRequest = useRef<AbortController | null>(null);
  const retryUntil = useRef(0);
  const isWaiting = secondsLeft > 0;

  useEffect(() => () => pendingRequest.current?.abort(), []);

  useEffect(() => {
    if (!isWaiting) return;

    const timerId = window.setInterval(() => {
      const remaining = retryUntil.current - Date.now();
      setSecondsLeft(
        Math.max(0, Math.ceil(remaining / MILLISECONDS_PER_SECOND))
      );
    }, MILLISECONDS_PER_SECOND);

    return () => window.clearInterval(timerId);
  }, [isWaiting]);

  async function submit() {
    const trimmedQuestion = question.trim();
    if (
      !trimmedQuestion ||
      pendingRequest.current ||
      Date.now() < retryUntil.current
    ) {
      return;
    }

    const controller = new AbortController();
    pendingRequest.current = controller;
    setSecondsLeft(0);
    setIsLoading(true);
    setHasError(false);

    try {
      const result = await askClient(
        {
          question: trimmedQuestion,
          locale,
          conversationId: answer?.conversationId,
        },
        controller.signal
      );
      if (controller.signal.aborted) return;

      switch (result.kind) {
        case 'rate_limited':
          retryUntil.current =
            Date.now() + result.retryAfter * MILLISECONDS_PER_SECOND;
          setSecondsLeft(result.retryAfter);
          break;
        case 'ok':
          setAnswer(result.value);
          setQuestion((current) => (current === question ? '' : current));
          break;
        case 'error':
          setHasError(true);
          break;
      }
    } catch {
      if (!controller.signal.aborted) setHasError(true);
    } finally {
      pendingRequest.current = null;
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }

  return {
    question,
    setQuestion,
    answer,
    hasError,
    isLoading,
    secondsLeft,
    canSubmit: Boolean(question.trim()) && !isLoading && !isWaiting,
    submit,
  };
}
