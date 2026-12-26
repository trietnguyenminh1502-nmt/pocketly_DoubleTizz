import React, { useState, useEffect, useId, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ArrowUp, History, Trash2, Plus, Loader2, X, MessageCircle, Bot } from 'lucide-react';
import { chatApi } from '@/api/chatNotificationUser';
import { Button, Modal, ConfirmDialog, Skeleton, useToast } from '@/components/ui';
import { cn } from '@/utils/cn';
import BotMessage from './BotMessage';
import { getFollowUpSuggestion } from './followUpSuggestion';

const suggestions = [
  'Tháng này mình còn bao nhiêu tiền?',
  'Mình chi nhiều nhất cho khoản nào?',
  'Ngân sách nào sắp hết?'
];
const dateFormat = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' });
const iconStyle = 'chat-icon-button grid size-10 shrink-0 place-items-center rounded-control disabled:opacity-40';

export const ChatInterface = ({ isWidget = false, onClose }) => {
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const stream = useRef(null);
  const composer = useRef(null);
  const suggestionId = useId();
  const [selectedId, setSelectedId] = useState();
  const [drafts, setDrafts] = useState({});
  const [showHistory, setShowHistory] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const sessionQuery = useQuery({
    queryKey: ['chatSessions'],
    queryFn: () => chatApi.listSessions()
  });
  const sessions = sessionQuery.data?.data?.sessions ?? [];
  const activeId = selectedId === undefined ? sessions[0]?.id : selectedId;
  const draftKey = activeId ?? 'new';
  const input = drafts[draftKey] || '';
  const setInput = (text) => {
    setDrafts((previous) => ({ ...previous, [draftKey]: text }));
  };
  const messageQuery = useQuery({
    queryKey: ['chatMessages', activeId],
    queryFn: () => chatApi.getMessages(activeId),
    enabled: !!activeId
  });
  const messages = messageQuery.data?.data?.messages ?? [];
  const refresh = (sessionId) => {
    queryClient.invalidateQueries({ queryKey: ['chatMessages', sessionId] });
    queryClient.invalidateQueries({ queryKey: ['chatSessions'] });
  };

  const send = useMutation({
    mutationFn: async (content) => {
      let sessionId = activeId;
      if (!sessionId) {
        const response = await chatApi.createSession({ title: Array.from(content).slice(0, 48).join('') });
        sessionId = response.data.session.id;
        queryClient.invalidateQueries({ queryKey: ['chatSessions'] });
      }
      setSelectedId(sessionId);
      await chatApi.sendMessage(sessionId, content);
      return sessionId;
    },
    onSuccess: refresh,
    onError: (error, content) => {
      setInput(content);
      addToast({ message: error.message || 'Chưa gửi được tin nhắn. Hãy thử lại.', type: 'error' });
    }
  });

  const clear = useMutation({
    mutationFn: (sessionId) => chatApi.clearSession(sessionId),
    onSuccess: (_, sessionId) => {
      refresh(sessionId);
      setConfirmClear(false);
      addToast({ message: 'Đã xóa nội dung hội thoại.', type: 'info' });
    },
    onError: () => addToast({ message: 'Chưa xóa được tin nhắn. Hãy thử lại.', type: 'error' })
  });
  const busy = send.isPending || clear.isPending;
  const loading = sessionQuery.isLoading || messageQuery.isLoading;
  const failed = sessionQuery.isError ? sessionQuery : messageQuery.isError ? messageQuery : null;
  const followUp = !input && !busy && !loading && !failed && !messageQuery.isFetching
    ? getFollowUpSuggestion(messages)
    : null;

  useEffect(() => {
    if (stream.current) stream.current.scrollTop = stream.current.scrollHeight;
  }, [activeId, messages.length, send.isPending, loading]);

  const selectSession = (sessionId) => {
    setSelectedId(sessionId);
    setShowHistory(false);
    composer.current?.focus();
  };

  const submit = (event) => {
    event.preventDefault();
    if (!input.trim() || busy || loading || failed) return;
    send.mutate(input.trim());
    setInput('');
    composer.current?.focus();
  };

  const acceptFollowUp = () => {
    if (!followUp) return;
    setInput(followUp);
    composer.current?.focus({ preventScroll: true });
  };

  const handleComposerKey = (event) => {
    if (event.nativeEvent.isComposing) return;
    if (followUp && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey &&
        (event.key === 'Tab' || event.key === 'ArrowRight')) {
      event.preventDefault();
      acceptFollowUp();
    } else if (event.key === 'Enter' && !event.shiftKey) {
      submit(event);
    }
  };

  const historyList = (
    <div className="space-y-1">
      {sessionQuery.isLoading && <Skeleton className="h-16" />}
      {!sessionQuery.isLoading && !sessions.length && (
        <p className="chat-meta p-3 text-sm">Chưa có cuộc trò chuyện nào.</p>
      )}
      {sessions.map((session) => (
        <button
          key={session.id}
          disabled={busy}
          aria-current={session.id === activeId ? 'true' : undefined}
          onClick={() => selectSession(session.id)}
          className="chat-session block w-full rounded-control px-3 py-3 text-left transition-colors"
        >
          <span className="line-clamp-2 break-words text-sm font-medium">
            {session.title?.replace(/�/g, '').trim() || 'Cuộc trò chuyện'}
          </span>
          <span className="chat-meta mt-1 block text-xs">
            {dateFormat.format(new Date(session.updatedAt))} · {session._count?.messages || 0} tin nhắn
          </span>
        </button>
      ))}
    </div>
  );
  const Heading = isWidget ? 'h2' : 'h1';
  const historyToggle = isWidget ? '' : 'lg:hidden';

  return (
    <div className="chat-layout flex h-full min-h-0">
      {!isWidget && (
        <aside className="chat-history hidden w-60 shrink-0 flex-col border-r lg:flex xl:w-72">
          <div className="p-4">
            <Button icon={Plus} className="w-full" disabled={busy} onClick={() => selectSession(null)}>
              Trò chuyện mới
            </Button>
          </div>
          <h2 className="chat-meta px-6 pb-2 pt-3 text-sm font-semibold">Lịch sử trò chuyện</h2>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">{historyList}</div>
        </aside>
      )}

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="chat-header flex min-h-14 shrink-0 items-center border-b px-2 sm:px-4">
          <button className={cn(iconStyle, historyToggle)} disabled={busy} onClick={() => setShowHistory(true)} aria-label="Lịch sử trò chuyện">
            <History size={19} />
          </button>
          <Heading className="mx-1 flex min-w-0 flex-1 items-center gap-2 text-base font-semibold sm:text-lg">
            <span className="chat-bot-mark grid size-7 shrink-0 place-items-center rounded-full" aria-hidden="true"><Bot size={16} /></span>
            <span className="truncate">Trợ lý tài chính</span>
          </Heading>
          <button className={cn(iconStyle, historyToggle)} disabled={busy} onClick={() => selectSession(null)} aria-label="Trò chuyện mới">
            <Plus size={20} />
          </button>
          {!!messages.length && (
            <button className={cn(iconStyle, 'hover:text-danger')} disabled={busy} onClick={() => setConfirmClear(true)}
              aria-label="Xóa nội dung trò chuyện" title="Xóa nội dung trò chuyện">
              <Trash2 size={17} />
            </button>
          )}
          {isWidget && <button className={iconStyle} onClick={onClose} aria-label="Đóng chat"><X size={20} /></button>}
        </header>

        <div ref={stream} role="log" aria-label="Tin nhắn" className="chat-stream min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6">
          <div className="mx-auto flex min-h-full max-w-[45rem] flex-col gap-6 py-5">
            {failed ? (
              <div className="m-auto text-center">
                <p className="chat-meta mb-3 text-sm">Không tải được cuộc trò chuyện.</p>
                <Button variant="outline" onClick={() => failed.refetch()}>Thử lại</Button>
              </div>
            ) : loading && !send.isPending ? (
              <Skeleton className="h-24 w-3/4" />
            ) : !messages.length && !send.isPending ? (
              <div className="m-auto w-full max-w-sm">
                <MessageCircle className="chat-bot-icon mb-4 size-8" aria-hidden="true" />
                <h2 className="mb-5 text-xl font-semibold">Bạn muốn xem lại khoản nào?</h2>
                {suggestions.map((question) => (
                  <button key={question} className="chat-suggestion block w-full border-t py-3 text-left text-sm hover:underline"
                    onClick={() => { setInput(question); composer.current?.focus(); }}>
                    {question}
                  </button>
                ))}
              </div>
            ) : messages.map((message) => {
              const mine = message.role === 'user';
              return (
                <article key={message.id} className={mine ? 'max-w-[90%] self-end' : 'w-full max-w-[68ch]'}>
                  <div className={cn('chat-meta mb-1.5 flex items-center gap-2 text-xs', mine && 'justify-end')}>
                    {!mine && <span className="chat-bot-mark grid size-5 place-items-center rounded-full" aria-hidden="true"><Bot size={12} /></span>}
                    <span className={cn('font-semibold', !mine && 'chat-bot-name')}>{mine ? 'Bạn' : 'Pocketly'}</span>
                    <time dateTime={message.createdAt} title={dateFormat.format(new Date(message.createdAt))}>
                      {timeFormat.format(new Date(message.createdAt))}
                    </time>
                  </div>
                  {mine ? (
                    <p className="chat-user-message whitespace-pre-wrap rounded-card rounded-tr-sm px-4 py-2.5 text-[15px] leading-relaxed [overflow-wrap:anywhere]">
                      {message.content}
                    </p>
                  ) : (
                    <div className="chat-bot-message rounded-card rounded-tl-sm px-4 py-3">
                      <BotMessage content={message.content} />
                    </div>
                  )}
                </article>
              );
            })}
            {send.isPending && (
              <>
                {messages.at(-1)?.content !== send.variables && (
                  <p className="chat-user-message max-w-[90%] self-end rounded-card rounded-tr-sm px-4 py-2.5 text-sm [overflow-wrap:anywhere]">{send.variables}</p>
                )}
                <p className="chat-meta flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" />Đang trả lời…</p>
              </>
            )}
          </div>
        </div>

        <div className="chat-footer flex shrink-0 items-end gap-2 px-3 pb-3 pt-2 sm:gap-4 sm:px-5 sm:pb-5">
          <div className="mx-auto flex min-w-0 max-w-[45rem] flex-1 flex-col gap-1.5">
            {followUp && (
              <p id={suggestionId} className="chat-meta flex items-start gap-2 px-2 text-xs leading-relaxed">
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <span className="chat-bot-name font-semibold">Gợi ý</span>{' '}{followUp}
                  <span className="sr-only"> Nhấn Tab hoặc phím mũi tên phải để chèn vào ô nhập.</span>
                </span>
                <kbd aria-hidden="true" className="chat-follow-up-key hidden shrink-0 rounded border px-1.5 sm:inline-block">Tab</kbd>
              </p>
            )}
            <form onSubmit={submit} className="chat-composer flex min-w-0 items-end gap-2 rounded-2xl border p-2">
              <textarea
                ref={composer} rows={1} maxLength={2000} aria-label="Tin nhắn của bạn"
                aria-describedby={followUp ? suggestionId : undefined}
                aria-keyshortcuts={followUp ? 'Tab ArrowRight' : undefined}
                placeholder="Hỏi về thu chi, số dư…" value={input} readOnly={busy}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleComposerKey}
                className="max-h-[min(8rem,24dvh)] min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 leading-6 [field-sizing:content]"
              />
              {followUp ? (
                <button key="follow-up" type="button" aria-label="Chèn câu gợi ý" title="Chèn câu gợi ý (Tab)" onClick={acceptFollowUp}
                  className="chat-follow-up-button grid size-10 shrink-0 place-items-center rounded-xl">
                  <ArrowRight size={21} aria-hidden="true" />
                </button>
              ) : (
                <button key="send" type="submit" aria-label="Gửi tin nhắn" disabled={!input.trim() || busy || loading || !!failed}
                  className="chat-send grid size-10 shrink-0 place-items-center rounded-xl">
                  <ArrowUp size={21} aria-hidden="true" />
                </button>
              )}
            </form>
          </div>
          {!isWidget && (
            <button
              type="button"
              className="chat-launcher mb-1"
              title="Về tin nhắn mới nhất"
              aria-label="Về tin nhắn mới nhất và nhập tin nhắn"
              onClick={() => {
                stream.current.scrollTop = stream.current.scrollHeight;
                composer.current.focus();
              }}
            >
              <Bot size={26} aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      <Modal isOpen={showHistory} onClose={() => setShowHistory(false)} title="Lịch sử trò chuyện" className="chat-history-dialog">
        {historyList}
      </Modal>
      <ConfirmDialog isOpen={confirmClear} onClose={() => setConfirmClear(false)}
        title="Xóa nội dung trò chuyện?" message="Tất cả tin nhắn trong cuộc trò chuyện này sẽ bị xóa và không thể khôi phục."
        confirmText="Xóa tin nhắn" isDanger isLoading={clear.isPending} onConfirm={() => clear.mutate(activeId)} />
    </div>
  );
};
