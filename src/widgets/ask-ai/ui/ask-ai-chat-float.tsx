'use client';

import { useState } from 'react';
import { Sparkles } from 'lucide-react';

import type { Dictionary } from '@/shared/i18n';
import type { AskController } from '@/features/ask-ai';
import { AskForm } from '@/features/ask-ai';
import { Modal } from '@/shared/ui';

type AskAIChatFloatProps = {
  content: Dictionary['ask'];
  state: AskController;
  onContact: () => void;
};

export function AskAIChatFloat({
  content,
  state,
  onContact,
}: AskAIChatFloatProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerClassName =
    'fixed bottom-5 right-5 z-40 size-12 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-purple-700 text-white shadow-lg shadow-violet-500/30 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 md:bottom-6 md:right-6 md:size-14';

  return (
    <>
      <a
        href="#ask"
        aria-label={content.openChatLabel}
        className={`${triggerClassName} flex md:hidden`}
      >
        <Sparkles className="size-5 md:size-6" aria-hidden />
      </a>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={content.openChatLabel}
        aria-haspopup="dialog"
        className={`${triggerClassName} hidden md:flex`}
      >
        <Sparkles className="size-5 md:size-6" aria-hidden />
      </button>
      <Modal
        open={isOpen}
        onOpenChange={setIsOpen}
        title={content.chatTitle}
        showOverlay={false}
        modal={false}
        closeOnOutsideClick={false}
        closeOnEscape={false}
        className="!top-auto !left-auto !right-6 !bottom-6 flex !h-[560px] !max-h-[calc(100dvh-3rem)] !w-[400px] !max-w-[calc(100%-3rem)] !translate-x-0 !translate-y-0 flex-col !rounded-2xl [&>[data-slot=modal-header]]:shrink-0 max-md:!inset-x-0 max-md:!right-0 max-md:!bottom-0 max-md:!h-[90dvh] max-md:!max-h-[90dvh] max-md:!w-full max-md:!max-w-full max-md:!rounded-t-2xl max-md:!rounded-b-none"
        contentClassName="min-h-0 flex-1 p-0"
      >
        <AskForm
          content={content}
          state={state}
          compact
          onContact={onContact}
        />
      </Modal>
    </>
  );
}
