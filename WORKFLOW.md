# Spec-Kit + Loop Engineer 工作流指南

## 文件说明

| 文件 | 作用 | 谁来维护 |
|------|------|----------|
| `SPEC.md` | 项目规格 — 定义做什么 | 人 |
| `CLAUDE.md` | 开发规范 — 定义怎么做 | 人 + AI |
| `loop.md` | Loop 提示词 — 控制 AI 行为 | 人 |
| `run-loop.sh` | 自动化脚本 — 驱动循环 | 人 |

## 工作方式

### 方式 A: 全自动 Loop（推荐先用几轮试试）

```bash
# 给脚本执行权限
chmod +x run-loop.sh

# 运行，默认最多 20 轮
./run-loop.sh

# 或指定轮次
./run-loop.sh 5
```

AI 会自动循环：读 spec → 找下一个模块 → 写代码 → 跑测试 → 汇报 → 下一轮。

### 方式 B: 半自动 Loop（推荐精细控制）

在 Claude Code 中逐步执行：

```
# 第 1 轮：初始化项目
请阅读 SPEC.md 和 CLAUDE.md，然后初始化项目：
- 创建 package.json（使用 pnpm）
- 配置 tsconfig.json（strict mode）
- 配置 tsup 用于构建
- 创建 src/ 目录结构
- 确保 pnpm install 和 pnpm build 能通过

# 第 2 轮：实现 LLM 抽象层
继续。实现 LLM 抽象层：
- src/llm/provider.ts — 定义 LLMProvider 接口
- src/llm/openai.ts — OpenAI 兼容 API 实现
- src/llm/streaming.ts — 流式响应处理
- 写单元测试

# 第 3 轮：实现配置系统
继续。实现配置系统：
- src/config/index.ts — 读取 .ai-assistant.yml
- 支持环境变量覆盖
- 默认配置 + 配置验证

# 第 4 轮：实现对话引擎
继续。实现对话引擎：
- src/core/conversation.ts — 多轮对话管理
- src/core/context.ts — 上下文窗口管理
- 与 LLM 层集成

# 第 5 轮：实现工具系统
继续。实现工具系统：
- src/tools/registry.ts — 工具注册中心
- src/tools/file-tools.ts — 文件读写工具
- src/tools/shell-tools.ts — Shell 命令执行

# 第 6 轮：实现 CLI 入口
继续。实现 CLI 入口：
- src/cli/index.ts — 交互式命令行
- 集成对话引擎 + 工具系统
- 流式输出 + 彩色显示
- 支持 Ctrl+C 中断

# 第 7 轮：集成测试 + 修复
继续。做一次完整的集成测试：
- pnpm build 确保构建通过
- pnpm test 确保测试通过
- 手动检查各模块的集成是否正确
- 修复发现的问题
```

### 方式 C: 在 VS Code 中用 Claude Code 扩展

1. 安装 Claude Code VS Code 扩展
2. 打开项目文件夹
3. 在 Claude Code 面板中输入：`请阅读 SPEC.md 和 CLAUDE.md，然后开始实现 Phase 1`
4. Claude 会自动读取规范并开始工作
5. 你可以随时介入和调整

## 如何迭代 SPEC.md

当 Phase 1 完成后：

1. 在 SPEC.md 中勾选已完成的功能
2. 更新"当前阶段"到 Phase 2
3. 根据 Phase 1 的经验调整 Phase 2 的设计
4. 重新运行 Loop

## 调试技巧

- **AI 跑偏了？** → 在 loop.md 中增加约束条件
- **代码质量差？** → 在 CLAUDE.md 中增加更多规范
- **功能不对？** → 修改 SPEC.md 中的接口定义
- **循环卡住了？** → 看 loop-output 日志，手动介入

## 注意事项

- `--dangerously-skip-permissions` 会跳过所有权限确认，仅在信任的项目中使用
- 建议在 Git 管理下工作，每轮迭代前可以回滚
- API 调用会产生费用，设置合理的 MAX_ROUNDS
