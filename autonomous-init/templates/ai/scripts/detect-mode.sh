#!/bin/bash
cd "$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
# Detects the active mode based on branch name or defaults to overlord.
# Edit this logic to match your branching conventions.

BRANCH=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "main")

if [[ "$BRANCH" == fix/* ]] || [[ "$BRANCH" == bug/* ]]; then
  echo "debugger"
elif [[ "$BRANCH" == review/* ]]; then
  echo "reviewer"
elif [[ "$BRANCH" == plan/* ]]; then
  echo "planner"
elif [[ "$BRANCH" == arch/* ]]; then
  echo "architect"
else
  echo "overlord"
fi
