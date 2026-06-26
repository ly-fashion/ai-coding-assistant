/**
 * 配置管理模块
 * 支持 .ai-assistant.yml 配置文件 + 环境变量覆盖
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import * as yaml from "js-yaml";

/** LLM 配置 */
export interface LLMConfig {
  provider: string;
  apiKey: string;
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens: number;
}

/** 上下文配置 */
export interface ContextConfig {
  maxHistoryMessages: number;
  maxContextTokens: number;
}

/** 工具配置 */
export interface ToolsConfig {
  requireConfirmation: boolean;
  allowedCommands: string[];
}

/** UI 配置 */
export interface UIConfig {
  colorOutput: boolean;
  showTokenUsage: boolean;
  markdownRendering: boolean;
}

/** 完整配置 */
export interface AppConfig {
  llm: LLMConfig;
  context: ContextConfig;
  tools: ToolsConfig;
  ui: UIConfig;
}

/** 默认配置 */
const DEFAULT_CONFIG: AppConfig = {
  llm: {
    provider: "openai",
    apiKey: "",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o",
    temperature: 0.7,
    maxTokens: 4096,
  },
  context: {
    maxHistoryMessages: 50,
    maxContextTokens: 128000,
  },
  tools: {
    requireConfirmation: true,
    allowedCommands: [],
  },
  ui: {
    colorOutput: true,
    showTokenUsage: true,
    markdownRendering: true,
  },
};

/** 配置文件名 */
const CONFIG_FILE_NAME = ".ai-assistant.yml";

/**
 * 加载配置
 * 优先级: 环境变量 > 配置文件 > 默认值
 */
export function loadConfig(configPath?: string): AppConfig {
  const fileConfig = loadConfigFile(configPath);
  return mergeConfig(fileConfig);
}

/**
 * 从文件加载原始配置
 */
function loadConfigFile(configPath?: string): Partial<AppConfig> {
  const filePath = configPath ?? resolve(process.cwd(), CONFIG_FILE_NAME);

  if (!existsSync(filePath)) {
    return {};
  }

  try {
    const content = readFileSync(filePath, "utf-8");
    const parsed = yaml.load(content);
    if (typeof parsed === "object" && parsed !== null) {
      return parsed as Partial<AppConfig>;
    }
    return {};
  } catch (err) {
    console.warn(`Warning: Failed to parse config file ${filePath}:`, err);
    return {};
  }
}

/**
 * 合并配置：文件配置 + 环境变量覆盖
 */
function mergeConfig(fileConfig: Partial<AppConfig>): AppConfig {
  const config: AppConfig = {
    llm: {
      ...DEFAULT_CONFIG.llm,
      ...fileConfig.llm,
    },
    context: {
      ...DEFAULT_CONFIG.context,
      ...fileConfig.context,
    },
    tools: {
      ...DEFAULT_CONFIG.tools,
      ...fileConfig.tools,
    },
    ui: {
      ...DEFAULT_CONFIG.ui,
      ...fileConfig.ui,
    },
  };

  // 环境变量覆盖
  if (process.env.AI_API_KEY) {
    config.llm.apiKey = process.env.AI_API_KEY;
  }
  if (process.env.AI_MODEL) {
    config.llm.model = process.env.AI_MODEL;
  }
  if (process.env.AI_BASE_URL) {
    config.llm.baseUrl = process.env.AI_BASE_URL;
  }
  if (process.env.AI_PROVIDER) {
    config.llm.provider = process.env.AI_PROVIDER;
  }
  if (process.env.AI_TEMPERATURE) {
    const temp = parseFloat(process.env.AI_TEMPERATURE);
    if (!isNaN(temp)) config.llm.temperature = temp;
  }

  return config;
}

/**
 * 验证配置
 * 返回错误列表，空数组表示配置有效
 */
export function validateConfig(config: AppConfig): string[] {
  const errors: string[] = [];

  if (!config.llm.apiKey) {
    errors.push(
      "LLM API key is required. Set it in .ai-assistant.yml or via AI_API_KEY env var."
    );
  }

  if (config.llm.temperature < 0 || config.llm.temperature > 2) {
    errors.push("Temperature must be between 0 and 2.");
  }

  if (config.llm.maxTokens < 1) {
    errors.push("maxTokens must be a positive number.");
  }

  if (config.context.maxHistoryMessages < 1) {
    errors.push("maxHistoryMessages must be a positive number.");
  }

  return errors;
}
