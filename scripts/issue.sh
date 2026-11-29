#!/usr/bin/env bash
# Issue workflow, step 1: open an issue on the repo and start its branch off a fresh main.
# Usage: scripts/issue.sh ["title" ["description"]]   (prompts for whatever is missing)
# See CONTRIBUTE.md.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

source scripts/remotes.sh

if [[ -n $(git status --porcelain) ]]; then
  echo "Working tree is not clean: commit or stash first." >&2
  exit 1
fi

title=${1:-}
[[ -n $title ]] || read -r -p "title: " title
[[ -n $title ]] || { echo "A title is required." >&2; exit 1; }
if [[ $# -ge 2 ]]; then descr=$2; else echo "descr (Ctrl-D to finish):"; descr=$(cat); fi

# Sync before creating the issue, so a failure here doesn't leave an issue without a branch.
git switch -q main
git fetch -q "$BASE"
git merge -q --ff-only "$BASE/main"
# A fork's main mirrors the repo's.
if [[ $PUSH != "$BASE" ]]; then git push -q origin main; fi

url=$(gh issue create -R "$REPO" --title "$title" --body "$descr")
num=${url##*/}
branch="fix/issue-$num"
git switch -q -c "$branch"

prompt="Work on issue #$num: $url
You are on branch $branch, fresh off $BASE/main.

$title

$descr

When done, run scripts/commit.sh with the PR title and description (what changed, how it was tested) as its two arguments: it builds, commits, pushes and opens the PR. Don't commit or push any other way."

echo "Issue:  $url"
echo "Branch: $branch"
echo
echo "Prompt for Claude:"
echo "----"
echo "$prompt"
echo "----"
# Only copy for a human at a terminal: when an agent runs this, the prompt is already in its output.
if [[ -t 1 ]] && command -v pbcopy >/dev/null; then printf '%s' "$prompt" | pbcopy && echo "(copied to clipboard)"; fi
