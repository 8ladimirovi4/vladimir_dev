/** @layer widgets / slice ask-ai / segment ui — server shell */

import type { Dictionary, Locale } from '@/shared/i18n';
import { SectionGlow } from '@/shared/ui';

import { AskLiveBadge } from './ask-live-badge';
import { AskAiExperience } from './ask-ai-experience';

type AskAiProps = {
  content: Dictionary['ask'];
  contactContent: Dictionary['contactModal'];
  social: Dictionary['footer']['social'];
  locale: Locale;
};

export function AskAi({ content, contactContent, social, locale }: AskAiProps) {
  return (
    <section
      data-widget="ask-ai"
      id="ask"
      className="relative scroll-mt-24 overflow-hidden px-4 py-16 sm:px-6 sm:py-24 lg:px-12 lg:py-32"
    >
      <SectionGlow />
      <div className="relative z-10 mx-auto max-w-3xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-2xl font-bold leading-tight sm:text-3xl lg:text-5xl">
            {content.title}
          </h2>
          <AskLiveBadge label={content.badge} />
        </div>
        <p className="mb-8 text-base leading-relaxed text-muted-foreground sm:text-lg">
          {content.subtitle}
        </p>
        <AskAiExperience
          content={content}
          contactContent={contactContent}
          social={social}
          locale={locale}
        />
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground/60">
          {content.footerNote}
        </p>
      </div>
    </section>
  );
}
