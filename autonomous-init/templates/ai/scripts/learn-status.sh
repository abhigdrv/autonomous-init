#!/bin/bash
# Knowledge coverage report: card count, last learn commit, mapped/unmapped top-level dirs.
cd "$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0

CARDS=".ai/knowledge/codebase"
n=0
for card in "$CARDS"/*.md; do
  [ -e "$card" ] || continue
  case "$card" in */_map.md) continue ;; esac
  n=$((n + 1))
done
echo "cards: $n"

if [ -f .ai/state/learn.json ]; then
  echo "last learn: $(sed -n 's/.*"commit"[^0-9a-f]*\([0-9a-f]\{7,40\}\).*/\1/p' .ai/state/learn.json)"
else
  echo "last learn: never"
fi

echo "top-level coverage:"
for d in */; do
  [ -d "$d" ] || continue
  d="${d%/}"
  case "$d" in node_modules|dist|build|coverage) continue ;; esac
  if grep -qs "$d" "$CARDS"/*.md 2>/dev/null; then
    echo "  mapped: $d"
  else
    echo "  unmapped: $d"
  fi
done

# File Size Protocol (see AGENTS.md): flag .ai markdown files over the 200-line cap.
find .ai -name '*.md' 2>/dev/null | sort | while IFS= read -r f; do
  lines=$(wc -l < "$f")
  [ "$lines" -gt 200 ] && echo "oversized: $f ($lines lines)"
done

exit 0
