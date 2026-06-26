#!/bin/bash
# AI Coding Assistant — Loop Engineer 自动化脚本
# 用法: ./run-loop.sh [最大轮次]

MAX_ROUNDS=${1:-20}
ROUND=0

echo "🚀 AI Coding Assistant — Loop Engineer"
echo "======================================="
echo "最大轮次: $MAX_ROUNDS"
echo ""

while [ $ROUND -lt $MAX_ROUNDS ]; do
  ROUND=$((ROUND + 1))
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "🔄 第 $ROUND 轮迭代"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo ""

  # 读取 loop prompt
  PROMPT=$(cat loop.md)

  # 追加当前上下文
  PROMPT="$PROMPT

## 当前目录文件
$(find src -name '*.ts' 2>/dev/null | head -50)

## package.json
$(cat package.json 2>/dev/null || echo '（尚未创建）')

请开始本轮工作。"

  # 调用 Claude Code
  # 方式1: 使用 claude CLI（推荐）
  claude --print --dangerously-skip-permissions "$PROMPT" 2>&1 | tee "loop-output-round-$ROUND.log"

  # 检查是否 Phase 1 完成
  if grep -q "PHASE_1_COMPLETE" "loop-output-round-$ROUND.log"; then
    echo ""
    echo "✅ Phase 1 全部完成！"
    echo "共执行 $ROUND 轮迭代"
    break
  fi

  # 检查错误
  if [ $? -ne 0 ]; then
    echo "⚠️  第 $ROUND 轮出现错误，查看 loop-output-round-$ROUND.log"
    read -p "继续下一轮? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
      break
    fi
  fi

  echo ""
  echo "✅ 第 $ROUND 轮完成"
  echo ""

  # 短暂等待，避免 API 限流
  sleep 2
done

echo ""
echo "🏁 Loop 结束，共执行 $ROUND 轮"
echo "查看各轮日志: ls loop-output-round-*.log"
