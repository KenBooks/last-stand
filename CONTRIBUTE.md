# Contributing

Contributions come in as pull requests into `main` of `VictorZakharov/last-stand`: you open an issue, fix it on a branch, and open a PR. Where the branch lives depends on your access:

- **Collaborators** (invited with Write access) clone the repo itself and push their branches to it. No fork.
- **Everyone else** works from a fork: a branch of your fork, a PR from it into `main`. Collaborators are invited from those who have contributed this way.

Not sure which you are? `gh api repos/VictorZakharov/last-stand --jq .permissions.push` prints `true` for a collaborator.

Two scripts automate the routine parts, `scripts/issue.sh` and `scripts/commit.sh`, and work either way: they push to the repo itself when you have push access, and to your fork otherwise.

Read [AGENTS.md](AGENTS.md) before changing code: it has the product rules (procedural everything, original names, UI that fits any screen) and what applies across the game. Every directory has an AGENTS.md of its own with the gotchas of its code: read the ones on the way to what you change (some areas also have notes in `docs/agents/`, which the AGENTS.md they came from says when to read).

## 1. One-time setup

You need `git`, Node.js and the [GitHub CLI](https://cli.github.com/).

1. Log in to the GitHub CLI:
   ```bash
   gh auth login
   ```
   With the browser login, it prints a one-time code in the terminal: open https://github.com/login/device and paste it there.
2. **Collaborator:** clone the repo itself:
   ```bash
   gh repo clone VictorZakharov/last-stand
   cd last-stand
   npm install
   ```
   Its one remote, `origin`, is the repo: you push your branches there and open PRs against it. A clone of a fork you made before becoming a collaborator works too (the scripts see the push access and push to `upstream`), but a fresh clone of the repo is simpler.

   **Outside contributor:** fork the repo and clone your fork:
   ```bash
   gh repo fork VictorZakharov/last-stand --clone
   cd last-stand
   npm install
   ```
   This creates `<you>/last-stand` on GitHub and clones it with two remotes: `origin` (your fork, you push here) and `upstream` (`VictorZakharov/last-stand`, you open PRs against it). If you forked on github.com instead, clone your fork and add the remote yourself:
   ```bash
   git remote add upstream git@github.com:VictorZakharov/last-stand.git
   ```
3. Check the remotes with `git remote -v`. The scripts open issues and PRs on `upstream` when there is one, else on `origin`.

Never commit to `main` (a fork's `main` is a mirror of the repo's). Work always happens on a branch.

## 2. Quick flow with the scripts

```bash
scripts/issue.sh     # open an issue, get a fix/issue-N branch and a prompt for Claude
# ...do the work, test it with npm run dev...
scripts/commit.sh    # build, commit, push the branch, open the PR, print its link
```

### `scripts/issue.sh ["title" ["description"]]`

Prompts for whatever you don't pass (end the description with Ctrl-D), then:

1. checks that the working tree is clean
2. fast-forwards `main` to the repo's `main` (and, from a fork, pushes it to your fork)
3. creates the issue on the repo
4. creates the branch `fix/issue-N` off `main`, where N is the new issue's number
5. prints a prompt for Claude to start on the issue (and copies it to the clipboard on macOS)

With Claude you can skip both scripts' prompts: start your message with `new issue:` and describe the issue. Claude runs `scripts/issue.sh` with a title and description, does the work, and runs `scripts/commit.sh` when it's done (see AGENTS.md).

### `scripts/commit.sh ["title" ["description"]]`

Run it on an issue branch (its name ends in `issue-N`). It:

1. runs `npm run build` and `npm run check:pages`, and stops if either fails
2. takes a title (the issue title by default) and, for a new PR, a description, prompting for whatever you don't pass (end the description with Ctrl-D)
3. commits all changes, using the title as the message (skipped when nothing is uncommitted)
4. rebases the branch onto the repo's `main` and pushes it: to the repo itself with push access, else to your fork
5. opens the PR into `main`, with `Closes #N` at the top of the body so the PR and the issue are linked
6. prints the PR link

After review comments, change the code and run it again: it commits, rebases and pushes to the same PR.

## 3. The whole flow by hand

This is what the scripts do, step by step, for a collaborator (a clone of the repo, `origin` the repo). From a fork, read `upstream` for the repo where it says `origin`, push your branch to `origin` (your fork), and open the PR with `--head <you>:fix/issue-N`.

1. **Sync `main`:**
   ```bash
   git switch main
   git pull --ff-only origin main
   ```
2. **Open an issue** (or pick an existing one) and comment that you're working on it:
   ```bash
   gh issue create -R VictorZakharov/last-stand
   ```
3. **Branch** off the fresh `main`, with the issue number in the name:
   ```bash
   git switch -c fix/issue-N
   ```
4. **Work and test.** Run `npm run dev` (http://localhost:5173) and play the change. Check UI changes at the sizes `src/ui/AGENTS.md` lists, phones and tablets among them. Before pushing:
   ```bash
   npm run build && npm run check:pages
   ```
5. **Commit and push** the branch:
   ```bash
   git add -A
   git commit -m "What the change does"
   git push -u origin fix/issue-N
   ```
6. **Open the PR** into `main`:
   ```bash
   gh pr create -R VictorZakharov/last-stand --base main --head fix/issue-N \
     --title "What the PR does" --body "Closes #N

   What changed and how you tested it."
   ```
7. **Review.** Push fixes as new commits on the same branch. When `main` moves on and your branch conflicts with it, rebase:
   ```bash
   git fetch origin
   git rebase origin/main
   git push --force-with-lease
   ```
8. **After the merge**, sync `main` and delete your local branch (the repo deletes merged branches by itself):
   ```bash
   git switch main
   git pull --ff-only origin main
   git branch -D fix/issue-N
   ```
   From a fork, also `git push origin main` and `git push origin --delete fix/issue-N`: merged branches are deleted automatically only in the repo itself.

## Rules and gotchas

- **Link the PR with `Closes #N` in its body.** A closing keyword in the title does nothing, and a PR never copies the issue text. With `Closes #N` in the body, the PR shows the issue under "Development", the issue shows the PR, and merging closes the issue.
- **Keep branches linear.** Rebase onto `main` and never merge `main` into your branch: the `branch-policy` check fails any PR that contains merge commits. A branch need not be up to date with `main` to merge, only free of conflicts.
- **The owner approves every merge.** A new push drops an earlier approval. A collaborator requests his review when the PR is ready, and re-requests it after pushing changes; a fork's PR he reviews as it comes.
- **Every PR gets a live preview** at `https://pr-N.ls.wellscoped.dev/`, linked from its "Dokci preview" check: a collaborator's on every push, drafts included; a fork's only once the maintainer has approved its checks on that commit. Add screenshots (and a short clip for anything that moves) to show your change. With gh 2.105 or later, attach them from the command line: `gh pr create --attach ./after.png` (or `gh pr edit`, `gh pr comment`) uploads each file and turns a `![After](./after.png)` in the body into the uploaded picture ([GitHub's docs](https://docs.github.com/en/github-cli/github-cli/attaching-files-with-github-cli)).
- **From a fork, every push waits for approval.** GitHub holds the workflow runs on a fork PR (the checks) until a maintainer approves them, for every push, not just your first PR. A collaborator's runs start by themselves.
- **Performance traces and bug reports** that players' games send are read with a token of your own (collaborators only): ask the owner for one (made in the traces dashboard's Readers section; it reads the traces and bug reports, not the dashboard), put `TRACES_TOKEN=<it>` in `tools/lab/traces.env` (ignored by git, never committed), then `npm run lab -- trace <code>` reads a trace (`--latest`, `--list`), and `curl -H "Authorization: Bearer <it>" https://ls.wellscoped.dev/traces/reports` the bug reports. They hold what players sent: keep what you read out of issues and PRs beyond what a fix needs.
- **One PR per feature.** Keep PRs focused.
