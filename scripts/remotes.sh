# Sourced by issue.sh and commit.sh: where issues and PRs go, and where the branch is pushed.
# A collaborator (push access to the repo) pushes branches to the repo itself; anyone else pushes to a fork.
# Sets BASE (the remote of the repo PRs go into), REPO (its owner/name), PUSH (the remote branches go to)
# and HEAD_OWNER (the fork's "owner:" prefix for gh pr create --head, empty for a branch of the repo itself).

repo_of() { git remote get-url "$1" | sed -E 's#^.*github\.com[:/]##; s#\.git$##'; }

# A fork's clone has the repo as upstream; a clone of the repo itself has it as origin.
if git remote get-url upstream >/dev/null 2>&1; then BASE=upstream; else BASE=origin; fi
REPO=$(repo_of "$BASE")

if [[ $(gh api "repos/$REPO" --jq .permissions.push) == true ]]; then
  PUSH=$BASE
  HEAD_OWNER=""
elif [[ $BASE == origin ]]; then
  echo "No push access to $REPO: fork it and clone the fork (CONTRIBUTE.md)." >&2
  exit 1
else
  PUSH=origin
  HEAD_OWNER="$(repo_of origin | cut -d/ -f1):"
fi
