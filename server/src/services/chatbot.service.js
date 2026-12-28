import dotenv from 'dotenv';
import { prisma } from '../config/prisma.js';
import { config } from '../config/index.js';
import { ChatContextBuilder } from './chatContext.service.js';
import { isEnglishQuestion, missingInformation, replyGuidelines } from './chatReplyText.js';
import { lookupFinancialData, renderFinancialReply } from './chatData.service.js';
import { rememberSuggestionContext } from './chatSuggestion.service.js';
import { GeminiProvider, GroqProvider } from './providers/index.js';

async function askProviders(messages, instruction, options) {
  const providers = [
    { name: 'Gemini', provider: GeminiProvider },
    { name: 'Groq', provider: GroqProvider }
  ];
  if (config.aiProvider.toLowerCase().trim() === 'groq') providers.reverse();
  for (const { name, provider } of providers) {
    try {
      const reply = await provider.generateReply(messages, instruction, options);
      if (reply?.trim()) return { reply, name };
    } catch (error) {
      console.warn(`[Chat] ${name} unavailable (${error.status || error.code || 'provider error'})`);
    }
  }
  return null;
}

async function predictFilters(input, instruction) {
  const response = await askProviders([{ role: 'user', content: input }], instruction, { temperature: 0, maxWaitMs: 5000 });
  return response?.reply;
}

export class ChatbotService {
  /**
   * Lấy danh sách phiên chat của user
   */
  static async listSessions(userId) {
    const sessions = await prisma.chatSession.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: { select: { messages: true } }
      }
    });
    return sessions;
  }

  /**
   * Tạo phiên chat mới
   */
  static async createSession(userId, title) {
    const session = await prisma.chatSession.create({
      data: {
        userId,
        title: title || 'Phiên tư vấn mới'
      }
    });
    return session;
  }

  /**
   * Lấy lịch sử tin nhắn của một phiên
   */
  static async getSessionMessages(userId, sessionId) {
    const session = await prisma.chatSession.findFirst({
      where: { id: sessionId, userId }
    });

    if (!session) {
      const err = new Error('Phiên trò chuyện không tồn tại');
      err.statusCode = 404;
      throw err;
    }

    const messages = await prisma.chatMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' }
    });

    return { session, messages };
  }

  /**
   * Xóa toàn bộ tin nhắn trong một phiên (Clear session)
   */
  static async clearSession(userId, sessionId) {
    const session = await prisma.chatSession.findFirst({
      where: { id: sessionId, userId }
    });

    if (!session) {
      const err = new Error('Phiên trò chuyện không tồn tại');
      err.statusCode = 404;
      throw err;
    }

    await prisma.chatMessage.deleteMany({
      where: { sessionId }
    });

    return true;
  }

  /**
   * Xóa một phiên chat
   */
  static async deleteSession(userId, sessionId) {
    const session = await prisma.chatSession.findFirst({
      where: { id: sessionId, userId }
    });

    if (!session) {
      const err = new Error('Phiên trò chuyện không tồn tại');
      err.statusCode = 404;
      throw err;
    }

    await prisma.chatSession.delete({
      where: { id: sessionId, userId }
    });

    return true;
  }

  /**
   * Gửi tin nhắn và nhận câu trả lời tư vấn tài chính từ AI Providers hoặc Rule-based Fallback
   */
  static async sendMessage(userId, sessionId, content) {
    dotenv.config();

    // 1. Kiểm tra session thuộc về user
    const session = await prisma.chatSession.findFirst({
      where: { id: sessionId, userId }
    });

    if (!session) {
      const err = new Error('Phiên trò chuyện không tồn tại');
      err.statusCode = 404;
      throw err;
    }

    // 2. Lưu tin nhắn người dùng vào cơ sở dữ liệu
    const userMessage = await prisma.chatMessage.create({
      data: {
        sessionId,
        role: 'user',
        content: content.trim()
      }
    });

    // Cập nhật tiêu đề phiên chat nếu là tin nhắn đầu tiên
    const messageCount = await prisma.chatMessage.count({ where: { sessionId } });
    if (messageCount === 1) {
      const summaryTitle = content.length > 30 ? content.substring(0, 30) + '...' : content;
      await prisma.chatSession.update({
        where: { id: sessionId },
        data: { title: summaryTitle }
      });
    }

    // Không dùng câu trả lời cũ của AI làm nguồn số liệu cho lượt tra cứu mới.
    const recentDbMessages = await prisma.chatMessage.findMany({
      where: { sessionId, role: 'user', id: { not: userMessage.id } },
      take: 20,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }]
    });
    const previous = recentDbMessages.reverse().map(msg => msg.content);
    const lookup = await lookupFinancialData(userId, content, previous, predictFilters);
    const response = lookup && !lookup.instruction
      ? { assistantReply: lookup.facts, answeredBy: 'Database' }
      : await this.generateReply(userId, content, lookup);

    const assistantMessage = await prisma.chatMessage.create({
      data: {
        sessionId, role: 'assistant', content: response.assistantReply,
        transactionLinks: lookup?.transactionLinks?.length ? lookup.transactionLinks : undefined,
        transactionDraft: lookup?.transactionDraft ?? undefined
      }
    });
    rememberSuggestionContext(assistantMessage.id, lookup?.suggestionContext);
    await prisma.chatSession.update({
      where: { id: sessionId },
      data: { updatedAt: new Date() }
    });
    return { userMessage, assistantMessage, answeredBy: response.answeredBy };
  }

  static async generateReply(userId, content, lookup) {
    const systemInstruction = lookup?.instruction || `
${replyGuidelines}
Hỗ trợ quản lý tài chính cá nhân trong Pocketly. Hồ sơ dưới đây chỉ mô tả thu chi tháng này, số dư, ngân sách và mục tiêu hiện tại. Không dùng hồ sơ để khẳng định thông tin về giao dịch riêng lẻ, kỳ khác hoặc tài khoản bên ngoài Pocketly.
${await ChatContextBuilder.buildFinancialContext(userId)}
`.trim();

    const messages = [{ role: 'user', content: content.trim() }];
    const generated = await askProviders(messages, systemInstruction, { temperature: 0.25, maxWaitMs: 7500 });
    if (generated) {
      if (!lookup) return { assistantReply: generated.reply, answeredBy: generated.name };
      const { assistantReply, usedInsight } = renderFinancialReply(lookup, generated.reply);
      return { assistantReply, answeredBy: usedInsight ? generated.name : 'Database' };
    }

    return {
      assistantReply: lookup
        ? renderFinancialReply(lookup).assistantReply
        : missingInformation(isEnglishQuestion(content)),
      answeredBy: 'Rule-based fallback'
    };
  }
}
