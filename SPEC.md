# AI Coding Assistant — 项目规格

## 概述
构建一个类似 Claude Code 的 AI 编程助手 CLI 工具，能够接入大语言模型，帮助开发者快速开发项目。

## 技术栈
- **语言**: TypeScript (Node.js)
- **运行时**: Node.js >= 20
- **包管理**: pnpm
- **构建**: tsup
- **测试**: vitest
- **LLM 接入**: OpenAI 兼容 API（支持 OpenAI / Claude / DeepSeek / 本地模型）

## 核心功能模块

### Phase 1 — 基础框架 (MVP) ✅
- [x] **CLI 入口**: 命令行工具，支持 `ai-chat` 启动交互式会话
- [x] **对话引擎**: 流式输出的多轮对话，支持上下文记忆
- [x] **文件读写**: AI 可以读取、创建、编辑项目中的文件
- [x] **命令执行**: AI 可以执行 shell 命令并获取输出
- [x] **配置系统**: 支持 `.ai-assistant.yml` 配置文件（API key、模型、温度等）

### Phase 2 — 智能增强
- [ ] **项目理解**: 自动扫描项目结构，理解技术栈和代码组织
- [x] **上下文管理**: 智能裁剪上下文窗口，保持长对话不丢失关键信息
- [x] **工具系统**: 插件化工具注册（grep、diff、git 等）
- [ ] **权限控制**: 工具调用前确认机制（哪些操作需要用户批准）

### Phase 3 — 高级特性
- [ ] **多模型切换**: 运行时切换 LLM 提供商
- [ ] **会话持久化**: 保存/恢复对话历史
- [ ] **任务规划**: 复杂任务自动拆解为步骤并逐步执行
- [ ] **Hooks 系统**: 支持 pre/post 工具调用钩子

## 项目结构（目标）
```
ai-coding-assistant/
├── src/
│   ├── cli/              # CLI 入口和命令处理
│   │   └── index.ts
│   ├── core/             # 核心引擎
│   │   ├── conversation.ts   # 对话管理
│   │   ├── context.ts        # 上下文管理
│   │   └── planner.ts        # 任务规划器
│   ├── llm/              # LLM 抽象层
│   │   ├── provider.ts       # 提供商接口
│   │   ├── openai.ts         # OpenAI 实现
│   │   └── streaming.ts      # 流式响应处理
│   ├── tools/            # 工具系统
│   │   ├── registry.ts       # 工具注册中心
│   │   ├── file-tools.ts     # 文件操作工具
│   │   ├── shell-tools.ts    # Shell 命令工具
│   │   └── search-tools.ts   # 搜索工具
│   ├── config/           # 配置管理
│   │   └── index.ts
│   └── utils/            # 工具函数
│       ├── logger.ts
│       └── stream.ts
├── tests/
├── package.json
├── tsconfig.json
└── .ai-assistant.yml     # 默认配置模板
```

## 接口设计

### LLM Provider 接口
```typescript
interface LLMProvider {
  name: string;
  chat(messages: Message[], options?: ChatOptions): AsyncIterable<ChatChunk>;
  estimateTokens(text: string): number;
}
```

### Tool 接口
```typescript
interface Tool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  execute(params: Record<string, unknown>, context: ToolContext): Promise<ToolResult>;
}
```

## 非功能需求
- 流式输出延迟 < 100ms（首 token）
- 支持中断正在进行的 AI 响应
- 错误处理完善，API 调用失败时优雅降级
- 代码有合理的单元测试覆盖

## 用户体验
- 终端中使用，支持彩色输出和 Markdown 渲染
- 清晰的工具调用状态展示（正在读取文件...、正在执行命令...）
- 支持 Ctrl+C 中断，支持多行输入
