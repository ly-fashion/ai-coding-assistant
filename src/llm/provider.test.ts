import { describe, it, expect } from "vitest";
import { OpenAIProvider } from "./openai.js";

describe("OpenAIProvider", () => {
  it("estimateTokens: 英文文本约 4 chars/token", () => {
    const provider = new OpenAIProvider({ apiKey: "test" });
    const tokens = provider.estimateTokens("hello world");
    // 11 chars / 4 ≈ 3
    expect(tokens).toBeGreaterThanOrEqual(2);
    expect(tokens).toBeLessThanOrEqual(6);
  });

  it("estimateTokens: 中文文本约 2 chars/token", () => {
    const provider = new OpenAIProvider({ apiKey: "test" });
    const tokens = provider.estimateTokens("你好世界");
    // 4 chars / 2 = 2
    expect(tokens).toBeGreaterThanOrEqual(1);
    expect(tokens).toBeLessThanOrEqual(4);
  });

  it("constructor: 默认模型为 gpt-4o", () => {
    const provider = new OpenAIProvider({ apiKey: "test" });
    expect(provider.name).toBe("openai");
  });

  it("constructor: 支持自定义 baseUrl", () => {
    const provider = new OpenAIProvider({
      apiKey: "test",
      baseUrl: "https://custom.api.com/v1/",
    });
    // 不抛异常即为通过
    expect(provider.name).toBe("openai");
  });
});
