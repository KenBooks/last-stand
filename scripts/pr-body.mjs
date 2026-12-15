// `npm run check:pr-body`: a PR's description held to the rules on pictures (`standards/prBody.mjs`). The workflow
// `pr-description.yml` runs it as the PR is opened, pushed to, edited, labelled or marked ready, passing the body in
// `PR_BODY` (never in the command line: it's the author's text), the labels and whether it's a draft. By hand:
// `npm run check:pr-body -- --pr 1465` reads the PR with the GitHub CLI.
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { bodyProblems } from './standards/prBody.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 2 ** 28 });

function readOptions() {
  const { values } = parseArgs({
    options: {
      base: { type: 'string', default: 'origin/main' },
      pr: { type: 'string' },
      labels: { type: 'string', default: '' },
      draft: { type: 'boolean', default: false },
    },
  });
  const labels = values.labels.split(',').map((label) => label.trim()).filter(Boolean);
  if (process.env.PR_BODY !== undefined) {
    const from = git('merge-base', values.base, 'HEAD').trim();
    const changed = git('diff', '--name-only', from, 'HEAD').split('\n').filter(Boolean);
    return { body: process.env.PR_BODY, changed, labels, draft: values.draft };
  }
  if (!values.pr) throw new Error('give --pr <number>, or the body in PR_BODY');
  const fields = 'body,files,labels,isDraft';
  const pr = JSON.parse(execFileSync('gh', ['pr', 'view', values.pr, '--json', fields], { encoding: 'utf8' }));
  return {
    body: pr.body, changed: pr.files.map((file) => file.path), labels: pr.labels.map((label) => label.name),
    draft: pr.isDraft,
  };
}

const problems = bodyProblems(readOptions());
const failures = problems.filter((problem) => !problem.warning);
for (const problem of problems) {
  const prefix = process.env.GITHUB_ACTIONS ? (problem.warning ? '::warning::' : '::error::') : '';
  console.log(`${prefix}PR description: ${problem.message}`);
}
if (failures.length) process.exitCode = 1;
else console.log('the PR\'s description keeps the rules on pictures');
