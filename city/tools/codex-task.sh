#!/usr/bin/env bash
# Run a Codex task in an isolated worktree: tools/codex-task.sh <id>
# Reads .ai/tasks/<id>.md, works on branch codex/<id>, writes .ai/handoff/<id>.result.md.
set -euo pipefail
id="$1"; root="$(git rev-parse --show-toplevel)"
task="$root/.ai/tasks/$id.md"; [ -f "$task" ] || { echo "no $task"; exit 1; }
wt="${CODEX_WT:-/tmp/codex-wt}/$id"
if [ -n "${CODEX_RESUME:-}" ] && [ -d "$wt" ]; then resume="The previous run stopped on a usage limit: continue from the work already in this worktree (see git log / git diff)."
else resume=""; git -C "$root" worktree remove --force "$wt" 2>/dev/null || true
git -C "$root" worktree add -B "codex/$id" "$wt" HEAD; fi
mkdir -p "$wt/.ai/tasks" "$wt/.ai/handoff"; cp "$task" "$wt/.ai/tasks/"
# the map and deps are not in git: share them read-only by symlink (both are gitignored)
for d in city/build city/node_modules; do [ -e "$root/$d" ] && [ ! -e "$wt/$d" ] && ln -s "$root/$d" "$wt/$d"; done
cd "$wt"
imgs=(); for f in ${CODEX_IMAGES:-}; do imgs+=(-i "$f"); done # screenshots for visual reviews
codex exec ${CODEX_ARGS:--c model_reasoning_effort=medium} --sandbox workspace-write --skip-git-repo-check -C "$wt" "${imgs[@]}" -- \
  "Read AGENTS.md and .ai/NOTES.md, then do the task in .ai/tasks/$id.md. ${resume:-}
When done, write .ai/handoff/$id.result.md (what changed, files, how verified, open questions).
Do not run git commit (the wrapper commits for you), do not push, deploy, or touch secrets." </dev/null 2>&1 | tee -a "$root/.ai/handoff/$id.log"
git -C "$wt" add -A && git -C "$wt" -c user.name=Codex -c user.email=codex@local commit -qm "codex: $id${resume:+ (resumed)}" || true
cat "$wt/.ai/handoff/$id.result.md" 2>/dev/null || true
echo "--- diff: git diff HEAD...codex/$id"
git -C "$root" diff --stat "HEAD...codex/$id"
