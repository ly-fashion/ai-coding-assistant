/**
 * 日志和终端输出工具
 * 提供彩色输出和格式化
 */

/** ANSI 颜色码 */
const colors = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  gray: "\x1b[90m",
  white: "\x1b[37m",
} as const;

/** 是否启用颜色 */
let colorEnabled = true;

/** 设置颜色开关 */
export function setColorEnabled(enabled: boolean): void {
  colorEnabled = enabled;
}

/** 带颜色的文本 */
function c(color: keyof typeof colors, text: string): string {
  if (!colorEnabled) return text;
  return `${colors[color]}${text}${colors.reset}`;
}

/** 用户输入提示符 */
export function userPrompt(): string {
  return c("cyan", "You: ");
}

/** AI 输出前缀 */
export function aiPrefix(): string {
  return c("green", "AI: ");
}

/** 工具调用状态 */
export function toolCallStatus(name: string, args: string): string {
  const argsPreview =
    args.length > 80 ? args.slice(0, 80) + "..." : args;
  return c("yellow", `⚡ Calling tool: ${name}(${argsPreview})`);
}

/** 工具结果状态 */
export function toolResultStatus(name: string, success: boolean): string {
  const icon = success ? c("green", "✓") : c("red", "✗");
  return c("gray", `  ${icon} Tool ${name} completed`);
}

/** 错误消息 */
export function errorMessage(text: string): string {
  return c("red", `Error: ${text}`);
}

/** 警告消息 */
export function warningMessage(text: string): string {
  return c("yellow", `Warning: ${text}`);
}

/** 信息消息 */
export function infoMessage(text: string): string {
  return c("blue", text);
}

/** 成功消息 */
export function successMessage(text: string): string {
  return c("green", text);
}

/** Token 使用量显示 */
export function tokenUsage(prompt: number, completion: number): string {
  return c("gray", `  [${prompt} → ${completion} tokens]`);
}

/** 分隔线 */
export function divider(): string {
  return c("gray", "─".repeat(60));
}

/** 帮助信息 */
export function helpMessage(): string {
  return [
    "",
    c("bold", "Available Commands:"),
    `  ${c("cyan", "/clear")}     - Clear conversation history`,
    `  ${c("cyan", "/help")}      - Show this help message`,
    `  ${c("cyan", "/quit")}      - Exit the program`,
    `  ${c("cyan", "/config")}    - Show current configuration`,
    "",
    c("bold", "Tips:"),
    `  ${c("dim", "- Press Ctrl+C to interrupt AI response")}`,
    `  ${c("dim", "- Press Ctrl+D or type /quit to exit")}`,
    `  ${c("dim", "- AI can read/write files and execute commands")}`,
    "",
  ].join("\n");
}
