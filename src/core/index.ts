/**
 * Core 模块公共导出
 */

export { ContextManager } from "./context.js";
export type { ContextManagerConfig } from "./context.js";

export { Conversation } from "./conversation.js";
export type { ConversationConfig, ConversationEvents } from "./conversation.js";

export { PermissionManager } from "./permissions.js";
export type {
  PermissionRule,
  PermissionRequest,
  PermissionDecision,
  PermissionLevel,
  ToolPermissionRequest,
} from "./permissions.js";

export { scanProject, formatProjectInfoForPrompt } from "./project-scanner.js";
export type { ProjectInfo } from "./project-scanner.js";
