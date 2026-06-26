/**
 * 文件操作工具集
 * 提供文件读写、创建目录等功能
 */

import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
} from "node:fs";
import { resolve, relative, dirname } from "node:path";
import type { Tool, ToolContext } from "./registry.js";

/** 读取文件工具 */
export class ReadFileTool implements Tool {
  readonly name = "read_file";
  readonly description =
    "Read the contents of a file. Returns the file content as text.";
  readonly parameters = {
    type: "object",
    properties: {
      path: {
        type: "string",
        description: "The path to the file to read (relative to cwd)",
      },
    },
    required: ["path"],
  };

  async execute(params: Record<string, unknown>, context: ToolContext): Promise<string> {
    const filePath = resolve(context.cwd, params.path as string);

    if (!existsSync(filePath)) {
      return `Error: File not found: ${params.path}`;
    }

    try {
      const content = readFileSync(filePath, "utf-8");
      return content;
    } catch (err) {
      return `Error reading file: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
}

/** 写入文件工具 */
export class WriteFileTool implements Tool {
  readonly name = "write_file";
  readonly description =
    "Write content to a file. Creates the file if it doesn't exist, overwrites if it does. Creates parent directories if needed.";
  readonly parameters = {
    type: "object",
    properties: {
      path: {
        type: "string",
        description: "The path to the file to write (relative to cwd)",
      },
      content: {
        type: "string",
        description: "The content to write to the file",
      },
    },
    required: ["path", "content"],
  };

  async execute(params: Record<string, unknown>, context: ToolContext): Promise<string> {
    const filePath = resolve(context.cwd, params.path as string);
    const content = params.content as string;

    try {
      mkdirSync(dirname(filePath), { recursive: true });
      writeFileSync(filePath, content, "utf-8");
      return `Successfully wrote ${content.length} characters to ${params.path}`;
    } catch (err) {
      return `Error writing file: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
}

/** 列出目录内容工具 */
export class ListDirectoryTool implements Tool {
  readonly name = "list_directory";
  readonly description =
    "List the contents of a directory. Returns file names with type indicators (d for directory, f for file).";
  readonly parameters = {
    type: "object",
    properties: {
      path: {
        type: "string",
        description:
          "The path to the directory to list (relative to cwd). Defaults to current directory.",
      },
    },
  };

  async execute(params: Record<string, unknown>, context: ToolContext): Promise<string> {
    const dirPath = resolve(context.cwd, (params.path as string) ?? ".");

    if (!existsSync(dirPath)) {
      return `Error: Directory not found: ${params.path ?? "."}`;
    }

    try {
      const entries = readdirSync(dirPath);
      const lines = entries.map((entry) => {
        const fullPath = resolve(dirPath, entry);
        const isDir = statSync(fullPath).isDirectory();
        return `${isDir ? "d" : "f"}  ${entry}`;
      });
      return lines.join("\n") || "(empty directory)";
    } catch (err) {
      return `Error listing directory: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
}
