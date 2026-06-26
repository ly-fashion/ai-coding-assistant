import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { writeFileSync, unlinkSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { tmpdir } from "node:os";
import { loadConfig, validateConfig } from "./index.js";

describe("config", () => {
  const tmpDir = resolve(tmpdir(), "ai-assistant-test");
  const configFile = resolve(tmpDir, ".ai-assistant.yml");

  beforeEach(() => {
    mkdirSync(tmpDir, { recursive: true });
  });

  afterEach(() => {
    try {
      unlinkSync(configFile);
    } catch {
      // ignore
    }
    delete process.env.AI_API_KEY;
    delete process.env.AI_MODEL;
    delete process.env.AI_BASE_URL;
  });

  it("loadConfig: 无配置文件时返回默认值", () => {
    const config = loadConfig(resolve(tmpDir, "nonexistent.yml"));
    expect(config.llm.provider).toBe("openai");
    expect(config.llm.model).toBe("gpt-4o");
    expect(config.llm.temperature).toBe(0.7);
    expect(config.context.maxHistoryMessages).toBe(50);
    expect(config.tools.requireConfirmation).toBe(true);
  });

  it("loadConfig: 从 YAML 文件加载配置", () => {
    writeFileSync(
      configFile,
      `
llm:
  apiKey: "test-key"
  model: "deepseek-chat"
  temperature: 0.5
context:
  maxHistoryMessages: 20
`
    );

    const config = loadConfig(configFile);
    expect(config.llm.apiKey).toBe("test-key");
    expect(config.llm.model).toBe("deepseek-chat");
    expect(config.llm.temperature).toBe(0.5);
    expect(config.context.maxHistoryMessages).toBe(20);
    // 未配置的字段使用默认值
    expect(config.llm.provider).toBe("openai");
    expect(config.tools.requireConfirmation).toBe(true);
  });

  it("loadConfig: 环境变量覆盖配置文件", () => {
    writeFileSync(
      configFile,
      `
llm:
  apiKey: "file-key"
  model: "gpt-4"
`
    );

    process.env.AI_API_KEY = "env-key";
    process.env.AI_MODEL = "gpt-4o-mini";

    const config = loadConfig(configFile);
    expect(config.llm.apiKey).toBe("env-key");
    expect(config.llm.model).toBe("gpt-4o-mini");
  });

  it("validateConfig: 缺少 API key 时报错", () => {
    const config = loadConfig(resolve(tmpDir, "nonexistent.yml"));
    const errors = validateConfig(config);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0]).toContain("API key");
  });

  it("validateConfig: 有效配置返回空数组", () => {
    writeFileSync(configFile, `llm:\n  apiKey: "test-key"\n`);
    const config = loadConfig(configFile);
    const errors = validateConfig(config);
    expect(errors).toEqual([]);
  });

  it("validateConfig: 温度超范围报错", () => {
    writeFileSync(
      configFile,
      `llm:\n  apiKey: "test-key"\n  temperature: 3.0\n`
    );
    const config = loadConfig(configFile);
    const errors = validateConfig(config);
    expect(errors.some((e) => e.includes("Temperature"))).toBe(true);
  });
});
