import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { chatApi } from '@/api/chatNotificationUser';
import BotMessage from './BotMessage';
import { Button, Input, Skeleton, useToast } from '@/components/ui';
import {
  Bot,
  Send,
  Trash2,
  Plus,
  MessageSquare,
  Loader2,
  X
} from 'lucide-react';

const SUGGESTED_CHIPS = [
  'Tháng này mình còn bao nhiêu tiền khả dụng?',
  'Mình đã tiêu lố vào những khoản gì nhất?',
  'Có mẹo nào tiết kiệm tiền ăn uống cho sinh viên không?',
  'Tình hình ngân sách tháng này của mình thế nào?'
];
const EMPTY_LIST = [];

export const ChatInterface = ({
  isWidget = false,
  onClose = null,
  className = ''
}) => {
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const messagesEndRef = useRef(null);

  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [pendingUserMessage, setPendingUserMessage] = useState(null);

  // 1. Fetch danh sách các phiên chat
  const { data: sessionsRes, isLoading: loadingSessions } = useQuery({
    queryKey: ['chatSessions'],
    queryFn: () => chatApi.listSessions()
  });

  const sessions = sessionsRes?.data?.sessions ?? EMPTY_LIST;
  const activeSessionId = selectedSessionId || sessions[0]?.id || null;

  // 2. Fetch tin nhắn trong session hiện tại
  const { data: messagesRes, isLoading: loadingMessages } = useQuery({
    queryKey: ['chatMessages', activeSessionId],
    queryFn: () => chatApi.getMessages(activeSessionId),
    enabled: !!activeSessionId
  });

  const messages = messagesRes?.data?.messages ?? EMPTY_LIST;
  const displayedMessages = useMemo(
    () => [...messages, ...(pendingUserMessage ? [pendingUserMessage] : [])],
    [messages, pendingUserMessage]
  );

  // Tự động scroll xuống cuối khi có tin nhắn mới hoặc đang suy nghĩ
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayedMessages, isTyping]);

  // 3. Mutation Tạo session mới
  const createSessionMutation = useMutation({
    mutationFn: () => chatApi.createSession({ title: 'Cuộc trò chuyện mới' }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['chatSessions'] });
      setSelectedSessionId(res.data.session.id);
      addToast({ message: 'Đã tạo cuộc trò chuyện.', type: 'success' });
    }
  });

  // 4. Mutation Gửi tin nhắn
  const sendMessageMutation = useMutation({
    mutationFn: ({ sessionId, content }) => chatApi.sendMessage(sessionId, content),
    onSuccess: (res, variables) => {
      queryClient.invalidateQueries({ queryKey: ['chatMessages', variables?.sessionId || activeSessionId] });
      queryClient.invalidateQueries({ queryKey: ['chatSessions'] });
    },
    onError: (err) => {
      addToast({
        message: err.message || 'Không thể gửi tin nhắn. Vui lòng thử lại.',
        type: 'error'
      });
    },
    onSettled: () => {
      setPendingUserMessage(null);
      setIsTyping(false);
    }
  });

  // 5. Mutation Xóa toàn bộ tin nhắn trong phiên
  const clearSessionMutation = useMutation({
    mutationFn: (sessionId) => chatApi.clearSession(sessionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chatMessages', activeSessionId] });
      addToast({ message: 'Đã xóa nội dung hội thoại.', type: 'info' });
    }
  });

  const handleSend = async (textToSend = null) => {
    const text = (textToSend || inputText).trim();
    if (!text || isTyping) return;

    // Ngay lập tức xóa ô nhập và đẩy tin nhắn vào khung chat để người dùng thấy đã gửi
    setInputText('');
    setPendingUserMessage({
      id: `temp-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString()
    });
    setIsTyping(true);

    try {
      let targetSessionId = activeSessionId;
      if (!targetSessionId) {
        // Tạo session mới rồi gửi
        const res = await chatApi.createSession({ title: text.substring(0, 30) });
        targetSessionId = res.data.session.id;
        setSelectedSessionId(targetSessionId);
        queryClient.invalidateQueries({ queryKey: ['chatSessions'] });
      }

      await sendMessageMutation.mutateAsync({ sessionId: targetSessionId, content: text });
    } catch {
      setPendingUserMessage(null);
      setIsTyping(false);
      setInputText(text); // Phục hồi lại câu người dùng vừa nhập nếu gửi thất bại
    }
  };

  return (
    <div
      className={`flex overflow-hidden rounded-control border border-border bg-surface ${
        isWidget ? 'h-[520px] w-full max-w-[420px]' : 'h-[calc(100vh-140px)] w-full'
      } ${className}`}
    >
      {/* Session Sidebar (chỉ hiển thị trên full view hoặc khi cần) */}
      {!isWidget && (
        <aside className="flex w-64 shrink-0 flex-col border-r border-border bg-surface">
          <div className="border-b border-border p-3">
            <Button
              variant="primary"
              size="md"
              icon={Plus}
              className="w-full font-semibold text-sm"
              onClick={() => createSessionMutation.mutate()}
              isLoading={createSessionMutation.isPending}
            >
              Cuộc trò chuyện mới
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {loadingSessions ? (
              <div className="space-y-2 p-2">
                <Skeleton className="h-8" />
                <Skeleton className="h-8" />
                <Skeleton className="h-8" />
              </div>
            ) : sessions.length === 0 ? (
              <p className="text-xs text-secondary text-center py-6">Chưa có phiên chat nào</p>
            ) : (
              sessions.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelectedSessionId(s.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-16 text-xs flex items-center gap-2 transition-colors ${
                    activeSessionId === s.id
                      ? 'bg-primary text-white font-medium'
                      : 'text-secondary hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{s.title || 'Phiên tư vấn'}</span>
                </button>
              ))
            )}
          </div>
        </aside>
      )}

      {/* Main Chat Conversation Container */}
      <div className="flex-1 flex flex-col min-w-0 bg-surface">
        {/* Chat Top Header */}
        <div className="h-14 px-4 border-b border-border flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Bot className="h-4 w-4 text-secondary" aria-hidden="true" />
            <div>
            <h3 className="text-sm font-medium text-primary">Pocketly</h3>
            <p className="text-xs text-secondary">Hỗ trợ về thu chi và ngân sách</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {activeSessionId && messages.length > 0 && (
              <button
                onClick={() => clearSessionMutation.mutate(activeSessionId)}
                className="rounded-md p-1.5 text-secondary transition-colors duration-150 hover:bg-danger/5 hover:text-danger"
                title="Xóa nội dung hội thoại"
                aria-label="Xóa nội dung hội thoại"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

            {isWidget && onClose && (
              <button
                onClick={onClose}
                className="rounded-md p-1.5 text-secondary transition-colors duration-150 hover:bg-sand/30 hover:text-primary"
                aria-label="Đóng cửa sổ chat"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Message Stream Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {loadingMessages ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-2/3" />
              <Skeleton className="h-16 w-3/4 ml-auto" />
              <Skeleton className="h-12 w-1/2" />
            </div>
          ) : displayedMessages.length === 0 ? (
            <div className="space-y-4 py-8 text-center">
              <Bot className="mx-auto h-6 w-6 text-secondary" aria-hidden="true" />
              <div className="space-y-1">
                <h4 className="text-sm font-medium text-primary">Bạn muốn xem nội dung nào?</h4>
                <p className="mx-auto max-w-xs text-xs text-secondary">
                  Hỏi về số dư, khoản chi hoặc ngân sách.
                </p>
              </div>

              {/* Suggested Questions Chips */}
              <div className="flex flex-wrap justify-center gap-2 pt-2 max-w-md mx-auto">
                {SUGGESTED_CHIPS.map((chip, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(chip)}
                    className="rounded-control border border-border px-3 py-1.5 text-left text-xs text-secondary transition-colors duration-150 hover:border-primary hover:text-primary"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            displayedMessages.map((m) => {
              const isUser = m.role === 'user';
              return (
                <div
                  key={m.id}
                  className={`flex items-start gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center text-secondary">
                      <Bot className="w-3.5 h-3.5" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] rounded-control px-4 py-2.5 text-xs sm:text-sm leading-relaxed ${
                      isUser
                        ? 'bg-primary text-white whitespace-pre-wrap'
                        : 'border border-border text-primary'
                    } [overflow-wrap:anywhere]`}
                  >
                    {isUser ? (
                      m.content
                    ) : (
                      <BotMessage content={m.content} />
                    )}
                  </div>
                </div>
              );
            })
          )}

          {/* Typing Indicator: Hiển thị ngay bên dưới tin nhắn vừa gửi */}
          {isTyping && (
            <div className="flex items-start justify-start gap-2.5">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center text-secondary">
                <Bot className="w-3.5 h-3.5" />
              </div>
              <div className="flex items-center gap-2 rounded-control border border-border px-4 py-2.5 text-xs text-secondary">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Đang trả lời</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="border-t border-border bg-surface p-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <Input
              type="text"
              placeholder="Nhập câu hỏi tài chính cho AI..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isTyping}
              containerClassName="min-w-0 flex-1"
              className="py-2.5"
              aria-label="Nhập câu hỏi"
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              icon={Send}
              disabled={!inputText.trim() || isTyping}
              className="rounded-control p-2.5"
              aria-label="Gửi tin nhắn"
            />
          </form>
        </div>
      </div>
    </div>
  );
};
