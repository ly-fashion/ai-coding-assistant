/**
 * 权限控制模块
 * 管理工具调用的权限确认机制
 */

/** 权限级别 */
export type PermissionLevel = "allow" | "confirm" | "deny";

/** 工具权限规则 */
export interface PermissionRule {
  /** 工具名称模式（支持 * 通配符） */
  toolPattern: string;
  /** 参数模式（可选，用于更细粒度控制） */
  paramPattern?: string;
  /** 权限级别 */
  level: PermissionLevel;
}

/** 权限请求 */
export interface PermissionRequest {
  /** 工具名称 */
  toolName: string;
  /** 工具参数 */
  params: Record<string, unknown>;
  /** 请求描述 */
  description: string;
}

/** 权限决策 */
export interface PermissionDecision {
  /** 是否允许 */
  allowed: boolean;
  /** 是否需要确认 */
  needsConfirmation: boolean;
  /** 决策原因 */
  reason: string;
}

/** 默认权限规则 */
const DEFAULT_RULES: PermissionRule[] = [
  // 读取操作 - 默认允许
  { toolPattern: "read_file", level: "allow" },
  { toolPattern: "list_directory", level: "allow" },
  { toolPattern: "grep", level: "allow" },
  { toolPattern: "find_files", level: "allow" },

  // 写入操作 - 需要确认
  { toolPattern: "write_file", level: "confirm" },

  // 命令执行 - 需要确认
  { toolPattern: "execute_command", level: "confirm" },
];

/**
 * 权限管理器
 */
export class PermissionManager {
  private rules: PermissionRule[];
  private alwaysAllow = false;
  private sessionAllowedTools = new Set<string>();

  constructor(rules?: PermissionRule[]) {
    this.rules = rules ?? [...DEFAULT_RULES];
  }

  /**
   * 设置始终允许模式（跳过所有确认）
   */
  setAlwaysAllow(always: boolean): void {
    this.alwaysAllow = always;
  }

  /**
   * 检查工具调用权限
   */
  checkPermission(request: ToolPermissionRequest): PermissionDecision {
    // 始终允许模式
    if (this.alwaysAllow) {
      return {
        allowed: true,
        needsConfirmation: false,
        reason: "Always-allow mode enabled",
      };
    }

    // 会话级已授权
    if (this.sessionAllowedTools.has(request.toolName)) {
      return {
        allowed: true,
        needsConfirmation: false,
        reason: "Previously allowed in this session",
      };
    }

    // 匹配规则
    const rule = this.matchRule(request.toolName);
    if (rule) {
      switch (rule.level) {
        case "allow":
          return {
            allowed: true,
            needsConfirmation: false,
            reason: "Allowed by policy",
          };
        case "confirm":
          return {
            allowed: true,
            needsConfirmation: true,
            reason: "Requires user confirmation",
          };
        case "deny":
          return {
            allowed: false,
            needsConfirmation: false,
            reason: "Denied by policy",
          };
      }
    }

    // 默认需要确认
    return {
      allowed: true,
      needsConfirmation: true,
      reason: "No matching rule, defaulting to confirm",
    };
  }

  /**
   * 授权工具（会话级）
   */
  allowTool(toolName: string): void {
    this.sessionAllowedTools.add(toolName);
  }

  /**
   * 添加权限规则
   */
  addRule(rule: PermissionRule): void {
    this.rules.push(rule);
  }

  /**
   * 获取所有规则
   */
  getRules(): PermissionRule[] {
    return [...this.rules];
  }

  /**
   * 匹配工具名称与规则
   */
  private matchRule(toolName: string): PermissionRule | undefined {
    for (const rule of this.rules) {
      if (matchPattern(rule.toolPattern, toolName)) {
        return rule;
      }
    }
    return undefined;
  }
}

/**
 * 通配符匹配
 */
function matchPattern(pattern: string, value: string): boolean {
  if (pattern === "*") return true;
  if (!pattern.includes("*")) return pattern === value;

  const regexPattern = pattern
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  return new RegExp(`^${regexPattern}$`).test(value);
}

/** 工具权限请求 */
export interface ToolPermissionRequest {
  toolName: string;
  params: Record<string, unknown>;
}
