import { describe, it, expect } from "vitest";
import { ContextManager } from "./context.js";
import type { LLMProvider, ChatChunk, ChatOptions, Message } from "../llm/index.js";

/** Mock LLM Provider */
function createMockProvider(): LLMProvider {
  return {
    name: "mock",
    async *chat(): AsyncIterable<ChatChunk> {
      yield { done: true };
    },
    estimateTokens(text: string): number {
      return Math.ceil(text.length / 4);
    },
  };
}

describe("ContextManager", () => {
  it("getMessages: 返回空历史时只有系统提示词", () => {
    const ctx = new ContextManager(
      { maxHistoryMessages: 10, maxContextTokens: 1000, systemPrompt: "You are helpful." },
      createMockProvider()
    );
    const messages = ctx.getMessages();
    expect(messages).toHaveLength(1);
    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toBe("You are helpful.");
  });

  it("getMessages: 无系统提示词时返回空", () => {
    const ctx = new ContextManager(
      { maxHistoryMessages: 10, maxContextTokens: 1000 },
      createMockProvider()
    );
    expect(ctx.getMessages()).toHaveLength(0);
  });

  it("addUserMessage / addAssistantMessage: 正确添加消息", () => {
    const ctx = new ContextManager(
      { maxHistoryMessages: 10, maxContextTokens: 1000 },
      createMockProvider()
    );
    ctx.addUserMessage("hello");
    ctx.addAssistantMessage("hi there");

    const messages = ctx.getMessages();
    expect(messages).toHaveLength(2);
    expect(messages[0]).toEqual({ role: "user", content: "hello" });
    expect(messages[1]).toEqual({ role: "assistant", content: "hi there" });
  });

  it("trim: 超过 maxHistoryMessages 时裁剪旧消息", () => {
    const ctx = new ContextManager(
      { maxHistoryMessages: 3, maxContextTokens: 10000 },
      createMockProvider()
    );

    ctx.addUserMessage("msg1");
    ctx.addAssistantMessage("reply1");
    ctx.addUserMessage("msg2");
    ctx.addAssistantMessage("reply2");
    ctx.addUserMessage("msg3");

    const messages = ctx.getMessages();
    expect(messages).toHaveLength(3);
    expect(messages[0].content).toBe("msg2");
  });

  it("trim: 超过 maxContextTokens 时裁剪", () => {
    // 每个 token 约 4 字符，10 token = 40 字符
    const ctx = new ContextManager(
      { maxHistoryMessages: 100, maxContextTokens: 10 },
      createMockProvider()
    );

    ctx.addUserMessage("a".repeat(20));
    ctx.addAssistantMessage("b".repeat(20));
    ctx.addUserMessage("c".repeat(20));

    // 应该裁剪到 token 数在限制内
    const tokens = ctx.estimateTokens();
    expect(tokens).toBeLessThanOrEqual(10);
  });

  it("clear: 清空所有消息", () => {
    const ctx = new ContextManager(
      { maxHistoryMessages: 10, maxContextTokens: 1000 },
      createMockProvider()
    );
    ctx.addUserMessage("hello");
    ctx.addAssistantMessage("hi");
    ctx.clear();
    expect(ctx.getMessages()).toHaveLength(0);
  });

  it("setSystemPrompt: 更新系统提示词", () => {
    const ctx = new ContextManager(
      { maxHistoryMessages: 10, maxContextTokens: 1000 },
      createMockProvider()
    );
    ctx.setSystemPrompt("New prompt");
    const messages = ctx.getMessages();
    expect(messages[0].content).toBe("New prompt");
  });

  it("addToolResult: 添加工具结果消息", () => {
    const ctx = new ContextManager(
      { maxHistoryMessages: 10, maxContextTokens: 1000 },
      createMockProvider()
    );
    ctx.addToolResult("call-1", "tool output");
    const messages = ctx.getMessages();
    expect(messages).toHaveLength(1);
    expect(messages[0].role).toBe("tool");
    expect(messages[0].tool_call_id).toBe("call-1");
    expect(messages[0].content).toBe("tool output");
  });
});
