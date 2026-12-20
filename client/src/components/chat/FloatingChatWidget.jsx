import React, { useEffect, useId, useRef, useState } from 'react';
import { Bot, ChevronDown } from 'lucide-react';

const ChatInterface = React.lazy(() => import('./ChatInterface').then(({ ChatInterface }) => ({ default: ChatInterface })));

export const FloatingChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);

  const toggle = useRef(null);
  const panel = useRef(null);
  const panelId = useId();

  useEffect(() => {
    if (isOpen) panel.current?.focus({ preventScroll: true });
  }, [isOpen]);

  const close = () => {
    setIsOpen(false);
    toggle.current?.focus({ preventScroll: true });
  };

  return (
    <div className="quick-chat" onKeyDown={(event) => {
      if (event.key === 'Escape' && isOpen && !event.target.closest('dialog')) {
        event.preventDefault();
        close();
      }
    }}>
      <button
        type="button"
        ref={toggle}
        onClick={isOpen ? close : () => {
          setHasOpened(true);
          setIsOpen(true);
        }}
        className="chat-launcher"
        aria-expanded={isOpen}
        aria-controls={hasOpened ? panelId : undefined}
        aria-label={isOpen ? 'Thu gọn chat nhanh' : 'Mở chat nhanh'}
        title={isOpen ? 'Thu gọn chat nhanh' : 'Trợ lý tài chính'}
      >
        {isOpen ? <ChevronDown size={24} aria-hidden="true" /> : <Bot size={27} aria-hidden="true" />}
      </button>
      {hasOpened && (
        <div hidden={!isOpen} ref={panel} id={panelId} role="dialog" aria-label="Chat nhanh" tabIndex={-1}
          className="quick-chat-panel overflow-hidden rounded-card border border-border bg-surface shadow-modal">
          <React.Suspense fallback={<p role="status" className="p-4 text-sm text-secondary">Đang tải trò chuyện…</p>}>
            <ChatInterface isWidget onClose={close} />
          </React.Suspense>
        </div>
      )}
    </div>
  );
};
