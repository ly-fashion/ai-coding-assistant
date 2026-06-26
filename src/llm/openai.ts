/**
 * OpenAI 兼容 API Provider
 * 支持 OpenAI、DeepSeek、本地模型等所有 OpenAI 兼容接口
 */

import type {
  LLMProvider,
  Message,
  ChatChunk,
  ChatOptions,
} from "./provider.js";
import { parseSSEStream } from "./streaming.js";

/** OpenAI Provider 配置 */
export interface OpenAIProviderConfig {
  /** API Key */
  apiKey: string;
  /** 模型名称 */
  model?: string;
  /** API 基础地址 */
  baseUrl?: string;
}

export class OpenAIProvider implements LLMProvider {
  readonly name = "openai";

  private apiKey: string;
  private model: string;
  private baseUrl: string;

  constructor(config: OpenAIProviderConfig) {
    this.apiKey = config.apiKey;
    this.model = config.model ?? "gpt-4o";
    this.baseUrl = (config.baseUrl ?? "https://api.openai.com/v1").replace(
      /\/$/,
      ""
    );
  }

  async *chat(
    messages: Message[],
    options?: ChatOptions
  ): AsyncIterable<ChatChunk> {
    const body: Record<string, unknown> = {
      model: this.model,
      messages,
      stream: true,
      stream_options: { include_usage: true },
    };

    if (options?.temperature !== undefined) {
      body.temperature = options.temperature;
    }
    if (options?.maxTokens !== undefined) {
      body.max_tokens = options.maxTokens;
    }
    if (options?.tools?.length) {
      body.tools = options.tools;
    }
    if (options?.stop?.length) {
      body.stop = options.stop;
    }

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "unknown error");
      throw new LLMError(
        `OpenAI API error: ${response.status} ${errorText}`,
        response.status
      );
    }

    if (!response.body) {
      throw new LLMError("Response body is null", 0);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    try {
      yield* parseSSEStream(reader, decoder);
    } finally {
      reader.releaseLock();
    }
  }

  estimateTokens(text: string): number {
    // 粗略估算：英文 ~4 chars/token，中文 ~2 chars/token
    const cjkCount = (text.match(/[一-鿿㐀-䶿]/g) ?? [])
      .length;
    const otherCount = text.length - cjkCount;
    return Math.ceil(cjkCount / 2 + otherCount / 4);
  }
}

/** LLM 错误类 */
export class LLMError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = "LLMError";
  }
}
