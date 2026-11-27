import React, { useState } from 'react';
import { ChatInterface } from '@/components/chat/ChatInterface';
import { Bot, X } from 'lucide-react';

export const FloatingChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="fixed bottom-20 md:bottom-6 right-6 z-40">
      {isOpen && (
        <div className="mb-3">
          <ChatInterface isWidget onClose={() => setIsOpen(false)} />
        </div>
      )}

      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex h-11 w-11 items-center justify-center rounded-control bg-primary text-white transition-colors duration-150 hover:bg-primary-hover"
        title={isOpen ? 'Đóng chat' : 'Mở chat'}
        aria-label={isOpen ? 'Đóng chat' : 'Mở chat'}
      >
        {isOpen ? (
          <X className="w-5 h-5" />
        ) : (
          <Bot className="h-5 w-5" />
        )}
      </button>
    </div>
  );
};
