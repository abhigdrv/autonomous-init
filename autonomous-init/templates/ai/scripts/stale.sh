#!/bin/bash
# Lists knowledge cards whose `paths:` intersect changes since the commit
# recorded in .ai/state/learn.json. Patterns are path prefixes ("/**" suffix ok).
# Informational only — always exits 0. Requires bash 4+.
cd "$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0

STATE=".ai/state/learn.json"
CARDS=".ai/knowledge/codebase"

if [ ! -f "$STATE" ]; then
  echo "not learned yet — run a learner-mode session (.ai/modes/learner.md)"
  exit 0
fi

LAST=$(sed -n 's/.*"commit"[^0-9a-f]*\([0-9a-f]\{7,40\}\).*/\1/p' "$STATE")
if [ -z "$LAST" ] || ! git rev-parse --verify --quiet "$LAST" >/dev/null; then
  echo "learn.json has no valid commit — re-run a learner-mode session"
  exit 0
fi

# Committed + working-tree changes since last learn, plus untracked files.
# .ai/ itself is excluded — knowledge updates must not mark knowledge stale.
CHANGED=$( { git diff --name-only "$LAST"; git ls-files --others --exclude-standard; } | sort -u | grep -v '^\.ai/' )
if [ -z "$CHANGED" ]; then
  echo "up to date with $LAST"
  exit 0
fi

declare -A MAPPED
for card in "$CARDS"/*.md; do
  [ -e "$card" ] || continue
  case "$card" in */_map.md) continue ;; esac
  # Extract paths: [...] from the frontmatter ONLY — awk exits at the second ---,
  # so a horizontal rule or paths:-shaped line in the card body can never leak in.
  patterns=$(awk '/^---$/ { n++; if (n >= 2) exit; next } n == 1 && sub(/^paths: *\[/, "") { sub(/\].*/, ""); print }' "$card" | tr ',' '\n')
  stale=""
  while IFS= read -r p; do
    p="${p# }"; p="${p% }"
    [ -z "$p" ] && continue
    p="${p%/\*\*}"; p="${p%\*}"; p="${p%/}"
    while IFS= read -r f; do
      case "$f" in "$p"|"$p"/*) stale=1; MAPPED["$f"]=1 ;; esac
    done <<EOF2
$CHANGED
EOF2
  done <<EOF1
$patterns
EOF1
  [ -n "$stale" ] && echo "stale: $card"
done

while IFS= read -r f; do
  [ -z "$f" ] && continue
  case "$f" in .ai/*) continue ;; esac
  [ -n "${MAPPED[$f]}" ] || echo "unmapped: $f"
done <<EOF3
$CHANGED
EOF3

exit 0
