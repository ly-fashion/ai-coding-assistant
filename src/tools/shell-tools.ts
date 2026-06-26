/**
 * Shell 命令执行工具
 * 提供安全的命令执行能力
 */

import { execSync } from "node:child_process";
import type { Tool, ToolContext } from "./registry.js";

/** Shell 命令执行工具 */
export class ExecuteCommandTool implements Tool {
  readonly name = "execute_command";
  readonly description =
    "Execute a shell command and return its output. Use this to run build commands, tests, git commands, etc.";
  readonly parameters = {
    type: "object",
    properties: {
      command: {
        type: "string",
        description: "The shell command to execute",
      },
      timeout: {
        type: "number",
        description:
          "Timeout in milliseconds (default: 30000, max: 120000)",
      },
    },
    required: ["command"],
  };

  private allowedCommands: string[];

  constructor(allowedCommands: string[] = []) {
    this.allowedCommands = allowedCommands;
  }

  async execute(params: Record<string, unknown>, context: ToolContext): Promise<string> {
    const command = params.command as string;
    const timeout = Math.min(
      (params.timeout as number) ?? 30000,
      120000
    );

    // 安全检查
    if (this.allowedCommands.length > 0) {
      const isAllowed = this.allowedCommands.some((cmd) =>
        command.trim().startsWith(cmd)
      );
      if (!isAllowed) {
        return `Error: Command not allowed. Allowed commands: ${this.allowedCommands.join(", ")}`;
      }
    }

    try {
      const output = execSync(command, {
        cwd: context.cwd,
        timeout,
        encoding: "utf-8",
        maxBuffer: 1024 * 1024, // 1MB
        stdio: ["pipe", "pipe", "pipe"],
      });
      return output || "(no output)";
    } catch (err: unknown) {
      const execErr = err as {
        status?: number;
        stderr?: string;
        stdout?: string;
        message?: string;
      };
      const parts: string[] = [];
      if (execErr.status !== undefined) {
        parts.push(`Exit code: ${execErr.status}`);
      }
      if (execErr.stderr) {
        parts.push(`stderr:\n${execErr.stderr}`);
      }
      if (execErr.stdout) {
        parts.push(`stdout:\n${execErr.stdout}`);
      }
      if (parts.length === 0) {
        parts.push(execErr.message ?? "Unknown error");
      }
      return `Command failed:\n${parts.join("\n")}`;
    }
  }
}
