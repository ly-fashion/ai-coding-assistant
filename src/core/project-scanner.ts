/**
 * 项目扫描器
 * 自动扫描项目结构，理解技术栈和代码组织
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { resolve, join, extname } from "node:path";

/** 项目信息 */
export interface ProjectInfo {
  /** 项目名称 */
  name: string;
  /** 项目类型（node/python/rust/unknown） */
  type: string;
  /** 技术栈标签 */
  techStack: string[];
  /** 源码目录列表 */
  sourceDirs: string[];
  /** 入口文件 */
  entryFiles: string[];
  /** 配置文件 */
  configFiles: string[];
  /** 测试框架 */
  testFramework: string | null;
  /** 构建工具 */
  buildTool: string | null;
  /** 依赖摘要 */
  dependencies: string[];
  /** 目录树（截断） */
  directoryTree: string;
}

/** 目录树配置 */
const TREE_CONFIG = {
  maxDepth: 3,
  maxEntries: 50,
  ignoreDirs: new Set([
    "node_modules",
    ".git",
    "dist",
    "build",
    "__pycache__",
    ".next",
    ".nuxt",
    "coverage",
    ".cache",
    "tmp",
    "temp",
  ]),
  ignoreFiles: new Set([
    ".DS_Store",
    "Thumbs.db",
    "*.lock",
    "*.log",
  ]),
};

/**
 * 扫描项目信息
 */
export function scanProject(rootDir: string): ProjectInfo {
  const info: ProjectInfo = {
    name: "unknown",
    type: "unknown",
    techStack: [],
    sourceDirs: [],
    entryFiles: [],
    configFiles: [],
    testFramework: null,
    buildTool: null,
    dependencies: [],
    directoryTree: "",
  };

  // 扫描 package.json
  const packageJsonPath = join(rootDir, "package.json");
  if (existsSync(packageJsonPath)) {
    info.type = "node";
    info.techStack.push("Node.js");
    parsePackageJson(packageJsonPath, info);
  }

  // 扫描 Python 项目
  if (existsSync(join(rootDir, "pyproject.toml")) || existsSync(join(rootDir, "setup.py"))) {
    info.type = "python";
    info.techStack.push("Python");
  }

  // 扫描 Rust 项目
  if (existsSync(join(rootDir, "Cargo.toml"))) {
    info.type = "rust";
    info.techStack.push("Rust");
  }

  // 扫描 Go 项目
  if (existsSync(join(rootDir, "go.mod"))) {
    info.type = "go";
    info.techStack.push("Go");
  }

  // 扫描配置文件
  scanConfigFiles(rootDir, info);

  // 扫描源码目录
  scanSourceDirs(rootDir, info);

  // 生成目录树
  info.directoryTree = generateTree(rootDir, 0, TREE_CONFIG.maxDepth);

  return info;
}

/**
 * 解析 package.json
 */
function parsePackageJson(filePath: string, info: ProjectInfo): void {
  try {
    const content = JSON.parse(readFileSync(filePath, "utf-8"));
    info.name = content.name ?? "unknown";

    const allDeps: string[] = [];
    if (content.dependencies) {
      allDeps.push(...Object.keys(content.dependencies));
    }
    if (content.devDependencies) {
      allDeps.push(...Object.keys(content.devDependencies));
    }
    info.dependencies = allDeps;

    // 检测技术栈
    const techMap: Record<string, string[]> = {
      react: ["React"],
      "react-dom": ["React"],
      vue: ["Vue.js"],
      "@angular/core": ["Angular"],
      next: ["Next.js"],
      nuxt: ["Nuxt.js"],
      express: ["Express"],
      fastify: ["Fastify"],
      koa: ["Koa"],
      typescript: ["TypeScript"],
      tailwindcss: ["Tailwind CSS"],
      prisma: ["Prisma"],
      drizzle: ["Drizzle ORM"],
      vitest: ["Vitest"],
      jest: ["Jest"],
      mocha: ["Mocha"],
      eslint: ["ESLint"],
      prettier: ["Prettier"],
      webpack: ["Webpack"],
      vite: ["Vite"],
      esbuild: ["esbuild"],
      tsup: ["tsup"],
      rollup: ["Rollup"],
      turbo: ["Turborepo"],
      zustand: ["Zustand"],
      redux: ["Redux"],
      "@tanstack/react-query": ["TanStack Query"],
      trpc: ["tRPC"],
      zod: ["Zod"],
      axios: ["Axios"],
      openai: ["OpenAI SDK"],
      "@anthropic-ai/sdk": ["Anthropic SDK"],
    };

    for (const dep of allDeps) {
      if (techMap[dep]) {
        info.techStack.push(...techMap[dep]);
      }
    }

    // 去重
    info.techStack = [...new Set(info.techStack)];

    // 检测入口文件
    if (content.main) info.entryFiles.push(content.main);
    if (content.bin) {
      const binValues =
        typeof content.bin === "string"
          ? [content.bin]
          : Object.values(content.bin);
      info.entryFiles.push(...(binValues as string[]));
    }

    // 检测测试框架
    if (allDeps.includes("vitest")) info.testFramework = "Vitest";
    else if (allDeps.includes("jest")) info.testFramework = "Jest";
    else if (allDeps.includes("mocha")) info.testFramework = "Mocha";

    // 检测构建工具
    if (allDeps.includes("tsup")) info.buildTool = "tsup";
    else if (allDeps.includes("vite")) info.buildTool = "Vite";
    else if (allDeps.includes("esbuild")) info.buildTool = "esbuild";
    else if (allDeps.includes("webpack")) info.buildTool = "Webpack";
    else if (allDeps.includes("rollup")) info.buildTool = "Rollup";
  } catch {
    // 忽略解析错误
  }
}

/**
 * 扫描配置文件
 */
function scanConfigFiles(rootDir: string, info: ProjectInfo): void {
  const configPatterns = [
    "tsconfig.json",
    "jsconfig.json",
    ".eslintrc.js",
    ".eslintrc.json",
    "eslint.config.js",
    ".prettierrc",
    ".prettierrc.json",
    "prettier.config.js",
    "vite.config.ts",
    "webpack.config.js",
    "rollup.config.js",
    "tsup.config.ts",
    "vitest.config.ts",
    "jest.config.js",
    ".env",
    ".env.example",
    "docker-compose.yml",
    "Dockerfile",
    ".gitignore",
    ".npmrc",
    "pnpm-workspace.yaml",
    "turbo.json",
    "tailwind.config.js",
    "postcss.config.js",
    ".ai-assistant.yml",
  ];

  for (const pattern of configPatterns) {
    if (existsSync(join(rootDir, pattern))) {
      info.configFiles.push(pattern);
    }
  }
}

/**
 * 扫描源码目录
 */
function scanSourceDirs(rootDir: string, info: ProjectInfo): void {
  const commonSourceDirs = [
    "src",
    "lib",
    "app",
    "pages",
    "components",
    "api",
    "server",
    "utils",
    "hooks",
    "services",
    "modules",
  ];

  for (const dir of commonSourceDirs) {
    const fullPath = join(rootDir, dir);
    if (existsSync(fullPath) && statSync(fullPath).isDirectory()) {
      info.sourceDirs.push(dir);
    }
  }
}

/**
 * 生成目录树
 */
function generateTree(
  dirPath: string,
  currentDepth: number,
  maxDepth: number,
  prefix = ""
): string {
  if (currentDepth >= maxDepth) {
    return `${prefix}...\n`;
  }

  let result = "";
  let entryCount = 0;

  try {
    const entries = readdirSync(dirPath).sort();

    for (const entry of entries) {
      if (entryCount >= TREE_CONFIG.maxEntries) {
        result += `${prefix}... (${entries.length - entryCount} more)\n`;
        break;
      }

      // 跳过忽略的目录和文件
      if (TREE_CONFIG.ignoreDirs.has(entry)) continue;
      if (entry.startsWith(".")) continue;

      const fullPath = join(dirPath, entry);
      const isDir = statSync(fullPath).isDirectory();

      if (isDir) {
        result += `${prefix}📁 ${entry}/\n`;
        result += generateTree(
          fullPath,
          currentDepth + 1,
          maxDepth,
          `${prefix}  `
        );
      } else {
        const ext = extname(entry);
        const icon = getFileIcon(ext);
        result += `${prefix}${icon} ${entry}\n`;
      }

      entryCount++;
    }
  } catch {
    // 忽略读取错误
  }

  return result;
}

/**
 * 根据文件扩展名返回图标
 */
function getFileIcon(ext: string): string {
  const iconMap: Record<string, string> = {
    ".ts": "📘",
    ".tsx": "📘",
    ".js": "📙",
    ".jsx": "📙",
    ".json": "📋",
    ".md": "📝",
    ".yml": "⚙️",
    ".yaml": "⚙️",
    ".css": "🎨",
    ".scss": "🎨",
    ".html": "🌐",
    ".py": "🐍",
    ".rs": "🦀",
    ".go": "🐹",
    ".toml": "⚙️",
    ".lock": "🔒",
    ".test.ts": "🧪",
    ".test.js": "🧪",
    ".spec.ts": "🧪",
    ".spec.js": "🧪",
  };

  return iconMap[ext] ?? "📄";
}

/**
 * 将项目信息格式化为系统提示词的一部分
 */
export function formatProjectInfoForPrompt(info: ProjectInfo): string {
  const lines: string[] = [
    "## Project Context",
    "",
    `**Project**: ${info.name}`,
    `**Type**: ${info.type}`,
    `**Tech Stack**: ${info.techStack.join(", ") || "unknown"}`,
  ];

  if (info.testFramework) {
    lines.push(`**Test Framework**: ${info.testFramework}`);
  }
  if (info.buildTool) {
    lines.push(`**Build Tool**: ${info.buildTool}`);
  }

  if (info.sourceDirs.length > 0) {
    lines.push("", "**Source Directories**:");
    for (const dir of info.sourceDirs) {
      lines.push(`  - ${dir}/`);
    }
  }

  if (info.entryFiles.length > 0) {
    lines.push("", "**Entry Files**:");
    for (const file of info.entryFiles) {
      lines.push(`  - ${file}`);
    }
  }

  if (info.configFiles.length > 0) {
    lines.push("", "**Config Files**:");
    for (const file of info.configFiles) {
      lines.push(`  - ${file}`);
    }
  }

  if (info.dependencies.length > 0) {
    const topDeps = info.dependencies.slice(0, 30);
    lines.push("", "**Key Dependencies**:");
    lines.push(`  ${topDeps.join(", ")}`);
    if (info.dependencies.length > 30) {
      lines.push(`  ... and ${info.dependencies.length - 30} more`);
    }
  }

  lines.push("", "**Directory Tree**:");
  lines.push("```");
  lines.push(info.directoryTree.trimEnd());
  lines.push("```");

  return lines.join("\n");
}
