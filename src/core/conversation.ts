/**
 * 对话引擎
 * 管理多轮对话，协调 LLM、上下文和工具系统
 */

import type {
  LLMProvider,
  Message,
  ChatChunk,
  ChatOptions,
  ToolDefinition,
} from "../llm/index.js";
import type { AppConfig } from "../config/index.js";
import { ContextManager } from "./context.js";
import type { ToolRegistry } from "../tools/registry.js";
import { PermissionManager } from "./permissions.js";
import type { ToolPermissionRequest } from "./permissions.js";

/** 对话引擎配置 */
export interface ConversationConfig {
  /** 应用配置 */
  appConfig: AppConfig;
  /** LLM 提供商 */
  provider: LLMProvider;
  /** 工具注册中心（可选） */
  toolRegistry?: ToolRegistry;
  /** 系统提示词 */
  systemPrompt?: string;
}

/** 对话事件回调 */
export interface ConversationEvents {
  /** 流式文本输出 */
  onToken?: (token: string) => void;
  /** 工具调用开始 */
  onToolCall?: (name: string, args: string) => void;
  /** 工具执行结果 */
  onToolResult?: (name: string, result: string) => void;
  /** 权限确认请求 */
  onPermissionRequest?: (
    request: ToolPermissionRequest
  ) => Promise<boolean>;
  /** 错误 */
  onError?: (error: Error) => void;
}

/**
 * 对话引擎
 * 协调 LLM 调用、上下文管理和工具执行
 */
export class Conversation {
  private provider: LLMProvider;
  private context: ContextManager;
  private toolRegistry?: ToolRegistry;
  private permissionManager: PermissionManager;
  private appConfig: AppConfig;
  private aborted = false;

  constructor(config: ConversationConfig) {
    this.provider = config.provider;
    this.appConfig = config.appConfig;
    this.toolRegistry = config.toolRegistry;
    this.permissionManager = new PermissionManager();

    this.context = new ContextManager(
      {
        maxHistoryMessages: config.appConfig.context.maxHistoryMessages,
        maxContextTokens: config.appConfig.context.maxContextTokens,
        systemPrompt: config.systemPrompt,
      },
      config.provider
    );
  }

  /** 获取权限管理器 */
  getPermissionManager(): PermissionManager {
    return this.permissionManager;
  }

  /**
   * 发送消息并获取流式响应
   * 自动处理工具调用循环
   */
  async *sendMessage(
    userMessage: string,
    events?: ConversationEvents
  ): AsyncIterable<ChatChunk> {
    this.aborted = false;
    this.context.addUserMessage(userMessage);

    // 工具调用循环（最多 10 轮）
    for (let round = 0; round < 10; round++) {
      if (this.aborted) break;

      const options = this.buildChatOptions();
      const messages = this.context.getMessages();

      let fullContent = "";
      const toolCalls: Array<{
        id: string;
        name: string;
        arguments: string;
      }> = [];

      const stream = this.provider.chat(messages, options);

      for await (const chunk of stream) {
        if (this.aborted) break;

        // 收集文本内容
        if (chunk.content) {
          fullContent += chunk.content;
          events?.onToken?.(chunk.content);
          yield chunk;
        }

        // 收集工具调用
        if (chunk.tool_calls) {
          for (const delta of chunk.tool_calls) {
            const existing = toolCalls[delta.index];
            if (existing) {
              if (delta.id) existing.id = delta.id;
              if (delta.function?.name) existing.name = delta.function.name;
              if (delta.function?.arguments)
                existing.arguments += delta.function.arguments;
            } else {
              toolCalls[delta.index] = {
                id: delta.id ?? "",
                name: delta.function?.name ?? "",
                arguments: delta.function?.arguments ?? "",
              };
            }
          }
        }
      }

      // 如果没有工具调用，对话结束
      if (toolCalls.length === 0) {
        this.context.addAssistantMessage(fullContent);
        return;
      }

      // 有工具调用，执行工具
      this.context.addAssistantToolCall(
        fullContent,
        toolCalls.map((tc) => ({
          id: tc.id,
          function: { name: tc.name, arguments: tc.arguments },
        }))
      );

      for (const toolCall of toolCalls) {
        if (this.aborted) break;

        events?.onToolCall?.(toolCall.name, toolCall.arguments);

        // 检查权限
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(toolCall.arguments);
        } catch {
          args = {};
        }

        const permission = this.permissionManager.checkPermission({
          toolName: toolCall.name,
          params: args,
        });

        let result: string;

        if (!permission.allowed) {
          result = `Error: Tool "${toolCall.name}" is not allowed. ${permission.reason}`;
        } else if (permission.needsConfirmation && events?.onPermissionRequest) {
          const confirmed = await events.onPermissionRequest({
            toolName: toolCall.name,
            params: args,
          });
          if (confirmed) {
            this.permissionManager.allowTool(toolCall.name);
            result = await this.executeToolCall(toolCall.name, toolCall.arguments);
          } else {
            result = `Tool "${toolCall.name}" was denied by user.`;
          }
        } else {
          result = await this.executeToolCall(toolCall.name, toolCall.arguments);
        }

        events?.onToolResult?.(toolCall.name, result);
        this.context.addToolResult(toolCall.id, result);
      }

      // yield 一个 done chunk 来表示本轮结束
      yield { done: true };
    }
  }

  /** 终止当前对话 */
  abort(): void {
    this.aborted = true;
  }

  /** 清空对话历史 */
  clearHistory(): void {
    this.context.clear();
  }

  /** 获取消息数量 */
  getMessageCount(): number {
    return this.context.getMessageCount();
  }

  /** 构建聊天选项 */
  private buildChatOptions(): ChatOptions {
    const options: ChatOptions = {
      temperature: this.appConfig.llm.temperature,
      maxTokens: this.appConfig.llm.maxTokens,
    };

    // 如果有工具注册中心，添加工具定义
    if (this.toolRegistry) {
      const tools = this.toolRegistry.getToolDefinitions();
      if (tools.length > 0) {
        options.tools = tools;
      }
    }

    return options;
  }

  /** 执行工具调用 */
  private async executeToolCall(
    name: string,
    argsJson: string
  ): Promise<string> {
    if (!this.toolRegistry) {
      return `Error: No tool registry configured. Cannot execute tool "${name}".`;
    }

    const tool = this.toolRegistry.getTool(name);
    if (!tool) {
      return `Error: Unknown tool "${name}".`;
    }

    try {
      const args = JSON.parse(argsJson);
      const result = await tool.execute(args, {
        cwd: process.cwd(),
      });
      return result;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : String(err);
      return `Error executing tool "${name}": ${message}`;
    }
  }
}
