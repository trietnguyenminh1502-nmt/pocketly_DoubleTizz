import React, { useState } from 'react';
import { MessageCircle } from 'lucide-react';

const ChatInterface = React.lazy(() => import('./ChatInterface').then(({ ChatInterface }) => ({ default: ChatInterface })));

export const FloatingChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="hidden md:block" onKeyDown={(event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        event.currentTarget.querySelector('button')?.focus();
      }
    }}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex h-10 items-center gap-2 rounded-control px-2 text-sm font-medium text-secondary hover:bg-background hover:text-primary"
        aria-expanded={isOpen}
        aria-label="Chat nhanh"
      >
        <MessageCircle className="size-[18px]" />
        <span className="hidden lg:block">Chat nhanh</span>
      </button>
      {isOpen && (
        <div className="fixed right-5 top-[4.5rem] h-[min(38rem,calc(100dvh-6rem))] w-[26rem] overflow-hidden rounded-card border border-border bg-surface shadow-modal">
          <React.Suspense fallback={<p role="status" className="p-4 text-sm text-secondary">Đang tải trò chuyện…</p>}>
            <ChatInterface isWidget onClose={() => setIsOpen(false)} />
          </React.Suspense>
        </div>
      )}
    </div>
  );
};
