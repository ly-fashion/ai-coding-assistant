/**
 * LLM Provider 抽象接口
 * 所有 LLM 提供商都需要实现此接口
 */

/** 对话消息 */
export interface Message {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_call_id?: string;
  tool_calls?: ToolCall[];
}

/** 工具调用 */
export interface ToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

/** 流式响应块 */
export interface ChatChunk {
  /** 增量文本内容 */
  content?: string;
  /** 工具调用增量 */
  tool_calls?: ToolCallDelta[];
  /** 是否为最后一个块 */
  done: boolean;
  /** 使用量统计（仅在 done=true 时出现） */
  usage?: TokenUsage;
}

/** 工具调用增量 */
export interface ToolCallDelta {
  index: number;
  id?: string;
  function?: {
    name?: string;
    arguments?: string;
  };
}

/** Token 使用量 */
export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

/** 聊天选项 */
export interface ChatOptions {
  /** 温度 (0-2) */
  temperature?: number;
  /** 最大输出 token */
  maxTokens?: number;
  /** 可用工具列表 */
  tools?: ToolDefinition[];
  /** 停止序列 */
  stop?: string[];
}

/** 工具定义（给 LLM 看的） */
export interface ToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

/** LLM Provider 接口 */
export interface LLMProvider {
  /** 提供商名称 */
  readonly name: string;

  /** 发送对话请求，返回流式响应 */
  chat(messages: Message[], options?: ChatOptions): AsyncIterable<ChatChunk>;

  /** 估算 token 数量（近似） */
  estimateTokens(text: string): number;
}
