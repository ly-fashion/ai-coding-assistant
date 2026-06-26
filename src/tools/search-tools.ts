/**
 * 搜索工具集
 * 提供文件内容搜索和文件查找功能
 */

import { execSync } from "node:child_process";
import type { Tool, ToolContext } from "./registry.js";

/** Grep 搜索工具 */
export class GrepTool implements Tool {
  readonly name = "grep";
  readonly description =
    "Search for a pattern in files using grep. Returns matching lines with file paths and line numbers.";
  readonly parameters = {
    type: "object",
    properties: {
      pattern: {
        type: "string",
        description: "The search pattern (supports regex)",
      },
      path: {
        type: "string",
        description:
          "The directory or file to search in (relative to cwd). Defaults to current directory.",
      },
      glob: {
        type: "string",
        description: "File glob pattern to filter (e.g. '*.ts')",
      },
    },
    required: ["pattern"],
  };

  async execute(params: Record<string, unknown>, context: ToolContext): Promise<string> {
    const pattern = params.pattern as string;
    const searchPath = (params.path as string) ?? ".";
    const glob = params.glob as string | undefined;

    let command = `grep -rn "${pattern}" ${searchPath}`;
    if (glob) {
      command = `grep -rn --include="${glob}" "${pattern}" ${searchPath}`;
    }

    try {
      const output = execSync(command, {
        cwd: context.cwd,
        encoding: "utf-8",
        timeout: 10000,
        maxBuffer: 512 * 1024,
      });
      return output || "(no matches found)";
    } catch (err: unknown) {
      const execErr = err as { status?: number; message?: string };
      if (execErr.status === 1) {
        return "(no matches found)";
      }
      return `Error: ${execErr.message ?? "grep failed"}`;
    }
  }
}

/** Find 文件查找工具 */
export class FindTool implements Tool {
  readonly name = "find_files";
  readonly description =
    "Find files matching a pattern. Returns a list of file paths.";
  readonly parameters = {
    type: "object",
    properties: {
      pattern: {
        type: "string",
        description: "The filename pattern to search for (supports glob)",
      },
      path: {
        type: "string",
        description:
          "The directory to search in (relative to cwd). Defaults to current directory.",
      },
    },
    required: ["pattern"],
  };

  async execute(params: Record<string, unknown>, context: ToolContext): Promise<string> {
    const pattern = params.pattern as string;
    const searchPath = (params.path as string) ?? ".";

    // 使用 find 命令
    const command = `find ${searchPath} -name "${pattern}" -type f 2>/dev/null | head -100`;

    try {
      const output = execSync(command, {
        cwd: context.cwd,
        encoding: "utf-8",
        timeout: 10000,
      });
      return output || "(no files found)";
    } catch {
      // Windows 可能没有 find 命令，使用 dir 替代
      try {
        const winCommand = `dir /s /b ${searchPath}\\${pattern}`;
        const output = execSync(winCommand, {
          cwd: context.cwd,
          encoding: "utf-8",
          timeout: 10000,
        });
        return output || "(no files found)";
      } catch {
        return "(search not available on this platform)";
      }
    }
  }
}
