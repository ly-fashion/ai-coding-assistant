/**
 * 工具注册中心
 * 管理所有可用工具，提供注册和查找功能
 */

import type { ToolDefinition } from "../llm/index.js";

/** 工具执行上下文 */
export interface ToolContext {
  /** 当前工作目录 */
  cwd: string;
}

/** 工具执行结果 */
export interface ToolResult {
  /** 输出内容 */
  output: string;
  /** 是否为错误 */
  isError?: boolean;
}

/** 工具接口 */
export interface Tool {
  /** 工具名称 */
  readonly name: string;
  /** 工具描述 */
  readonly description: string;
  /** 参数 JSON Schema */
  readonly parameters: Record<string, unknown>;
  /** 执行工具 */
  execute(
    params: Record<string, unknown>,
    context: ToolContext
  ): Promise<string>;
}

/**
 * 工具注册中心
 */
export class ToolRegistry {
  private tools = new Map<string, Tool>();

  /** 注册工具 */
  register(tool: Tool): void {
    this.tools.set(tool.name, tool);
  }

  /** 批量注册工具 */
  registerAll(tools: Tool[]): void {
    for (const tool of tools) {
      this.register(tool);
    }
  }

  /** 获取工具 */
  getTool(name: string): Tool | undefined {
    return this.tools.get(name);
  }

  /** 获取所有工具 */
  getTools(): Tool[] {
    return Array.from(this.tools.values());
  }

  /** 获取工具定义（给 LLM 看的） */
  getToolDefinitions(): ToolDefinition[] {
    return Array.from(this.tools.values()).map((tool) => ({
      type: "function" as const,
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters,
      },
    }));
  }

  /** 检查工具是否存在 */
  hasTool(name: string): boolean {
    return this.tools.has(name);
  }

  /** 获取已注册工具数量 */
  size(): number {
    return this.tools.size;
  }
}
