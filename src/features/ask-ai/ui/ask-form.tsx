'use client';

import { Sparkles } from 'lucide-react';

import type { Locale, Dictionary } from '@/shared/i18n';
import { MAX_QUESTION_LENGTH } from '@/shared/const/ai/bff';
import { useAskController } from '../model/use-ask-controller';

type AskFormProps = {
  locale: Locale;
  content: Dictionary['ask'];
};

export function AskForm({ locale, content }: AskFormProps) {
  const state = useAskController(locale);

  return (
    <>
      <form
        data-segment="ask-input"
        className="relative flex items-start"
        onSubmit={(event) => {
          event.preventDefault();
          void state.submit();
        }}
      >
        <textarea
          name="ask"
          rows={3}
          autoComplete="off"
          aria-label={content.title}
          placeholder={content.placeholder}
          value={state.question}
          onChange={(event) => state.setQuestion(event.target.value)}
          className="w-full py-3 pl-5 pr-14 rounded-xl bg-secondary/50 border border-violet-500/30 text-foreground placeholder:text-muted-foreground leading-relaxed resize-y overflow-y-auto break-words transition-colors duration-200 focus:border-violet-500/60 focus:outline-none focus:ring-2 focus:ring-violet-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
        />
        <button
          type="submit"
          disabled={
            !state.canSubmit ||
            Array.from(state.question.trim()).length > MAX_QUESTION_LENGTH
          }
          aria-label={state.isLoading ? content.loading : content.sendLabel}
          className="absolute top-2 right-3 w-9 h-9 rounded-lg bg-violet-600 text-white flex items-center justify-center transition-all duration-200 hover:bg-violet-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/40 disabled:bg-violet-600/30 disabled:cursor-not-allowed"
        >
          <Sparkles className="w-4 h-4" aria-hidden />
        </button>
      </form>

      {Array.from(state.question.trim()).length > MAX_QUESTION_LENGTH && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          {content.tooLong}
        </p>
      )}
      {state.secondsLeft > 0 && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          {content.rateLimited}{' '}
          <span aria-hidden="true">
            {content.retryIn.replace('{seconds}', String(state.secondsLeft))}
          </span>
        </p>
      )}
      {state.hasError && (
        <p role="alert" className="mt-2 text-sm text-red-500">
          {content.error}
        </p>
      )}

      <ul
        data-segment="ask-suggestions"
        className="mt-3 flex flex-wrap gap-2"
        aria-label={content.suggestionsLabel}
      >
        {content.chips.map((chip) => (
          <li key={chip.id}>
            <button
              type="button"
              onClick={() => state.setQuestion(chip.question)}
              className="px-4 py-2 rounded-full border border-border/70 text-sm text-muted-foreground transition-all duration-200 hover:border-violet-500/40 hover:bg-violet-500/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/30"
            >
              {chip.label}
            </button>
          </li>
        ))}
      </ul>

      {state.answer && (
        <div
          className="mt-6 rounded-xl border border-border/70 bg-secondary/30 p-5"
          aria-live="polite"
        >
          <p className="mb-2 text-sm text-muted-foreground">
            {content.answerLabel}
          </p>
          <p className="whitespace-pre-wrap">{state.answer.text}</p>
          {state.answer.citations.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-3">
              {state.answer.citations.map(({ label, href }, index) => (
                <li key={index}>
                  <a href={href} className="text-sm text-violet-500 underline">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
