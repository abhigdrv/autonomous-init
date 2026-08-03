#!/bin/bash
cd "$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
# Selects the current task ID from tasks.md.
# Reads the first ID under ## CURRENT TASK.

TASKS_FILE=".ai/state/tasks.md"

if [ ! -f "$TASKS_FILE" ]; then
  echo "001"
  exit 0
fi

ID=$(grep -A1 "## CURRENT TASK" "$TASKS_FILE" | grep "^ID:" | awk '{print $2}')
echo "${ID:-001}"
