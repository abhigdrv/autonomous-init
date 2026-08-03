#!/bin/bash
cd "$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
MODE=$(.ai/scripts/detect-mode.sh)
TASK=$(.ai/scripts/select-task.sh)

cat > .ai/state/active_context.md <<EOF
# Autonomous Context

Mode: $MODE
Task: $TASK

Load:

.ai/core/project_summary.md
.ai/core/conventions.md
.ai/state/tasks.md (ID $TASK)
.ai/modes/$MODE.md
EOF

echo "Autonomous mode ready:"
echo "Mode: $MODE"
echo "Task: $TASK"
