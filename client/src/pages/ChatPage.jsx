import React from 'react';
import { useLocation } from 'react-router-dom';
import { ChatInterface } from '@/components/chat/ChatInterface';

export const ChatPage = () => {
  const { key, state } = useLocation();
  const prompt = typeof state?.prompt === 'string' ? state.prompt.slice(0, 2000) : '';
  return <ChatInterface key={prompt ? key : 'chat'} initialPrompt={prompt} />;
};
