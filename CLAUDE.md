# AI Coding Assistant — 开发规范

## 项目概述
这是一个 TypeScript CLI 项目，构建 AI 编程助手工具。

## 开发规则

### 代码规范
- 使用 TypeScript strict mode
- 所有函数必须有返回类型注解
- 使用 `async/await` 而非裸 Promise
- 错误处理：不要吞掉错误，使用自定义错误类
- 命名：camelCase 变量/函数，PascalCase 类/接口/类型，kebab-case 文件名

### 项目规范
- 使用 pnpm 管理依赖
- 每个模块通过 index.ts 导出公共接口
- 工具函数放在 utils/，不要放在业务模块中
- 测试文件与源文件同目录，命名为 `*.test.ts`

### 提交规范
- 不要主动 git commit 或 git push
- 修改完成后告诉用户修改了什么，由用户决定是否提交

### 工作方式
- 读 SPEC.md 了解项目全貌
- 每次只实现一个模块，完成后运行测试验证
- 优先保证代码能跑，再优化
- 有不确定的设计决策时，列出选项让用户选择

### 当前阶段
从 Phase 1 开始，按以下顺序实现：
1. 项目初始化（package.json, tsconfig.json, tsup 配置）
2. LLM 抽象层（provider 接口 + OpenAI 实现 + 流式响应）
3. 配置系统
4. 对话引擎
5. 工具系统（文件读写 + 命令执行）
6. CLI 入口

### 运行和测试
- 开发: `pnpm dev`
- 构建: `pnpm build`
- 测试: `pnpm test`
- 类型检查: `pnpm typecheck`
