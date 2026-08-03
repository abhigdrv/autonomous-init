#!/bin/bash
cd "$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
# Rebuilds active_context.md from current state.
# Run this after switching tasks or changing mode.

MODE=$(.ai/scripts/detect-mode.sh)
TASK=$(.ai/scripts/select-task.sh)

echo "Building context..."
echo "  Mode: $MODE"
echo "  Task: $TASK"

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

# Update last run
cat > .ai/state/last_run.md <<EOF
# Last Run

Mode: $MODE
Task: $TASK
Date: $(date +%Y-%m-%d)
Outcome: context built
Notes:
EOF

echo "Done. Context written to .ai/state/active_context.md"
