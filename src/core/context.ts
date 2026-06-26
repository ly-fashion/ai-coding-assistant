/**
 * 上下文管理模块
 * 管理对话历史，智能裁剪以适应上下文窗口
 */

import type { Message, LLMProvider } from "../llm/index.js";

/** 上下文管理器配置 */
export interface ContextManagerConfig {
  /** 最大历史消息数 */
  maxHistoryMessages: number;
  /** 最大上下文 token 数 */
  maxContextTokens: number;
  /** 系统提示词 */
  systemPrompt?: string;
}

/**
 * 上下文管理器
 * 维护对话历史，智能裁剪以适应 token 限制
 */
export class ContextManager {
  private messages: Message[] = [];
  private systemPrompt: string;
  private maxHistoryMessages: number;
  private maxContextTokens: number;
  private provider: LLMProvider;

  constructor(config: ContextManagerConfig, provider: LLMProvider) {
    this.maxHistoryMessages = config.maxHistoryMessages;
    this.maxContextTokens = config.maxContextTokens;
    this.systemPrompt = config.systemPrompt ?? "";
    this.provider = provider;
  }

  /** 获取所有消息（含系统提示词） */
  getMessages(): Message[] {
    const messages: Message[] = [];

    if (this.systemPrompt) {
      messages.push({
        role: "system",
        content: this.systemPrompt,
      });
    }

    messages.push(...this.messages);
    return messages;
  }

  /** 添加用户消息 */
  addUserMessage(content: string): void {
    this.messages.push({ role: "user", content });
    this.trim();
  }

  /** 添加助手消息 */
  addAssistantMessage(content: string): void {
    this.messages.push({ role: "assistant", content });
    this.trim();
  }

  /** 添加带工具调用的助手消息 */
  addAssistantToolCall(
    content: string,
    toolCalls: Array<{
      id: string;
      function: { name: string; arguments: string };
    }>
  ): void {
    this.messages.push({
      role: "assistant",
      content,
      tool_calls: toolCalls.map((tc) => ({
        id: tc.id,
        type: "function" as const,
        function: tc.function,
      })),
    });
    this.trim();
  }

  /** 添加工具结果消息 */
  addToolResult(toolCallId: string, content: string): void {
    this.messages.push({
      role: "tool",
      content,
      tool_call_id: toolCallId,
    });
    this.trim();
  }

  /** 获取消息数量 */
  getMessageCount(): number {
    return this.messages.length;
  }

  /** 估算当前上下文的 token 数 */
  estimateTokens(): number {
    const allMessages = this.getMessages();
    const text = allMessages.map((m) => m.content).join("\n");
    return this.provider.estimateTokens(text);
  }

  /** 清空历史 */
  clear(): void {
    this.messages = [];
  }

  /** 更新系统提示词 */
  setSystemPrompt(prompt: string): void {
    this.systemPrompt = prompt;
  }

  /**
   * 裁剪消息历史
   * 策略：
   * 1. 不超过 maxHistoryMessages
   * 2. 不超过 maxContextTokens（估算）
   * 3. 保留最近的消息，从最旧的非系统消息开始删除
   */
  private trim(): void {
    // 按消息数量裁剪
    while (this.messages.length > this.maxHistoryMessages) {
      this.messages.shift();
    }

    // 按 token 数量裁剪
    while (this.messages.length > 0 && this.estimateTokens() > this.maxContextTokens) {
      this.messages.shift();
    }
  }
}
