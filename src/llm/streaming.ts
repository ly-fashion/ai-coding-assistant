/**
 * 流式响应处理工具
 * 将 SSE 流解析为 ChatChunk
 */

import type { ChatChunk, ToolCallDelta } from "./provider.js";

/** SSE 事件 */
interface SSEEvent {
  data: string;
}

/**
 * 解析 SSE 流为 ChatChunk 异步迭代器
 */
export async function* parseSSEStream(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  decoder: TextDecoder
): AsyncIterable<ChatChunk> {
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    // 保留最后一个可能不完整的行
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith(":")) continue;

      if (trimmed.startsWith("data: ")) {
        const data = trimmed.slice(6);
        if (data === "[DONE]") {
          return;
        }

        try {
          const chunk = parseOpenAIChunk(JSON.parse(data));
          if (chunk) yield chunk;
        } catch {
          // 忽略解析错误
        }
      }
    }
  }
}

/**
 * 将 OpenAI 格式的 chunk 转换为我们的 ChatChunk
 */
function parseOpenAIChunk(data: Record<string, unknown>): ChatChunk | null {
  const choices = data.choices as Array<Record<string, unknown>> | undefined;
  if (!choices?.length) return null;

  const choice = choices[0];
  const delta = choice.delta as Record<string, unknown> | undefined;
  if (!delta) return null;

  const chunk: ChatChunk = {
    done: choice.finish_reason !== null && choice.finish_reason !== undefined,
  };

  if (typeof delta.content === "string" && delta.content) {
    chunk.content = delta.content;
  }

  if (Array.isArray(delta.tool_calls)) {
    chunk.tool_calls = delta.tool_calls as ToolCallDelta[];
  }

  // 提取 usage（如果有）
  if (data.usage) {
    const usage = data.usage as Record<string, number>;
    chunk.usage = {
      promptTokens: usage.prompt_tokens ?? 0,
      completionTokens: usage.completion_tokens ?? 0,
      totalTokens: usage.total_tokens ?? 0,
    };
  }

  return chunk;
}

/**
 * 从流中收集完整的文本响应
 */
export async function collectStreamText(
  stream: AsyncIterable<ChatChunk>
): Promise<string> {
  let text = "";
  for await (const chunk of stream) {
    if (chunk.content) {
      text += chunk.content;
    }
  }
  return text;
}

/**
 * 从流中收集完整的工具调用
 */
export async function collectToolCalls(
  stream: AsyncIterable<ChatChunk>
): Promise<Array<{ id: string; name: string; arguments: string }>> {
  const toolCalls: Map<
    number,
    { id: string; name: string; arguments: string }
  > = new Map();

  for await (const chunk of stream) {
    if (!chunk.tool_calls) continue;

    for (const delta of chunk.tool_calls) {
      const existing = toolCalls.get(delta.index);
      if (existing) {
        if (delta.id) existing.id = delta.id;
        if (delta.function?.name) existing.name = delta.function.name;
        if (delta.function?.arguments)
          existing.arguments += delta.function.arguments;
      } else {
        toolCalls.set(delta.index, {
          id: delta.id ?? "",
          name: delta.function?.name ?? "",
          arguments: delta.function?.arguments ?? "",
        });
      }
    }
  }

  return Array.from(toolCalls.values());
}
