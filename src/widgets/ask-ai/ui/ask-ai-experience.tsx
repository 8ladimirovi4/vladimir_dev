'use client';

import type { Dictionary, Locale } from '@/shared/i18n';
import { useState } from 'react';
import { AskForm, useAskController } from '@/features/ask-ai';
import { ContactModal } from '@/features/contact-modal';

import { AskAIChatFloat } from './ask-ai-chat-float';

type AskAiExperienceProps = {
  content: Dictionary['ask'];
  contactContent: Dictionary['contactModal'];
  social: Dictionary['footer']['social'];
  locale: Locale;
};

export function AskAiExperience({
  content,
  contactContent,
  social,
  locale,
}: AskAiExperienceProps) {
  const state = useAskController(locale);
  const [contactOpen, setContactOpen] = useState(false);

  return (
    <>
      <AskForm
        content={content}
        state={state}
        onContact={() => setContactOpen(true)}
      />
      <AskAIChatFloat
        content={content}
        state={state}
        onContact={() => setContactOpen(true)}
      />
      <ContactModal
        open={contactOpen}
        onOpenChange={setContactOpen}
        content={contactContent}
        social={social}
      />
    </>
  );
}
