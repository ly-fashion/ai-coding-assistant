#!/usr/bin/env node
/**
 * AI Coding Assistant — CLI 入口
 * 交互式命令行界面
 */

import * as readline from "node:readline";
import { loadConfig, validateConfig } from "../config/index.js";
import { OpenAIProvider } from "../llm/openai.js";
import { Conversation } from "../core/conversation.js";
import { scanProject, formatProjectInfoForPrompt } from "../core/project-scanner.js";
import {
  ToolRegistry,
  ReadFileTool,
  WriteFileTool,
  ListDirectoryTool,
  ExecuteCommandTool,
  GrepTool,
  FindTool,
} from "../tools/index.js";
import {
  setColorEnabled,
  userPrompt,
  aiPrefix,
  toolCallStatus,
  toolResultStatus,
  errorMessage,
  warningMessage,
  infoMessage,
  successMessage,
  divider,
  helpMessage,
} from "../utils/logger.js";

const VERSION = "0.2.0";

/** 基础系统提示词 */
const BASE_SYSTEM_PROMPT = `You are an AI coding assistant. You help developers write, understand, and debug code.

You have access to the following tools:
- read_file: Read file contents
- write_file: Create or overwrite files
- list_directory: List directory contents
- execute_command: Run shell commands
- grep: Search for patterns in files
- find_files: Find files by name pattern

When helping the user:
1. Read the relevant files first to understand the codebase
2. Make minimal, focused changes
3. Verify your changes compile/work when possible
4. Explain what you did and why

Be concise and direct. Use tools when needed, don't just describe what to do.`;

/** 构建完整系统提示词（含项目信息） */
function buildSystemPrompt(): string {
  try {
    const projectInfo = scanProject(process.cwd());
    const projectContext = formatProjectInfoForPrompt(projectInfo);
    return `${BASE_SYSTEM_PROMPT}\n\n${projectContext}`;
  } catch {
    return BASE_SYSTEM_PROMPT;
  }
}

async function main(): Promise<void> {
  // 加载配置
  const config = loadConfig();

  // 设置颜色
  setColorEnabled(config.ui.colorOutput);

  // 验证配置
  const errors = validateConfig(config);
  if (errors.length > 0) {
    console.log(errorMessage("Configuration errors:"));
    errors.forEach((err) => console.log(`  - ${err}`));
    console.log();
    console.log(
      infoMessage(
        "Set your API key via .ai-assistant.yml or AI_API_KEY environment variable."
      )
    );
    process.exit(1);
  }

  // 初始化 LLM Provider
  const provider = new OpenAIProvider({
    apiKey: config.llm.apiKey,
    model: config.llm.model,
    baseUrl: config.llm.baseUrl,
  });

  // 初始化工具注册中心
  const toolRegistry = new ToolRegistry();
  toolRegistry.registerAll([
    new ReadFileTool(),
    new WriteFileTool(),
    new ListDirectoryTool(),
    new ExecuteCommandTool(config.tools.allowedCommands),
    new GrepTool(),
    new FindTool(),
  ]);

  // 扫描项目信息
  const systemPrompt = buildSystemPrompt();

  // 初始化对话引擎
  const conversation = new Conversation({
    appConfig: config,
    provider,
    toolRegistry,
    systemPrompt,
  });

  // 显示欢迎信息
  console.log();
  console.log(
    successMessage(`  AI Coding Assistant v${VERSION}`)
  );
  console.log(infoMessage(`  Model: ${config.llm.model}`));
  console.log(infoMessage(`  Tools: ${toolRegistry.size()} registered`));
  console.log(divider());
  console.log(infoMessage('  Type /help for commands, /quit to exit'));
  console.log();

  // 创建 readline 接口
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: userPrompt(),
  });

  let isProcessing = false;

  rl.prompt();

  rl.on("line", async (line: string) => {
    const input = line.trim();

    // 空输入
    if (!input) {
      rl.prompt();
      return;
    }

    // 处理命令
    if (input.startsWith("/")) {
      handleCommand(input, conversation, rl);
      return;
    }

    // 防止并发处理
    if (isProcessing) {
      console.log(warningMessage("Please wait for the current response to complete."));
      return;
    }

    isProcessing = true;

    try {
      // 打印 AI 前缀
      process.stdout.write(aiPrefix());

      // 发送消息并处理流式响应
      const stream = conversation.sendMessage(input, {
        onToken: (token: string) => {
          process.stdout.write(token);
        },
        onToolCall: (name: string, args: string) => {
          console.log();
          console.log(toolCallStatus(name, args));
        },
        onToolResult: (name: string, _result: string) => {
          console.log(toolResultStatus(name, true));
          process.stdout.write(aiPrefix());
        },
        onPermissionRequest: async (request) => {
          console.log();
          console.log(
            warningMessage(
              `⚠ Tool "${request.toolName}" requires permission to execute.`
            )
          );
          // 简化处理：写入和命令执行默认需要确认
          const needsConfirm =
            request.toolName === "write_file" ||
            request.toolName === "execute_command";
          if (needsConfirm) {
            return await askConfirmation(rl, `Allow ${request.toolName}?`);
          }
          return true;
        },
        onError: (err: Error) => {
          console.log();
          console.log(errorMessage(err.message));
        },
      });

      // 消费流
      for await (const _chunk of stream) {
        // onToken 回调已经处理了输出
      }

      console.log();
      console.log();
    } catch (err) {
      console.log();
      console.log(
        errorMessage(err instanceof Error ? err.message : String(err))
      );
      console.log();
    } finally {
      isProcessing = false;
      rl.prompt();
    }
  });

  // Ctrl+C 处理
  rl.on("SIGINT", () => {
    if (isProcessing) {
      conversation.abort();
      console.log();
      console.log(warningMessage("Response interrupted."));
      console.log();
      isProcessing = false;
      rl.prompt();
    } else {
      console.log();
      console.log(infoMessage("Goodbye!"));
      process.exit(0);
    }
  });

  // Ctrl+D 处理
  rl.on("close", () => {
    console.log();
    console.log(infoMessage("Goodbye!"));
    process.exit(0);
  });
}

/** 处理斜杠命令 */
function handleCommand(
  input: string,
  conversation: Conversation,
  rl: readline.Interface
): void {
  const command = input.split(" ")[0].toLowerCase();

  switch (command) {
    case "/help":
      console.log(helpMessage());
      break;

    case "/clear":
      conversation.clearHistory();
      console.log(successMessage("Conversation history cleared."));
      console.log();
      break;

    case "/quit":
    case "/exit":
      console.log(infoMessage("Goodbye!"));
      process.exit(0);

    case "/config": {
      const config = loadConfig();
      console.log();
      console.log(infoMessage("Current Configuration:"));
      console.log(`  Provider: ${config.llm.provider}`);
      console.log(`  Model: ${config.llm.model}`);
      console.log(`  Temperature: ${config.llm.temperature}`);
      console.log(`  Max Tokens: ${config.llm.maxTokens}`);
      console.log(`  Max History: ${config.context.maxHistoryMessages}`);
      console.log();
      break;
    }

    default:
      console.log(warningMessage(`Unknown command: ${command}`));
      console.log(infoMessage("Type /help for available commands."));
      console.log();
      break;
  }

  rl.prompt();
}

// 入口
main().catch((err) => {
  console.error(errorMessage("Fatal error:"), err);
  process.exit(1);
});
