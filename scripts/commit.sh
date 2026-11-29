#!/usr/bin/env bash
# Issue workflow, step 2: commit the issue branch, push it (to the repo for a collaborator, else to the fork)
# and open the PR into main.
# Rerun after review changes: it commits, rebases and pushes to the same PR.
# Usage: scripts/commit.sh ["title" ["description"]]   (prompts for whatever is missing)
# The title is the commit message (and the PR title for a new PR); the description is only used for a new PR.
# See CONTRIBUTE.md.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

source scripts/remotes.sh

branch=$(git branch --show-current)
if [[ ! $branch =~ (^|/)issue-([0-9]+)$ ]]; then
  echo "Not on an issue branch (fix/issue-N): '$branch'" >&2
  exit 1
fi
num=${BASH_REMATCH[2]}

git fetch -q "$BASE"
dirty=$(git status --porcelain)
if [[ -z $dirty && $(git rev-list --count "$BASE/main"..HEAD) -eq 0 ]]; then
  echo "Nothing to commit or push." >&2
  exit 1
fi

npm run build
npm run check:pages

pr=$(gh pr list -R "$REPO" --head "$branch" --author @me --state open --json url -q '.[0].url // empty')
if [[ -z $pr ]]; then
  default=$(gh issue view "$num" -R "$REPO" --json title -q .title)
else
  default="Address review feedback"
fi

title=${1:-}
if [[ -z $title && ( -n $dirty || -z $pr ) ]]; then read -r -p "title [$default]: " title; fi
title=${title:-$default}
descr=${2:-}
if [[ -z $pr && $# -lt 2 ]]; then echo "descr (Ctrl-D to finish):"; descr=$(cat); fi

if [[ -n $dirty ]]; then
  git add -A
  git commit -q -m "$title"
fi

# main takes linear branches only (no merge commits).
if ! git rebase -q "$BASE/main"; then
  echo "Rebase conflict: resolve it, run git rebase --continue, then rerun this script." >&2
  exit 1
fi
git push -q --force-with-lease -u "$PUSH" "$branch"

if [[ -z $pr ]]; then
  # The closing keyword must be in the body (not the title) to link the PR and the issue.
  body="Closes #$num"
  if [[ -n $descr ]]; then body+=$'\n\n'"$descr"; fi
  pr=$(gh pr create -R "$REPO" --base main --head "$HEAD_OWNER$branch" --title "$title" --body "$body")
fi
echo "PR: $pr"
