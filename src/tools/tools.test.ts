import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { writeFileSync, mkdirSync, unlinkSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { tmpdir } from "node:os";
import { ReadFileTool, WriteFileTool, ListDirectoryTool } from "./file-tools.js";
import { ToolRegistry } from "./registry.js";

describe("ToolRegistry", () => {
  it("register / getTool / hasTool", () => {
    const registry = new ToolRegistry();
    const tool = new ReadFileTool();
    registry.register(tool);

    expect(registry.hasTool("read_file")).toBe(true);
    expect(registry.getTool("read_file")).toBe(tool);
    expect(registry.hasTool("nonexistent")).toBe(false);
  });

  it("registerAll: 批量注册", () => {
    const registry = new ToolRegistry();
    registry.registerAll([new ReadFileTool(), new WriteFileTool()]);
    expect(registry.size()).toBe(2);
  });

  it("getToolDefinitions: 返回 LLM 工具定义", () => {
    const registry = new ToolRegistry();
    registry.register(new ReadFileTool());

    const defs = registry.getToolDefinitions();
    expect(defs).toHaveLength(1);
    expect(defs[0].type).toBe("function");
    expect(defs[0].function.name).toBe("read_file");
    expect(defs[0].function.description).toBeTruthy();
    expect(defs[0].function.parameters).toBeTruthy();
  });
});

describe("FileTools", () => {
  const tmpDir = resolve(tmpdir(), "ai-assistant-tools-test");
  const context = { cwd: tmpDir };

  beforeEach(() => {
    mkdirSync(tmpDir, { recursive: true });
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  describe("ReadFileTool", () => {
    it("读取存在的文件", async () => {
      const filePath = resolve(tmpDir, "test.txt");
      writeFileSync(filePath, "hello world");

      const tool = new ReadFileTool();
      const result = await tool.execute({ path: "test.txt" }, context);
      expect(result).toBe("hello world");
    });

    it("读取不存在的文件返回错误", async () => {
      const tool = new ReadFileTool();
      const result = await tool.execute({ path: "nonexistent.txt" }, context);
      expect(result).toContain("Error");
      expect(result).toContain("not found");
    });
  });

  describe("WriteFileTool", () => {
    it("写入新文件", async () => {
      const tool = new WriteFileTool();
      const result = await tool.execute(
        { path: "output.txt", content: "test content" },
        context
      );
      expect(result).toContain("Successfully wrote");

      // 验证文件确实写入了
      const readTool = new ReadFileTool();
      const content = await readTool.execute({ path: "output.txt" }, context);
      expect(content).toBe("test content");
    });

    it("自动创建父目录", async () => {
      const tool = new WriteFileTool();
      const result = await tool.execute(
        { path: "sub/dir/file.txt", content: "nested" },
        context
      );
      expect(result).toContain("Successfully wrote");
    });
  });

  describe("ListDirectoryTool", () => {
    it("列出目录内容", async () => {
      writeFileSync(resolve(tmpDir, "a.txt"), "a");
      mkdirSync(resolve(tmpDir, "subdir"));

      const tool = new ListDirectoryTool();
      const result = await tool.execute({ path: "." }, context);
      expect(result).toContain("f  a.txt");
      expect(result).toContain("d  subdir");
    });

    it("空目录返回提示", async () => {
      const tool = new ListDirectoryTool();
      const result = await tool.execute({ path: "." }, context);
      expect(result).toBe("(empty directory)");
    });
  });
});
