import React from 'react';
import { ChatInterface } from '@/components/chat/ChatInterface';
import { PageHeader } from '@/components/ui';

export const ChatPage = () => {
  return (
    <div className="space-y-4">
      <PageHeader title="Trợ lý tài chính" description="Hỏi về số dư, khoản chi hoặc ngân sách." />

      <ChatInterface isWidget={false} />
    </div>
  );
};
