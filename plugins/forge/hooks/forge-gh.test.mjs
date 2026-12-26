// Tests for forge-gh.mjs. Run with: node --test plugins/forge/hooks/
//
// The program runs as a process of its own, with a fake `gh` that answers `gh api` from a table of routes and writes down every
// call. compare-gh.mjs is the other half: it checks the shapes against the real gh.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classify, closingIssues, overRest } from './forge-gh.mjs';

const PROGRAM = path.join(path.dirname(fileURLToPath(import.meta.url)), 'forge-gh.mjs');
const SHA = 'a'.repeat(40);

const FAKE = `#!${process.execPath}
const fs = require('node:fs');
const dir = __dirname;
const args = process.argv.slice(2);
if (args[0] !== 'api') { console.log('REAL ' + JSON.stringify(args)); process.exit(3); }
const at = args.indexOf('-X');
const method = at > 0 ? args[at + 1] : 'GET';
const input = args.includes('--input') ? JSON.parse(fs.readFileSync(0, 'utf8')) : undefined;
const route = args[1].replace(/([?&])per_page=100(&page=\\d+)?/, '$1').replace(/[?&]$/, '');
const key = (method === 'GET' ? '' : method + ' ') + route;
fs.appendFileSync(dir + '/calls', JSON.stringify(input === undefined ? [key] : [key, input]) + '\\n');
const routes = JSON.parse(fs.readFileSync(dir + '/routes.json', 'utf8'));
let answer = routes[key];
if (Array.isArray(answer?.$turns)) {
  const n = fs.readFileSync(dir + '/calls', 'utf8').split('\\n').filter((l) => l && JSON.parse(l)[0] === key).length;
  answer = answer.$turns[Math.min(n, answer.$turns.length) - 1];
}
if (answer === undefined) answer = { $http: 404, message: 'Not Found' };
if (answer?.$http) { console.log(JSON.stringify({ message: answer.message, status: String(answer.$http) })); console.error('gh: ' + answer.message + ' (HTTP ' + answer.$http + ')'); process.exit(1); }
console.log(JSON.stringify(args.includes('--slurp') ? [answer] : answer));
`;

function setup(t, routes = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-gh-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  fs.writeFileSync(path.join(dir, 'gh'), FAKE, { mode: 0o755 });
  fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"commonjs"}');
  fs.writeFileSync(path.join(dir, 'routes.json'), JSON.stringify(routes));
  const env = { ...process.env, PATH: `${dir}${path.delimiter}${process.env.PATH}`, GH_REPO: '' };
  const run = (args, options = {}) => {
    const r = spawnSync(process.execPath, [PROGRAM, ...args], { encoding: 'utf8', cwd: dir, env: { ...env, ...options.env }, input: options.input ?? '' });
    return { ...r, json: () => JSON.parse(r.stdout) };
  };
  const calls = () => (fs.existsSync(path.join(dir, 'calls')) ? fs.readFileSync(path.join(dir, 'calls'), 'utf8').trim().split('\n').map(JSON.parse) : []);
  const writes = () => calls().filter(([key]) => /^[A-Z]+ /.test(key));
  const git = (...args) => assert.equal(spawnSync('git', args, { cwd: dir }).status, 0);
  return { dir, run, calls, writes, git };
}

const user = (login, type = 'User') => ({ login, type, id: login.length, node_id: `U_${login}` });
const repository = { full_name: 'o/r', default_branch: 'main', owner: user('o') };
const pull = (more = {}) => ({
  number: 5, node_id: 'PR_5', title: 'T', body: 'B', html_url: 'https://github.com/o/r/pull/5', state: 'open', draft: true, merged_at: null, user: user('ann'), labels: [],
  base: { ref: 'main', repo: repository }, head: { ref: 'feat', sha: SHA, repo: repository }, mergeable: true, requested_reviewers: [], requested_teams: [], ...more,
});
const issueOf = (more = {}) => ({ number: 7, id: 700, node_id: 'I_7', title: 'I', body: null, html_url: 'https://github.com/o/r/issues/7', state: 'open', user: user('ann'), labels: [], milestone: null, comments: 0, assignees: [], ...more });
const P = 'repos/o/r/pulls/5';
const I = 'repos/o/r/issues/7';

test('overRest: in a cloud session, or when a test asks for it', () => {
  assert.equal(overRest({ CLAUDE_CODE_REMOTE: 'true' }), true);
  assert.equal(overRest({ FORGE_GH_REST: '1' }), true);
  for (const env of [{}, { CLAUDE_CODE_REMOTE: 'false' }, { FORGE_GH_REST: '0' }]) assert.equal(overRest(env), false);
});

test('what it does not answer goes to the real gh with the arguments, the output and the exit code intact', (t) => {
  const f = setup(t);
  for (const args of [['run', 'list', '-L', '1'], ['pr', 'diff', '5'], ['--version']]) {
    const r = f.run(args);
    assert.equal(r.stdout, `REAL ${JSON.stringify(args)}\n`);
    assert.equal(r.status, 3);
  }
  assert.equal(classify(['api', 'repos/o/r']), 'real');
  assert.equal(classify(['api', '--paginate', 'graphql']), 'graphql');
});

test('the launcher on PATH is not taken for the real gh', (t) => {
  const f = setup(t);
  const launcher = path.join(f.dir, 'launcher');
  fs.mkdirSync(launcher);
  fs.writeFileSync(path.join(launcher, 'gh'), `#!/bin/sh\nexec node '${PROGRAM}' "$@"\n`, { mode: 0o755 });
  const r = f.run(['run', 'list'], { env: { PATH: [launcher, f.dir, process.env.PATH].join(path.delimiter) } });
  assert.equal(r.stdout, 'REAL ["run","list"]\n');
});

test('an unknown flag, field, template or document is refused before anything is asked', (t) => {
  const f = setup(t);
  for (const [args, message] of [
    [['pr', 'view', '5', '-R', 'o/r', '--web'], /--web/],
    [['pr', 'view', '5', '-R', 'o/r', '--json', 'number,autoMergeRequest'], /autoMergeRequest/],
    [['pr', 'view', '5', '-R', 'o/r', '--json', 'constructor'], /constructor/],
    [['pr', 'view', '5', '-R', 'o/r', '--jq', '.x'], /--json/],
    [['pr', 'view', '5', '-R', 'o/r', '--json', 'body', '--template', '{{range .x}}{{end}}'], /template/],
    [['pr', 'edit', '5', '-R', 'o/r', '--attach', 'x.png'], /--attach/],
    [['pr', 'view', '5', '-R', 'nonsense'], /OWNER\/REPO/],
    [['pr', 'list', '-R', 'o/r', '--state', 'odd'], /odd/],
    [['pr', 'checks', '5', '-R', 'o/r'], /--json/],
    [['issue', 'edit', '7', '-R', 'o/r'], /nothing to change/],
    [['api', 'graphql', '-f', 'query=query { viewer { login } }'], /GraphQL document/],
    [['api', 'graphql', '-f', 'query=mutation($id: ID!) { mergePullRequest(input: {pullRequestId: $id}) { clientMutationId } }', '-f', 'id=x'], /GraphQL document/],
    [['api', 'graphql', '-f', 'query=query($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { pullRequest(number: $number) { reviewThreads(first: 1) { nodes { id diffSide } } } } }'], /diffSide/],
  ]) {
    const r = f.run(args);
    assert.equal(r.status, 1, args.join(' '));
    assert.equal(r.stdout, '');
    assert.match(r.stderr, message);
  }
  assert.deepEqual(f.calls(), []);
});

test('--help lists its own flags, so /forge:verify sees that --attach is not there', (t) => {
  const r = setup(t).run(['pr', 'edit', '--help']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /--body-file/);
  assert.doesNotMatch(r.stdout, /--attach/);
});

test('pr view: fields, --jq and --template print as gh does', (t) => {
  const f = setup(t, { [P]: pull({ user: user('dependabot[bot]', 'Bot'), body: 'one\ntwo' }) });
  const view = (...args) => f.run(['pr', 'view', '5', '-R', 'o/r', ...args]);
  assert.deepEqual(view('--json', 'number,state,isDraft,headRefOid,author,isCrossRepository,mergeable').json(), {
    number: 5, state: 'OPEN', isDraft: true, headRefOid: SHA, author: { is_bot: true, login: 'app/dependabot' }, isCrossRepository: false, mergeable: 'MERGEABLE',
  });
  assert.equal(view('--json', 'mergedAt,number,labels', '-q', '.mergedAt, .number, .labels').stdout, '\n5\n[]\n');
  assert.equal(view('--json=body', '--jq=.body').stdout, 'one\ntwo\n');
  assert.equal(view('--json', 'body', '--template', '{{.body}}').stdout, 'one\ntwo', 'a template adds no line break');
  assert.equal(view('--json', 'body', '--jq', '.[').status, 1);
});

test('pr view: a number, #number, address or branch; a missing one is an error', (t) => {
  const f = setup(t, { [P]: pull(), 'repos/o/r/pulls?state=all&head=o%3Afeat': [{ number: 4, state: 'closed' }, { number: 5, state: 'open' }] });
  for (const target of ['5', '#5', 'https://github.com/o/r/pull/5', 'https://github.com/o/r/pull/5/files', 'feat']) {
    assert.equal(f.run(['pr', 'view', target, '-R', 'o/r', '--json', 'number', '-q', '.number']).stdout, '5\n', target);
  }
  const missing = f.run(['pr', 'view', '9', '-R', 'o/r', '--json', 'number']);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /Could not resolve/);
});

test('without -R the repository comes from the git remotes, on any host, and is never guessed', (t) => {
  const f = setup(t, { 'repos/o/r': { ...repository, private: true } });
  const name = () => f.run(['repo', 'view', '--json', 'nameWithOwner,visibility', '-q', '.nameWithOwner + " " + .visibility']);
  f.git('init', '-q');
  assert.match(name().stderr, /no git remote/);
  f.git('remote', 'add', 'origin', 'http://local_proxy@127.0.0.1:4000/git/o/r');
  assert.equal(name().stdout, 'o/r PRIVATE\n');
  f.git('remote', 'add', 'fork', 'git@github.com:me/r.git');
  assert.match(name().stderr, /several repositories/);
  f.git('config', 'remote.origin.gh-resolved', 'base');
  assert.equal(name().stdout, 'o/r PRIVATE\n');
  assert.equal(f.run(['repo', 'view', 'o/r', '--json', 'nameWithOwner', '-q', '.nameWithOwner']).stdout, 'o/r\n');
});

test('pr list: --head matches the branch name, forks too, and states are told apart', (t) => {
  const f = setup(t, {
    'repos/o/r/pulls?state=all': [pull(), pull({ number: 6, state: 'closed', head: { ref: 'feat', sha: SHA, repo: { full_name: 'me/r' } } }), pull({ number: 8, head: { ref: 'other', sha: SHA, repo: null } })],
    'repos/o/r/pulls?state=closed': [pull({ number: 1, state: 'closed' }), pull({ number: 2, state: 'closed', merged_at: 'x' })],
  });
  const list = (...args) => f.run(['pr', 'list', '-R', 'o/r', ...args, '--json', 'number,state,isCrossRepository']).json();
  assert.deepEqual(list('--state', 'all', '--head', 'feat'), [{ number: 5, state: 'OPEN', isCrossRepository: false }, { number: 6, state: 'CLOSED', isCrossRepository: true }]);
  assert.deepEqual(list('--state', 'merged').map((p) => p.number), [2]);
  assert.deepEqual(list('--state', 'closed').map((p) => p.number), [1]);
  assert.deepEqual(list('--state', 'all', '--limit', '1').map((p) => p.number), [5]);
});

const check = (name, more = {}) => ({ id: Math.random(), name, status: 'completed', conclusion: 'success', details_url: `u/${name}`, started_at: '2026-01-01T00:00:00Z', completed_at: 'c', check_suite: { id: 1 }, ...more });
const checkRoutes = (runs, statuses = []) => ({
  [P]: pull(), [`repos/o/r/commits/${SHA}/check-runs`]: { check_runs: runs }, [`repos/o/r/commits/${SHA}/status`]: { statuses },
  [`repos/o/r/actions/runs?head_sha=${SHA}`]: { workflow_runs: [{ check_suite_id: 1, name: 'CI', event: 'push', path: 'ci.yml' }, { check_suite_id: 2, name: 'Copilot', event: 'dynamic', path: 'dynamic/agents/x' }] },
});

test('pr checks: gh\'s buckets, only the newest run of a name, and statuses', (t) => {
  const f = setup(t, checkRoutes(
    [
      check('old', { conclusion: 'failure' }), check('old', { started_at: '2026-01-02T00:00:00Z' }), check('skip', { conclusion: 'skipped' }), check('stop', { conclusion: 'cancelled' }),
      check('late', { conclusion: 'timed_out' }), check('run', { status: 'in_progress', conclusion: null }), check('stale', { conclusion: 'stale' }), check('agent', { check_suite: { id: 2 } }),
    ],
    [{ context: 'forge/verify', state: 'pending', target_url: null }, { context: 'forge/verify', state: 'success' }],
  ));
  const r = f.run(['pr', 'checks', '5', '-R', 'o/r', '--json', 'name,state,bucket']);
  assert.equal(r.status, 0);
  assert.deepEqual(r.json().map((c) => `${c.name} ${c.state} ${c.bucket}`), [
    'old SUCCESS pass', 'skip SKIPPED skipping', 'stop CANCELLED cancel', 'late TIMED_OUT fail', 'run IN_PROGRESS pending', 'stale STALE pending', 'forge/verify PENDING pending',
  ]);
  const rollup = f.run(['pr', 'view', '5', '-R', 'o/r', '--json', 'statusCheckRollup']).json().statusCheckRollup;
  assert.equal(rollup.filter((c) => c.name === 'old').length, 2);
});

test('pr checks: none at all is an error, as in gh', (t) => {
  const r = setup(t, checkRoutes([])).run(['pr', 'checks', '5', '-R', 'o/r', '--json', 'name']);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no checks reported on the 'feat' branch/);
});

test('reviewDecision: from the rules and the newest review of each person who counts', (t) => {
  const review = (login, state, author_association = 'MEMBER') => ({ user: user(login), state, author_association });
  const rule = (count, owners = false) => [{ type: 'pull_request', parameters: { required_approving_review_count: count, require_code_owner_review: owners } }];
  const none = { protected: false };
  const decide = (rules, branch, protection, reviews) => {
    const f = setup(t, { [P]: pull(), 'repos/o/r/rules/branches/main': rules, 'repos/o/r/branches/main': branch, 'repos/o/r/branches/main/protection': protection, [`${P}/reviews`]: reviews });
    return f.run(['pr', 'view', '5', '-R', 'o/r', '--json', 'reviewDecision', '-q', '.reviewDecision']).stdout.trim();
  };
  assert.equal(decide([], none, undefined, [review('bo', 'APPROVED')]), '');
  assert.equal(decide(rule(1), none, undefined, []), 'REVIEW_REQUIRED');
  assert.equal(decide(rule(1), none, undefined, [review('bo', 'APPROVED'), review('bo', 'COMMENTED')]), 'APPROVED');
  assert.equal(decide(rule(1), none, undefined, [review('bo', 'APPROVED'), review('bo', 'DISMISSED')]), 'REVIEW_REQUIRED');
  assert.equal(decide(rule(1), none, undefined, [review('bo', 'APPROVED', 'NONE')]), 'REVIEW_REQUIRED');
  assert.equal(decide(rule(1), none, undefined, [review('bo', 'APPROVED'), review('cyd', 'CHANGES_REQUESTED')]), 'CHANGES_REQUESTED');
  assert.equal(decide(rule(1, true), none, undefined, [review('bo', 'APPROVED')]), 'UNKNOWN');
  assert.equal(decide([], { protected: true }, { required_pull_request_reviews: { required_approving_review_count: 2 } }, [review('bo', 'APPROVED')]), 'REVIEW_REQUIRED');
  assert.equal(decide([], { protected: true }, { $http: 404, message: 'Branch not protected' }, []), '');
  assert.equal(decide([], { protected: true }, { $http: 404, message: 'Not Found' }, []), 'UNKNOWN');
  assert.equal(decide({ $http: 403, message: 'no' }, none, undefined, []), 'UNKNOWN');
});

test('closingIssues: GitHub\'s keywords, outside comments and code', () => {
  const of = (body) => closingIssues(body, 'o/r').map((i) => `${i.repo}#${i.number}`);
  assert.deepEqual(of('Closes #1, fixes: #2\nResolved a/b#3 and close https://github.com/c/d/issues/4. FIXED #1'), ['o/r#1', 'o/r#2', 'a/b#3', 'c/d#4']);
  assert.deepEqual(of('See #1. Part of #2. foreclose #3. Closes PR 4. closes #5a'), []);
  assert.deepEqual(of('<!-- closes #1 -->\n`closes #2`\n```\ncloses #3\n```\n~~~sh\ncloses #4\n~~~\ncloses #5\n```\ncloses #6'), ['o/r#5']);
  assert.deepEqual(of(null), []);
  // A backtick that opens no code span hides nothing after its paragraph, list item or table row, and code can quote a comment.
  for (const before of ['A stray ` here.\n\n', 'A stray ` here.\r\n\r\n', '| a \\` b |\n\n', 'an escaped \\` and ', '- a ` b\n- ', '| a ` b |\n', 'writes `<!-- x` first\n\n', '```sh\necho "`<!--"\n```\n'])
    assert.deepEqual(of(`${before}Closes #5\n\n- commit: \`abc\``), ['o/r#5'], before);
  assert.deepEqual(of('`` a ` closes #1 ``, `two\nlines closes #2`, <!-- ` closes #3 --> closes #4 `x`'), ['o/r#4']);
  // A fenced block inside a quote or a list item is code too.
  for (const block of ['> ```\n> closes #1\n> ```\n', '1. a\n\n    ```\n    closes #1\n    ```\n', '- ```sh\n  closes #1\n  ```\n', '> - ~~~\n>   closes #1\n>   ~~~\n'])
    assert.deepEqual(of(`${block}\nCloses #5`), ['o/r#5'], block);
});

test('closingIssuesReferences: Issues only, and only on the default branch', (t) => {
  const routes = { [P]: pull({ body: 'Closes #7, closes #8, closes #9, closes a/b#3' }), [I]: issueOf(), 'repos/o/r/issues/8': issueOf({ number: 8, pull_request: {} }) };
  const read = (r) => setup(t, r).run(['pr', 'view', '5', '-R', 'o/r', '--json', 'closingIssuesReferences', '-q', '.closingIssuesReferences|map(.url)']);
  const r = read(routes);
  assert.deepEqual(r.json(), ['https://github.com/o/r/issues/7', 'https://github.com/a/b/issues/3']);
  assert.match(r.stderr, /by hand/);
  assert.deepEqual(read({ ...routes, [P]: pull({ body: 'Closes #7', base: { ref: 'dev', repo: repository } }) }).json(), []);
});

test('issue view: links, type and the PRs that close it', (t) => {
  const from = (number, body, more = {}) => ({ event: 'cross-referenced', source: { issue: { number, body, node_id: `PR_${number}`, state: 'open', html_url: `https://github.com/o/r/pull/${number}`, pull_request: { merged_at: null }, repository: { full_name: 'o/r' }, ...more } } });
  const f = setup(t, {
    [I]: issueOf({ type: { node_id: 'IT', name: 'Bug', description: null, color: 'red' }, milestone: { number: 1, title: 'M', description: null, due_on: null } }),
    [`${I}/parent`]: issueOf({ number: 1, state: 'closed' }), [`${I}/sub_issues`]: [], [`${I}/dependencies/blocked_by`]: [issueOf({ number: 2 })],
    [`${I}/timeline`]: [from(5, 'Closes #7'), from(6, 'See #7'), from(8, 'Closes #7', { state: 'closed' }), from(9, 'Closes #7', { pull_request: undefined }), { event: 'labeled' }],
    [P]: pull(),
  });
  const v = f.run(['issue', 'view', '7', '-R', 'o/r', '--json', 'issueType,milestone,parent,subIssues,blockedBy,closedByPullRequestsReferences,body']).json();
  assert.deepEqual(v.issueType, { id: 'IT', name: 'Bug', description: '', color: 'RED' });
  assert.deepEqual(v.milestone, { number: 1, title: 'M', description: '', dueOn: null });
  assert.equal(v.parent.state, 'CLOSED');
  assert.deepEqual(v.subIssues, { nodes: [], totalCount: 0 });
  assert.deepEqual(v.blockedBy.nodes.map((i) => i.number), [2]);
  assert.deepEqual(v.closedByPullRequestsReferences.map((p) => p.number), [5]);
  assert.equal(v.body, '');
});

test('issue list leaves pull requests out', (t) => {
  const f = setup(t, { 'repos/o/r/issues?state=all': [issueOf(), issueOf({ number: 8, pull_request: {} })] });
  assert.equal(f.run(['issue', 'list', '-R', 'o/r', '--state', 'all', '--json', 'number', '-q', 'map(.number)']).stdout, '[7]\n');
});

test('search issues: one search that names both kinds', (t) => {
  const q = encodeURIComponent('( a "b c" ) repo:o/r (is:issue OR is:pr)');
  const f = setup(t, { [`search/issues?advanced_search=true&q=${q}`]: { items: [issueOf(), issueOf({ number: 8, state: 'closed', pull_request: { merged_at: 'x' } })] } });
  const r = f.run(['search', 'issues', 'a', 'b c', '--repo', 'o/r', '--include-prs', '--limit', '5', '--json', 'number,state,isPullRequest']);
  assert.deepEqual(r.json(), [{ number: 7, state: 'open', isPullRequest: false }, { number: 8, state: 'merged', isPullRequest: true }], r.stderr);
});

test('issue edit looks everything up before it writes', (t) => {
  const routes = {
    [I]: issueOf(), 'repos/o/r/issues/2': issueOf({ number: 2, id: 200 }), 'repos/o/r/labels/bug': { name: 'bug' }, 'repos/o/r/milestones?state=all': [{ number: 3, title: 'M' }], 'repos/o/r/issue-types': [{ name: 'Bug' }],
    [`PATCH ${I}`]: {}, [`POST ${I}/labels`]: [], 'POST repos/o/r/issues/2/sub_issues': {}, [`POST ${I}/dependencies/blocked_by`]: {},
  };
  const f = setup(t, routes);
  const edit = (...args) => f.run(['issue', 'edit', '7', '-R', 'o/r', ...args]);
  for (const args of [['--add-label', 'bug,typo'], ['--milestone', 'X'], ['--type', 'X'], ['--parent', '99'], ['--add-blocked-by', '99']]) {
    assert.equal(edit('--body', 'new', ...args).status, 1, args.join(' '));
    assert.deepEqual(f.writes(), [], args.join(' '));
  }
  assert.equal(edit('--body-file', '-').status, 0, 'an empty body is a body');
  const r = edit('--add-label', 'bug', '--milestone', 'm', '--type', 'bug', '--parent', '2', '--add-blocked-by', '2');
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(f.writes(), [
    [`PATCH ${I}`, { body: '' }],
    [`PATCH ${I}`, { milestone: 3, type: 'Bug' }],
    [`POST ${I}/labels`, { labels: ['bug'] }],
    ['POST repos/o/r/issues/2/sub_issues', { sub_issue_id: 700, replace_parent: true }],
    [`POST ${I}/dependencies/blocked_by`, { issue_id: 200 }],
  ]);
});

test('pr create, edit and comment send the text as it is', (t) => {
  const f = setup(t, { [P]: pull(), 'POST repos/o/r/pulls': pull(), [`PATCH ${P}`]: pull(), 'POST repos/o/r/issues/5/comments': { html_url: 'c' } });
  const text = '日本語 "q" $x `y`\n\n';
  assert.equal(f.run(['pr', 'create', '-R', 'o/r', '--draft', '--base', 'main', '--head', 'feat', '--title', 'T', '--body-file', '-'], { input: text }).stdout, 'https://github.com/o/r/pull/5\n');
  assert.equal(f.run(['pr', 'edit', '5', '-R', 'o/r', '--body-file', '-'], { input: text }).status, 0);
  assert.equal(f.run(['pr', 'comment', '5', '-R', 'o/r', '--body-file', '-'], { input: text }).stdout, 'c\n');
  assert.deepEqual(f.writes(), [
    ['POST repos/o/r/pulls', { title: 'T', body: text, base: 'main', head: 'feat', draft: true }], [`PATCH ${P}`, { body: text }], ['POST repos/o/r/issues/5/comments', { body: text }],
  ]);
  assert.equal(f.run(['pr', 'edit', '5', '-R', 'o/r', '--body-file', 'missing.md']).status, 1);
  assert.equal(f.writes().length, 3);
});

test('pr ready uses the cloud route, and believes only what it reads back', (t) => {
  const ready = `POST ${P}/ccr/ready_for_review`;
  const good = setup(t, { [P]: { $turns: [pull(), pull({ draft: false })] }, [ready]: {} });
  assert.equal(good.run(['pr', 'ready', '5', '-R', 'o/r']).status, 0);
  assert.deepEqual(good.writes().map(([k]) => k), [ready]);
  assert.equal(setup(t, { [P]: pull(), [ready]: {} }).run(['pr', 'ready', '5', '-R', 'o/r']).status, 1);
  const already = setup(t, { [P]: pull({ draft: false }) });
  assert.equal(already.run(['pr', 'ready', '5', '-R', 'o/r']).status, 0);
  assert.deepEqual(already.writes(), []);
  assert.match(setup(t, { [P]: pull() }).run(['pr', 'ready', '5', '-R', 'o/r']).stderr, /cloud session/);
});

test('pr merge: only a named PR at a named commit, and never later', (t) => {
  const route = `PUT ${P}/merge`;
  const f = setup(t, { [P]: pull(), [route]: { merged: true, sha: 'b' } });
  const merge = (...args) => f.run(['pr', 'merge', ...args, '-R', 'o/r']);
  for (const args of [
    ['--squash', '--match-head-commit', SHA], ['feat', '--squash', '--match-head-commit', SHA], ['5', '--squash'], ['5', '--squash', '--match-head-commit', 'abc'], ['5', '--match-head-commit', SHA],
    ['5', '--squash', '--rebase', '--match-head-commit', SHA], ['5', '--squash', '--auto', '--match-head-commit', SHA], ['5', '--squash', '--admin', '--match-head-commit', SHA],
  ]) assert.equal(merge(...args).status, 1, args.join(' '));
  assert.deepEqual(f.writes(), []);
  const done = merge('5', '--squash', '--delete-branch', '--subject', 'S', '--match-head-commit', SHA);
  assert.equal(done.status, 0);
  assert.match(done.stderr, /not deleted/);
  assert.deepEqual(f.writes(), [[route, { merge_method: 'squash', sha: SHA, commit_title: 'S' }]]);
  const moved = setup(t, { [route]: { $http: 409, message: 'Head branch was modified' } }).run(['pr', 'merge', '5', '-R', 'o/r', '--squash', '--match-head-commit', SHA]);
  assert.equal(moved.status, 1);
  assert.match(moved.stderr, /Head branch was modified/);
});

const QUERY = `query($owner: String!, $repo: String!, $number: Int!, $endCursor: String) {
  repository(owner: $owner, name: $repo) { pullRequest(number: $number) { reviewThreads(first: 100, after: $endCursor) {
    totalCount pageInfo { hasNextPage endCursor } nodes { id isResolved isOutdated path line comments(SIDE: 1) { totalCount nodes { databaseId createdAt body author { login __typename } } } } } } } }`;
const threadRoutes = () => ({
  [`${P}/ccr/review_threads`]: [{ resolved: false, outdated: true, path: 'a.js', line: null, comment_ids: [11, 12] }],
  [`${P}/comments`]: [{ id: 11, body: 'first', created_at: 'x', user: user('bo') }, { id: 12, body: 'last', created_at: 'y', user: user('cursor[bot]', 'Bot') }],
});

test('graphql: the review threads, with the first or the last comment', (t) => {
  const f = setup(t, threadRoutes());
  const ask = (side, ...more) => f.run(['api', 'graphql', ...more, '-f', `query=${QUERY.replace('SIDE', side)}`, '-F', 'owner=o', '-F', 'repo=r', '-F', 'number=5', '--jq', '.data.repository.pullRequest.reviewThreads']);
  const last = ask('last').json();
  assert.equal(last.totalCount, 1);
  assert.deepEqual(last.pageInfo, { hasNextPage: false, endCursor: null });
  const [thread] = last.nodes;
  assert.match(thread.id, /^[A-Za-z0-9_=-]+$/);
  assert.deepEqual({ ...thread, id: 0 }, {
    id: 0, isResolved: false, isOutdated: true, path: 'a.js', line: null, comments: { totalCount: 2, nodes: [{ databaseId: 12, createdAt: 'y', body: 'last', author: { login: 'cursor', __typename: 'Bot' } }] },
  });
  assert.equal(ask('first', '--paginate').json().nodes[0].comments.nodes[0].body, 'first');
});

test('graphql: resolving a thread answers with what GitHub shows afterwards', (t) => {
  const f = setup(t, { ...threadRoutes(), [`POST ${P}/ccr/comments/11/resolve`]: {} });
  const id = f.run(['api', 'graphql', '-f', `query=${QUERY.replace('SIDE', 'last')}`, '-F', 'owner=o', '-F', 'repo=r', '-F', 'number=5', '--jq', '.data.repository.pullRequest.reviewThreads.nodes[0].id']).stdout.trim();
  const resolve = (thread) => f.run(['api', 'graphql', '-f', 'query=mutation($id: ID!) { resolveReviewThread(input: {threadId: $id}) { thread { isResolved } } }', '-f', `id=${thread}`, '--jq', '.data.resolveReviewThread.thread.isResolved']);
  assert.equal(resolve(id).stdout, 'false\n');
  assert.deepEqual(f.writes().map(([k]) => k), [`POST ${P}/ccr/comments/11/resolve`]);
  assert.equal(resolve('PRRT_abc').status, 1);
  assert.equal(f.writes().length, 1);
});

test('auth status says how to connect when the proxy does not answer', (t) => {
  assert.equal(setup(t, { user: user('ann') }).run(['auth', 'status']).status, 0);
  const r = setup(t).run(['auth', 'status']);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /claude\.ai\/code/);
});
