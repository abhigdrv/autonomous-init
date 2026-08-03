#!/bin/bash
cd "$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
# Commits current work and advances to the next task.
# Usage: .ai/scripts/commit-and-advance.sh "optional message"

MSG="${1:-Task completed}"
TASK=$(./.ai/scripts/select-task.sh)

git add -A
git commit -m "$MSG"

echo "Committed task $TASK: $MSG"
echo "Update .ai/state/tasks.md to set the next CURRENT TASK, then re-run auto-start.sh"
