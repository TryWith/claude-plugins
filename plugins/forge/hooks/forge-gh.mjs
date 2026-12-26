// `gh` for a Claude Code cloud session, for the calls forge makes.
//
// The GitHub proxy of a cloud session refuses GraphQL, which `gh pr`, `gh issue`, `gh repo view` and others use, and
// lets REST through. This program answers those calls over `gh api` and prints what `gh` would print. forge-gh-setup.mjs
// makes the name `gh` run it, in the cloud only; forge-guard.mjs calls it directly there.
//
// Three kinds of call:
//   - answered here: the subcommands in COMMANDS, and `api graphql` with the two documents forge uses;
//   - handed to the real gh, unchanged: everything else, and every REST call of `gh api`;
//   - refused, exit 1: a command of COMMANDS with a flag, a --json field or a GraphQL document that is not known here. It never
//     leaves a field out and never guesses, so a skill that starts to use a new one fails where it can be seen.
//     skill-gh.test.mjs finds that before a release.
//
// Where the answer cannot be the same as gh's (compare-gh.mjs checks the rest against the real one):
//   - the Issues a PR closes, and the PRs that close an Issue, come from the closing keywords in PR bodies. A link made by hand on
//     GitHub is not seen, and each answer says so on stderr;
//   - `reviewDecision` is worked out from the reviews and the branch rules, and is UNKNOWN when the rules cannot be read;
//   - not given: a person's `name` in `author`, the reactions and the "minimized" state of a comment, the co-authors of a commit, the ids
//     of a linked repository;
//   - review threads and the draft mark use the proxy's own `ccr` routes, which exist in the cloud only.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const MAX_BUFFER = 256 * 1024 * 1024;
const NAME = '(?!-)[A-Za-z0-9._-]+';
const REPO = new RegExp(`^(?:(?:https?://)?github\\.com/)?(${NAME})/(${NAME}?)(?:\\.git)?/?$`, 'i');
const SHA = /^[0-9a-f]{40}$/i;

// True when `gh` calls must go over REST: in a cloud session, or when FORGE_GH_REST=1 asks for it for a test.
export function overRest(env = process.env) {
  return env.CLAUDE_CODE_REMOTE === 'true' || env.FORGE_GH_REST === '1';
}

class GhError extends Error {
  constructor(message, http = null) {
    super(message);
    this.http = http;
  }
}
const fail = (message) => {
  throw new GhError(message);
};

// ---------------------------------------------------------------- the real gh, REST, jq, git

// The first `gh` on PATH that is not the launcher of forge-gh-setup.mjs, which is a short script that names this file.
export function realGh(env = process.env) {
  for (const dir of (env.PATH ?? '').split(path.delimiter)) {
    if (!dir) continue;
    const file = path.join(dir, 'gh');
    try {
      const stat = fs.statSync(file);
      if (!stat.isFile() || !(stat.mode & 0o111)) continue;
      if (stat.size < 4096 && fs.readFileSync(file, 'utf8').includes('forge-gh.mjs')) continue;
      return file;
    } catch {
      // not there
    }
  }
  return null;
}

function runGh(args, input) {
  const gh = realGh();
  if (!gh) fail('gh is not installed');
  const r = spawnSync(gh, args, { encoding: 'utf8', input: input ?? '', maxBuffer: MAX_BUFFER, env: { ...process.env, GH_PROMPT_DISABLED: '1' } });
  if (r.error) fail(`gh could not be run: ${r.error.message}`);
  return r;
}

// One REST call. `body` is sent as JSON. With `pages`, every page is read and an array of pages is returned.
function rest(route, { method = 'GET', body, pages = false } = {}) {
  const args = ['api', route];
  if (method !== 'GET') args.push('-X', method);
  if (pages) args.push('--paginate', '--slurp');
  if (body !== undefined) args.push('--input', '-');
  const r = runGh(args, body === undefined ? undefined : JSON.stringify(body));
  if (r.status !== 0) {
    const text = (r.stderr || r.stdout || `exit ${r.status}`).trim();
    const code = text.match(/\(HTTP (\d{3})\)/) ?? (r.stdout || '').match(/"status":\s*"(\d{3})"/);
    throw new GhError(text.replace(/^gh: /, ''), code ? Number(code[1]) : null);
  }
  if (r.stdout.trim() === '') return null;
  try {
    return JSON.parse(r.stdout);
  } catch {
    return fail(`the answer of ${route} is not JSON`);
  }
}

const withQuery = (route, query) => route + (route.includes('?') ? '&' : '?') + query;
const all = (route, key) => rest(withQuery(route, 'per_page=100'), { pages: true }).flatMap((page) => (key ? page[key] : page) ?? []);

// The first `limit` items that `keep` accepts, reading only as many pages as that takes.
function firstItems(route, limit, keep = () => true, key) {
  const items = [];
  for (let page = 1; items.length < limit; page++) {
    const answer = rest(withQuery(route, `per_page=100&page=${page}`));
    const batch = (key ? answer[key] : answer) ?? [];
    items.push(...batch.filter(keep));
    if (batch.length < 100) break;
  }
  return items.slice(0, limit);
}

const notFoundAs = (value, read) => {
  try {
    return read();
  } catch (error) {
    if (error instanceof GhError && error.http === 404) return value;
    throw error;
  }
};

// gh's own jq prints null as an empty line, a string raw and anything else on one line.
function applyJq(expression, value) {
  const filter = `(${expression}\n) | if . == null then "" else . end`;
  const r = spawnSync('jq', ['-r', '-c', filter], { encoding: 'utf8', input: JSON.stringify(value), maxBuffer: MAX_BUFFER });
  if (r.error) fail(`jq could not be run: ${r.error.message}`);
  if (r.status !== 0) fail(`jq: ${r.stderr.trim()}`);
  return r.stdout;
}

const git = (args) => {
  const r = spawnSync('git', args, { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
};

// ---------------------------------------------------------------- flags

const V = 'value';
const B = 'bool';
const L = 'list';
const F = 'field'; // key=value, gathered in flags.fields; --field also reads @file
const COMMON = { '--repo': V, '-R': '--repo' };
const JSON_FLAGS = { '--json': L, '--jq': V, '-q': '--jq' };
const TEMPLATE = { '--template': V, '-t': '--template' };

function parseFlags(spec, args, name) {
  const flags = {};
  const words = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--') {
      words.push(...args.slice(i + 1));
      break;
    }
    if (!arg.startsWith('-') || arg === '-') {
      words.push(arg);
      continue;
    }
    let flag = arg;
    let value = null;
    if (arg.startsWith('--') && arg.includes('=')) {
      flag = arg.slice(0, arg.indexOf('='));
      value = arg.slice(flag.length + 1);
    } else if (!arg.startsWith('--') && arg.length > 2) {
      flag = arg.slice(0, 2);
      value = arg.slice(2).replace(/^=/, '');
    }
    let kind = spec[flag];
    if (kind?.startsWith('--')) {
      flag = kind;
      kind = spec[flag];
    }
    if (!kind) fail(`forge's gh for the cloud does not know the flag ${flag} of \`gh ${name}\``);
    if (kind === B) {
      if (value !== null && value !== 'true' && value !== 'false') fail(`${flag} takes no value`);
      flags[flag] = value !== 'false';
      continue;
    }
    if (value === null) {
      if (i + 1 >= args.length) fail(`flag needs an argument: ${flag}`);
      value = args[++i];
    }
    if (kind === F) {
      const at = value.indexOf('=');
      if (at < 1) fail(`field ${JSON.stringify(value)} requires a value separated by an '=' sign`);
      const text = value.slice(at + 1);
      (flags.fields ??= {})[value.slice(0, at)] = flag === '--field' && text.startsWith('@') ? readText(text.slice(1)) : text;
    } else if (kind === L) flags[flag] = [...(flags[flag] ?? []), ...value.split(',').map((x) => x.trim())];
    else flags[flag] = value;
  }
  return { flags, words };
}

function limitOf(flags, fallback) {
  const text = flags['--limit'] ?? String(fallback);
  if (!/^[1-9]\d*$/.test(text)) fail(`invalid limit: ${text}`);
  return Number(text);
}

function readText(file) {
  try {
    return fs.readFileSync(file === '-' ? 0 : file, 'utf8');
  } catch (error) {
    return fail(`cannot read ${file}: ${error.message}`);
  }
}

// The body given by --body or --body-file, or undefined.
function bodyOf(flags) {
  if (flags['--body'] !== undefined && flags['--body-file'] !== undefined) fail('specify only one of --body or --body-file');
  return flags['--body-file'] !== undefined ? readText(flags['--body-file']) : flags['--body'];
}

const atMostOne = (words, name) => {
  if (words.length > 1) fail(`\`gh ${name}\` takes one argument, got ${words.length}`);
  return words[0];
};

// ---------------------------------------------------------------- the repository and the target

function parseRepo(text) {
  const m = REPO.exec(text ?? '');
  if (!m) fail(`expected the "OWNER/REPO" format, got ${JSON.stringify(text)}`);
  return `${m[1]}/${m[2]}`;
}

// Without -R and GH_REPO: the repository of the git remotes. The remote of a cloud session can be a proxy on another
// host, so only the end of the address counts. Several different repositories are an error, not a guess.
function repoOf(flags) {
  const given = flags['--repo'] ?? process.env.GH_REPO;
  if (given) return parseRepo(given);
  const found = new Map();
  for (const line of (git(['config', '--get-regexp', '^remote\\..*\\.(url|gh-resolved)$']) ?? '').split('\n')) {
    const m = /^remote\.(.*)\.(url|gh-resolved) (.*)$/.exec(line);
    if (!m) continue;
    const remote = found.get(m[1]) ?? {};
    remote[m[2]] = m[3];
    found.set(m[1], remote);
  }
  const names = new Map();
  for (const remote of found.values()) {
    const m = new RegExp(`[:/](${NAME})/(${NAME}?)(?:\\.git)?/?$`).exec(remote.url ?? '');
    const name = m ? `${m[1]}/${m[2]}` : null;
    if (remote['gh-resolved']) {
      const chosen = remote['gh-resolved'] === 'base' ? name : parseRepo(remote['gh-resolved']);
      if (chosen) return chosen;
    }
    if (name) names.set(name.toLowerCase(), name);
  }
  if (names.size === 1) return [...names.values()][0];
  return fail(
    names.size === 0
      ? 'no git remote of this directory names a GitHub repository; pass -R <owner>/<repo>'
      : `the git remotes name several repositories (${[...names.values()].join(', ')}); pass -R <owner>/<repo>`,
  );
}

// A number, #number or address → { repo, number }; null for any other text.
function targetOf(text, flags) {
  if (/^#?[1-9]\d*$/.test(text ?? '')) return { repo: repoOf(flags), number: Number(text.replace('#', '')) };
  const m = new RegExp(`^https://github\\.com/(${NAME})/(${NAME})/(?:pull|issues)/([1-9]\\d*)(?:[/?#].*)?$`, 'i').exec(text ?? '');
  return m ? { repo: `${m[1]}/${m[2]}`, number: Number(m[3]) } : null;
}

const pullsOfBranch = (repo, branch, state) => `repos/${repo}/pulls?state=${state}&head=${encodeURIComponent(`${repo.split('/')[0]}:${branch}`)}`;

// The PR of a command: its number or address, a branch name, or with nothing the current branch.
function findPr(word, flags) {
  const target = targetOf(word, flags);
  if (target) {
    const pr = notFoundAs(null, () => rest(`repos/${target.repo}/pulls/${target.number}`));
    return { repo: target.repo, pr: pr ?? fail(`Could not resolve to a PullRequest with the number of ${target.number}.`) };
  }
  const branch = word ?? git(['branch', '--show-current']);
  if (!branch) fail('could not determine the current branch; name the pull request');
  const repo = repoOf(flags);
  const found = rest(pullsOfBranch(repo, branch, 'all')) ?? [];
  const hit = found.find((p) => p.state === 'open') ?? found[0];
  if (!hit) fail(`no pull requests found for branch "${branch}"`);
  return { repo, pr: rest(`repos/${repo}/pulls/${hit.number}`) };
}

function findIssue(word, flags) {
  const target = targetOf(word, flags) ?? fail(`invalid issue: ${JSON.stringify(word ?? '')}`);
  const issue = notFoundAs(null, () => rest(`repos/${target.repo}/issues/${target.number}`));
  return { repo: target.repo, issue: issue ?? fail(`Could not resolve to an issue or pull request with the number of ${target.number}.`) };
}

// ---------------------------------------------------------------- REST objects in gh's shape

const upper = (text) => (text ?? '').toUpperCase();
const login = (user) => (user?.login ?? '').replace(/\[bot\]$/, '');
const isBot = (user) => user?.type === 'Bot';
const author = (user) => (isBot(user) ? { is_bot: true, login: `app/${login(user)}` } : { id: user?.node_id ?? '', is_bot: false, login: login(user) });
const label = (l) => ({ id: l.node_id, name: l.name, description: l.description ?? '', color: l.color });
const milestone = (m) => m && { number: m.number, title: m.title, description: m.description ?? '', dueOn: m.due_on };
const comment = (c) => ({
  id: c.node_id,
  author: { login: login(c.user) },
  authorAssociation: c.author_association,
  body: c.body ?? '',
  createdAt: c.created_at,
  includesCreatedEdit: c.updated_at !== c.created_at,
  url: c.html_url,
});
const linked = (i) => ({ id: i.node_id, number: i.number, title: i.title, url: i.html_url, state: upper(i.state) });
const connection = (items) => ({ nodes: items.map(linked), totalCount: items.length });
const prState = (pr) => (pr.merged_at ? 'MERGED' : upper(pr.state));
const repoRef = (name) => ({ name: name.split('/')[1], owner: { login: name.split('/')[0] } });

const NOT_SEEN = 'forge: read from the closing keywords in the text of the pull request; a link made by hand on GitHub is not seen here';

// What hides a closing keyword, tried from left to right so that the one that starts first wins: an escaped character (it opens
// nothing), a fenced block, one inside a quote or a list item (only when it is closed), a code span and a comment. A code span
// ends with its paragraph, list item, quote, heading or table row, so a backtick that opens none hides nothing further down.
const BLOCK_START = '\\n[ \\t]*(?:\\n|[-*+][ \\t]|\\d+[.)][ \\t]|>|#{1,6}[ \\t]|\\||`{3}|~{3}|<!--)';
const HIDDEN = new RegExp(
  [
    '\\\\[\\\\`<]',
    '^ {0,3}(`{3,}(?![^\\n]*`)|~{3,})[\\s\\S]*?(?:^ {0,3}\\1[`~]*[ \\t]*$|(?![\\s\\S]))',
    '^[ \\t>]*(?:(?:[-*+]|\\d+[.)])[ \\t]+)?(`{3,}(?![^\\n]*`)|~{3,})[\\s\\S]*?^[ \\t>]*\\2[`~]*[ \\t]*$',
    `(?<!\`)(\`+)(?!\`)(?:(?!${BLOCK_START})[\\s\\S])*?(?<!\`)\\3(?!\`)`,
    '<!--[\\s\\S]*?(?:-->|(?![\\s\\S]))',
  ].join('|'),
  'gm',
);

// The Issues that a PR body closes, by GitHub's keywords, outside comments and code: [{ repo, number }].
export function closingIssues(body, repo) {
  const text = (body ?? '').replace(/\r\n/g, '\n').replace(HIDDEN, ' ');
  const found = new Map();
  const keyword = '(?<![A-Za-z0-9_-])(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\\s+';
  const pattern = new RegExp(`${keyword}(?:https://github\\.com/(${NAME}/${NAME})/issues/(\\d+)|(${NAME}/${NAME})?#(\\d+))(?![A-Za-z0-9_])`, 'gi');
  for (const m of text.matchAll(pattern)) {
    const name = m[1] ?? m[3] ?? repo;
    const number = Number(m[2] ?? m[4]);
    found.set(`${name.toLowerCase()}#${number}`, { repo: name, number });
  }
  return [...found.values()];
}

function closingReferences(repo, pr, note) {
  note(NOT_SEEN);
  if (pr.base.ref !== pr.base.repo.default_branch) return [];
  return closingIssues(pr.body, repo).flatMap((ref) => {
    // A number of this repository can be a PR, which nothing closes, or nothing at all.
    if (ref.repo.toLowerCase() === repo.toLowerCase()) {
      const issue = notFoundAs(null, () => rest(`repos/${repo}/issues/${ref.number}`));
      if (!issue || issue.pull_request) return [];
      return [{ id: issue.node_id, number: ref.number, repository: repoRef(repo), url: issue.html_url }];
    }
    return [{ number: ref.number, repository: repoRef(ref.repo), url: `https://github.com/${ref.repo}/issues/${ref.number}` }];
  });
}

// The open and merged PRs whose body closes this Issue, found through the Issue's timeline.
function closedByReferences(repo, issue, note) {
  note(NOT_SEEN);
  if (issue.pull_request) return [];
  const found = new Map();
  for (const event of all(`repos/${repo}/issues/${issue.number}/timeline`)) {
    const source = event.event === 'cross-referenced' ? event.source?.issue : null;
    if (!source?.pull_request) continue;
    if (source.state === 'closed' && !source.pull_request.merged_at) continue;
    const home = source.repository?.full_name ?? source.html_url.split('/').slice(3, 5).join('/');
    if (!closingIssues(source.body, home).some((ref) => ref.number === issue.number && ref.repo.toLowerCase() === repo.toLowerCase())) continue;
    if (home.toLowerCase() === repo.toLowerCase()) {
      const pr = rest(`repos/${repo}/pulls/${source.number}`);
      if (pr.base.ref !== pr.base.repo.default_branch) continue;
    }
    found.set(source.html_url, { id: source.node_id, number: source.number, repository: repoRef(home), url: source.html_url });
  }
  return [...found.values()];
}

// ---------------------------------------------------------------- checks

const BUCKET = {
  SUCCESS: 'pass', SKIPPED: 'skipping', NEUTRAL: 'skipping', CANCELLED: 'cancel',
  ERROR: 'fail', FAILURE: 'fail', TIMED_OUT: 'fail', ACTION_REQUIRED: 'fail',
};

// The check runs and commit statuses of a commit: every run, or like `gh pr checks` only the newest of those with the same name,
// workflow and event. GitHub's own agents (Copilot's review) run as Actions too, and gh does not show those.
function checksOf(repo, sha, { newestOnly }) {
  const runs = all(`repos/${repo}/commits/${sha}/check-runs`, 'check_runs');
  const suites = new Map();
  if (runs.length) for (const run of all(`repos/${repo}/actions/runs?head_sha=${sha}`, 'workflow_runs')) suites.set(run.check_suite_id, run);
  const newest = new Map();
  for (const run of runs) {
    const suite = suites.get(run.check_suite?.id);
    if (suite?.path?.startsWith('dynamic/agents/')) continue;
    const item = { run, workflow: suite?.name ?? '', event: suite?.event ?? '' };
    const key = newestOnly ? JSON.stringify([run.name, item.workflow, item.event]) : run.id;
    const other = newest.get(key);
    if (!other || (run.started_at ?? '') >= (other.run.started_at ?? '')) newest.set(key, item);
  }
  const contexts = new Map();
  for (const status of all(`repos/${repo}/commits/${sha}/status`, 'statuses')) if (!contexts.has(status.context)) contexts.set(status.context, status);
  return { runs: [...newest.values()], statuses: [...contexts.values()] };
}

function checkRows(repo, pr) {
  const { runs, statuses } = checksOf(repo, pr.head.sha, { newestOnly: true });
  const rows = runs.map(({ run, workflow, event }) => {
    const state = upper(run.status === 'completed' ? run.conclusion : run.status);
    return { name: run.name, state, bucket: BUCKET[state] ?? 'pending', link: run.details_url ?? run.html_url ?? '', startedAt: run.started_at, completedAt: run.completed_at, workflow, event };
  });
  for (const s of statuses) {
    const state = upper(s.state);
    rows.push({ name: s.context, state, bucket: BUCKET[state] ?? 'pending', link: s.target_url ?? '', startedAt: s.created_at, completedAt: null, workflow: '', event: '' });
  }
  return rows;
}

function rollup(repo, pr) {
  const { runs, statuses } = checksOf(repo, pr.head.sha, { newestOnly: false });
  return [
    ...runs.map(({ run, workflow }) => ({
      __typename: 'CheckRun', name: run.name, status: upper(run.status), conclusion: upper(run.conclusion), detailsUrl: run.details_url ?? '',
      startedAt: run.started_at, completedAt: run.completed_at, workflowName: workflow,
    })),
    ...statuses.map((s) => ({ __typename: 'StatusContext', context: s.context, state: upper(s.state), startedAt: s.created_at, targetUrl: s.target_url ?? '' })),
  ];
}

// ---------------------------------------------------------------- reviews

const reviewsOf = (repo, number) => all(`repos/${repo}/pulls/${number}/reviews`);

// { count, owners } that the branch rules ask for, or null when they cannot be read.
function requiredReviews(repo, base) {
  const branch = encodeURIComponent(base);
  let count = 0;
  let owners = false;
  try {
    for (const rule of all(`repos/${repo}/rules/branches/${branch}`)) {
      if (rule.type !== 'pull_request') continue;
      count = Math.max(count, rule.parameters?.required_approving_review_count ?? 0);
      owners ||= Boolean(rule.parameters?.require_code_owner_review);
    }
    if (rest(`repos/${repo}/branches/${branch}`).protected) {
      const reviews = rest(`repos/${repo}/branches/${branch}/protection`).required_pull_request_reviews;
      count = Math.max(count, reviews?.required_approving_review_count ?? 0);
      owners ||= Boolean(reviews?.require_code_owner_reviews);
    }
  } catch (error) {
    if (!(error instanceof GhError) || error.http === null) throw error;
    // "Branch not protected" is an answer: only a ruleset protects it, and that was read above.
    if (!/Branch not protected/i.test(error.message)) return null;
  }
  return { count, owners };
}

function reviewDecision(repo, pr) {
  const required = requiredReviews(repo, pr.base.ref);
  if (required === null) return 'UNKNOWN';
  if (required.count === 0 && !required.owners) return '';
  const latest = new Map();
  for (const review of reviewsOf(repo, pr.number)) {
    if (!['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(review.state)) continue;
    if (!['OWNER', 'MEMBER', 'COLLABORATOR'].includes(review.author_association)) continue;
    latest.set(review.user?.id ?? review.id, review.state);
  }
  const states = [...latest.values()];
  if (states.includes('CHANGES_REQUESTED')) return 'CHANGES_REQUESTED';
  if (states.filter((s) => s === 'APPROVED').length < Math.max(required.count, 1)) return 'REVIEW_REQUIRED';
  // Whether the approval came from a code owner cannot be read here.
  return required.owners ? 'UNKNOWN' : 'APPROVED';
}

// ---------------------------------------------------------------- the --json fields

const CHANGE = { added: 'ADDED', removed: 'DELETED', modified: 'MODIFIED', renamed: 'RENAMED', copied: 'COPIED', changed: 'CHANGED' };

// GitHub cuts a first line of more than 72 characters and carries the rest over into the body.
function messageParts(message) {
  const [first, ...others] = message.split('\n');
  const line = [...first];
  const body = others.join('\n').trim();
  if (line.length <= 72) return { messageHeadline: first, messageBody: body };
  return { messageHeadline: `${line.slice(0, 69).join('')}…`, messageBody: `…${line.slice(69).join('')}${body && `\n\n${body}`}` };
}

const PR_FIELDS = {
  id: ({ pr }) => pr.node_id,
  number: ({ pr }) => pr.number,
  title: ({ pr }) => pr.title,
  body: ({ pr }) => pr.body ?? '',
  url: ({ pr }) => pr.html_url,
  state: ({ pr }) => prState(pr),
  isDraft: ({ pr }) => Boolean(pr.draft),
  author: ({ pr }) => author(pr.user),
  labels: ({ pr }) => pr.labels.map(label),
  createdAt: ({ pr }) => pr.created_at,
  updatedAt: ({ pr }) => pr.updated_at,
  mergedAt: ({ pr }) => pr.merged_at,
  closedAt: ({ pr }) => pr.closed_at,
  baseRefName: ({ pr }) => pr.base.ref,
  headRefName: ({ pr }) => pr.head.ref,
  headRefOid: ({ pr }) => pr.head.sha,
  isCrossRepository: ({ pr }) => pr.head.repo?.full_name !== pr.base.repo.full_name,
  headRepositoryOwner: ({ pr }) => {
    const owner = pr.head.repo?.owner ?? pr.head.user;
    return { id: owner?.node_id ?? '', login: owner?.login ?? '' };
  },
  // GitHub works this out only for a single PR, not in a list.
  mergeable: ({ repo, pr }) => {
    const known = 'mergeable' in pr ? pr : rest(`repos/${repo}/pulls/${pr.number}`);
    return known.mergeable === true ? 'MERGEABLE' : known.mergeable === false ? 'CONFLICTING' : 'UNKNOWN';
  },
  files: ({ repo, pr }) => all(`repos/${repo}/pulls/${pr.number}/files`).map((f) => ({ path: f.filename, additions: f.additions, deletions: f.deletions, changeType: CHANGE[f.status] ?? upper(f.status) })),
  commits: ({ repo, pr }) =>
    all(`repos/${repo}/pulls/${pr.number}/commits`).map((c) => {
      return {
        oid: c.sha, ...messageParts(c.commit.message), authoredDate: c.commit.author?.date, committedDate: c.commit.committer?.date,
        authors: [{ id: c.author?.node_id ?? '', login: c.author?.login ?? '', name: c.commit.author?.name ?? '', email: c.commit.author?.email ?? '' }],
      };
    }),
  comments: ({ repo, pr }) => all(`repos/${repo}/issues/${pr.number}/comments`).map(comment),
  reviews: ({ repo, pr }) =>
    reviewsOf(repo, pr.number).map((r) => ({
      id: r.node_id, author: { login: login(r.user) }, authorAssociation: r.author_association, body: r.body ?? '', submittedAt: r.submitted_at ?? null, state: r.state, commit: { oid: r.commit_id ?? '' },
    })),
  reviewRequests: ({ pr }) => [
    ...(pr.requested_reviewers ?? []).map((u) => ({ __typename: isBot(u) ? 'Bot' : 'User', login: login(u) })),
    ...(pr.requested_teams ?? []).map((t) => ({ __typename: 'Team', name: t.name, slug: `${pr.base.repo.owner.login}/${t.slug}` })),
  ],
  reviewDecision: ({ repo, pr }) => reviewDecision(repo, pr),
  statusCheckRollup: ({ repo, pr }) => rollup(repo, pr),
  closingIssuesReferences: ({ repo, pr, note }) => closingReferences(repo, pr, note),
};

const related = (route) => ({ repo, issue }) => connection(all(`repos/${repo}/issues/${issue.number}/${route}`));
const ISSUE_FIELDS = {
  id: ({ issue }) => issue.node_id,
  number: ({ issue }) => issue.number,
  title: ({ issue }) => issue.title,
  body: ({ issue }) => issue.body ?? '',
  url: ({ issue }) => issue.html_url,
  state: ({ issue }) => (issue.pull_request?.merged_at ? 'MERGED' : upper(issue.state)),
  author: ({ issue }) => author(issue.user),
  labels: ({ issue }) => issue.labels.map(label),
  milestone: ({ issue }) => milestone(issue.milestone),
  createdAt: ({ issue }) => issue.created_at,
  updatedAt: ({ issue }) => issue.updated_at,
  closedAt: ({ issue }) => issue.closed_at,
  issueType: ({ issue }) => (issue.type ? { id: issue.type.node_id, name: issue.type.name, description: issue.type.description ?? '', color: upper(issue.type.color) } : null),
  comments: ({ repo, issue }) => all(`repos/${repo}/issues/${issue.number}/comments`).map(comment),
  parent: ({ repo, issue }) => {
    const parent = notFoundAs(null, () => rest(`repos/${repo}/issues/${issue.number}/parent`));
    return parent && linked(parent);
  },
  subIssues: related('sub_issues'),
  blockedBy: related('dependencies/blocked_by'),
  blocking: related('dependencies/blocking'),
  closedByPullRequestsReferences: ({ repo, issue, note }) => closedByReferences(repo, issue, note),
};

const REPO_FIELDS = {
  name: (r) => r.name,
  nameWithOwner: (r) => r.full_name,
  url: (r) => r.html_url,
  visibility: (r) => upper(r.visibility ?? (r.private ? 'private' : 'public')),
  isPrivate: (r) => r.private,
  defaultBranchRef: (r) => ({ name: r.default_branch }),
};
const CHECK_FIELDS = Object.fromEntries(['name', 'state', 'bucket', 'link', 'startedAt', 'completedAt', 'workflow', 'event'].map((f) => [f, (row) => row[f]]));
const SEARCH_FIELDS = {
  number: (i) => i.number,
  title: (i) => i.title,
  state: (i) => (i.pull_request?.merged_at ? 'merged' : i.state),
  url: (i) => i.html_url,
  isPullRequest: (i) => Boolean(i.pull_request),
};

function checkFields(flags, getters, name) {
  for (const field of flags['--json'] ?? []) {
    if (!Object.hasOwn(getters, field)) fail(`forge's gh for the cloud does not know the field ${JSON.stringify(field)} of \`gh ${name} --json\``);
  }
  if (flags['--jq'] !== undefined && !flags['--json']) fail('cannot use `--jq` without specifying `--json`');
  if (flags['--template'] !== undefined) {
    if (!flags['--json']) fail('cannot use `--template` without specifying `--json`');
    if (!/^\{\{\s*\.[A-Za-z]+\s*\}\}$/.test(flags['--template'])) fail(`forge's gh for the cloud knows only a template of one field, not ${JSON.stringify(flags['--template'])}`);
  }
}

const pick = (fields, getters, source) => Object.fromEntries(fields.map((f) => [f, getters[f](source)]));

function printJson(flags, value, out) {
  if (flags['--template'] !== undefined) {
    const field = flags['--template'].match(/[A-Za-z]+/)[0];
    if (!Object.hasOwn(value, field)) fail(`the template names ${field}, which --json does not ask for`);
    out(typeof value[field] === 'object' ? JSON.stringify(value[field]) : String(value[field]));
  } else {
    out(flags['--jq'] !== undefined ? applyJq(flags['--jq'], value) : `${JSON.stringify(value)}\n`);
  }
}

const showComments = (comments) => comments.map((c) => `author:\t${c.author.login}\nassociation:\t${(c.authorAssociation ?? '').toLowerCase()}\nstatus:\t${(c.state ?? 'none').toLowerCase()}\n--\n${c.body}\n--\n`).join('');

// ---------------------------------------------------------------- the subcommands

const COMMANDS = {
  'auth status': {
    flags: {},
    run: (_, words, { out }) => {
      atMostOne(words, 'auth status');
      try {
        rest('user');
      } catch (error) {
        fail(`GitHub does not answer through the proxy of this cloud session: ${error.message}\nConnect GitHub to Claude at https://claude.ai/code, then start a new session.`);
      }
      out('github.com\n  ✓ Connected through the GitHub proxy of this cloud session\n');
    },
  },

  'repo view': {
    flags: JSON_FLAGS,
    fields: REPO_FIELDS,
    run: (flags, words, { out }) => {
      const word = atMostOne(words, 'repo view');
      const repo = rest(`repos/${word ? parseRepo(word) : repoOf({})}`);
      if (flags['--json']) printJson(flags, pick(flags['--json'], REPO_FIELDS, repo), out);
      else out(`name:\t${repo.full_name}\ndescription:\t${repo.description ?? ''}\n`);
    },
  },

  'label list': {
    flags: { ...COMMON, '--limit': V, '-L': '--limit' },
    run: (flags, words, { out }) => {
      if (words.length) fail('`gh label list` takes no argument');
      for (const l of firstItems(`repos/${repoOf(flags)}/labels`, limitOf(flags, 30))) out(`${l.name}\t${l.description ?? ''}\t#${l.color}\n`);
    },
  },

  'search issues': {
    flags: { ...COMMON, ...JSON_FLAGS, '--include-prs': B, '--limit': V, '-L': '--limit' },
    fields: SEARCH_FIELDS,
    run: (flags, words, { out }) => {
      const limit = limitOf(flags, 30);
      if (limit > 1000) fail('`--limit` must be between 1 and 1000');
      const text = words.map((w) => (/\s/.test(w) ? JSON.stringify(w) : w)).join(' ');
      const terms = [...(text ? [`( ${text} )`] : []), ...(flags['--repo'] ? [`repo:${parseRepo(flags['--repo'])}`] : [])];
      if (!terms.length) fail('specify search keywords or flags');
      // GitHub refuses a search that does not say Issue or PR.
      const query = [...terms, flags['--include-prs'] ? '(is:issue OR is:pr)' : 'is:issue'].join(' ');
      const hits = firstItems(`search/issues?advanced_search=true&q=${encodeURIComponent(query)}`, limit, undefined, 'items');
      if (flags['--json']) printJson(flags, hits.map((i) => pick(flags['--json'], SEARCH_FIELDS, i)), out);
      else for (const i of hits) out(`${i.html_url.split('/').slice(3, 5).join('/')}\t${i.number}\t${SEARCH_FIELDS.state(i)}\t${i.title}\t${i.labels.map((l) => l.name).join(', ')}\t${i.updated_at}\n`);
    },
  },

  'issue view': {
    flags: { ...COMMON, ...JSON_FLAGS, ...TEMPLATE, '--comments': B, '-c': '--comments' },
    fields: ISSUE_FIELDS,
    run: (flags, words, { out, note }) => {
      const source = { ...findIssue(atMostOne(words, 'issue view'), flags), note };
      if (flags['--json']) return printJson(flags, pick(flags['--json'], ISSUE_FIELDS, source), out);
      if (flags['--comments']) return out(showComments(ISSUE_FIELDS.comments(source)));
      const { issue } = source;
      return out(
        `title:\t${issue.title}\nstate:\t${ISSUE_FIELDS.state(source)}\nauthor:\t${login(issue.user)}\nlabels:\t${issue.labels.map((l) => l.name).join(', ')}\n` +
          `comments:\t${issue.comments}\nassignees:\t${issue.assignees.map(login).join(', ')}\nmilestone:\t${issue.milestone?.title ?? ''}\nnumber:\t${issue.number}\nurl:\t${issue.html_url}\n--\n${issue.body ?? ''}\n`,
      );
    },
  },

  'issue list': {
    flags: { ...COMMON, ...JSON_FLAGS, '--state': V, '-s': '--state', '--limit': V, '-L': '--limit' },
    fields: ISSUE_FIELDS,
    run: (flags, words, { out, note }) => {
      if (words.length) fail('`gh issue list` takes no argument');
      const state = stateOf(flags, ['open', 'closed', 'all']);
      const repo = repoOf(flags);
      const issues = firstItems(`repos/${repo}/issues?state=${state}`, limitOf(flags, 30), (i) => !i.pull_request);
      if (flags['--json']) printJson(flags, issues.map((issue) => pick(flags['--json'], ISSUE_FIELDS, { repo, issue, note })), out);
      else for (const i of issues) out(`${i.number}\t${upper(i.state)}\t${i.title}\t${i.labels.map((l) => l.name).join(', ')}\t${i.updated_at}\n`);
    },
  },

  'issue edit': {
    flags: { ...COMMON, '--title': V, '-t': '--title', '--body': V, '-b': '--body', '--body-file': V, '-F': '--body-file', '--add-label': L, '--milestone': V, '-m': '--milestone', '--type': V, '--parent': V, '--add-blocked-by': L },
    run: (flags, words, { out }) => {
      if (!Object.keys(flags).some((flag) => flag !== '--repo')) fail('nothing to change: name at least one flag');
      const { repo, issue } = findIssue(atMostOne(words, 'issue edit'), flags);
      const route = `repos/${repo}/issues/${issue.number}`;
      // Everything is looked up before the first write, so a wrong name changes nothing.
      const change = {};
      if (flags['--title'] !== undefined) change.title = flags['--title'];
      const body = bodyOf(flags);
      if (body !== undefined) change.body = body;
      if (flags['--milestone'] !== undefined) {
        const hit = all(`repos/${repo}/milestones?state=all`).find((m) => m.title.toLowerCase() === flags['--milestone'].toLowerCase());
        change.milestone = (hit ?? fail(`'${flags['--milestone']}' not found`)).number;
      }
      if (flags['--type'] !== undefined) {
        const hit = (rest(`repos/${repo}/issue-types`) ?? []).find((t) => t.name.toLowerCase() === flags['--type'].toLowerCase());
        change.type = (hit ?? fail(`type '${flags['--type']}' not found`)).name;
      }
      // REST would make a label that does not exist; gh does not.
      const labels = (flags['--add-label'] ?? []).map((name) => (notFoundAs(null, () => rest(`repos/${repo}/labels/${encodeURIComponent(name)}`)) ?? fail(`'${name}' not found`)).name);
      const parent = flags['--parent'] === undefined ? null : findIssue(flags['--parent'], { '--repo': repo });
      const blockers = (flags['--add-blocked-by'] ?? []).map((word) => findIssue(word, { '--repo': repo }));
      if (Object.keys(change).length) rest(route, { method: 'PATCH', body: change });
      if (labels.length) rest(`${route}/labels`, { method: 'POST', body: { labels } });
      if (parent) rest(`repos/${parent.repo}/issues/${parent.issue.number}/sub_issues`, { method: 'POST', body: { sub_issue_id: issue.id, replace_parent: true } });
      for (const b of blockers) rest(`${route}/dependencies/blocked_by`, { method: 'POST', body: { issue_id: b.issue.id } });
      out(`${issue.html_url}\n`);
    },
  },

  'pr view': {
    flags: { ...COMMON, ...JSON_FLAGS, ...TEMPLATE, '--comments': B, '-c': '--comments' },
    fields: PR_FIELDS,
    run: (flags, words, { out, note }) => {
      const source = { ...findPr(atMostOne(words, 'pr view'), flags), note };
      if (flags['--json']) return printJson(flags, pick(flags['--json'], PR_FIELDS, source), out);
      if (flags['--comments']) {
        const items = [...PR_FIELDS.comments(source), ...PR_FIELDS.reviews(source).filter((r) => r.body || r.state !== 'COMMENTED').map((r) => ({ ...r, createdAt: r.submittedAt }))];
        return out(showComments(items.sort((a, b) => ((a.createdAt ?? '') < (b.createdAt ?? '') ? -1 : 1))));
      }
      const { pr } = source;
      return out(
        `title:\t${pr.title}\nstate:\t${pr.draft && pr.state === 'open' ? 'DRAFT' : prState(pr)}\nauthor:\t${login(pr.user)}\nlabels:\t${pr.labels.map((l) => l.name).join(', ')}\nnumber:\t${pr.number}\nurl:\t${pr.html_url}\n` +
          `additions:\t${pr.additions}\ndeletions:\t${pr.deletions}\n--\n${pr.body ?? ''}\n`,
      );
    },
  },

  'pr list': {
    flags: { ...COMMON, ...JSON_FLAGS, '--head': V, '-H': '--head', '--base': V, '-B': '--base', '--state': V, '-s': '--state', '--limit': V, '-L': '--limit' },
    fields: PR_FIELDS,
    run: (flags, words, { out, note }) => {
      if (words.length) fail('`gh pr list` takes no argument');
      const state = stateOf(flags, ['open', 'closed', 'merged', 'all']);
      const repo = repoOf(flags);
      // gh matches the branch name in every fork. REST filters by owner, which a fork's PR would fail, so the name is compared here.
      const keep = (p) => (state !== 'merged' || p.merged_at) && (state !== 'closed' || !p.merged_at) && (flags['--head'] === undefined || p.head.ref === flags['--head']);
      const base = flags['--base'] === undefined ? '' : `&base=${encodeURIComponent(flags['--base'])}`;
      const prs = firstItems(`repos/${repo}/pulls?state=${state === 'merged' ? 'closed' : state}${base}`, limitOf(flags, 30), keep);
      if (flags['--json']) printJson(flags, prs.map((pr) => pick(flags['--json'], PR_FIELDS, { repo, pr, note })), out);
      else for (const p of prs) out(`${p.number}\t${p.title}\t${p.head.ref}\t${p.draft && p.state === 'open' ? 'DRAFT' : prState(p)}\t${p.created_at}\n`);
    },
  },

  'pr checks': {
    flags: { ...COMMON, ...JSON_FLAGS },
    fields: CHECK_FIELDS,
    run: (flags, words, { out }) => {
      if (!flags['--json']) fail("forge's gh for the cloud knows `gh pr checks` only with --json");
      const { repo, pr } = findPr(atMostOne(words, 'pr checks'), flags);
      const rows = checkRows(repo, pr);
      if (!rows.length) fail(`no checks reported on the '${pr.head.ref}' branch`);
      printJson(flags, rows.map((row) => pick(flags['--json'], CHECK_FIELDS, row)), out);
    },
  },

  'pr create': {
    flags: { ...COMMON, '--title': V, '-t': '--title', '--body': V, '-b': '--body', '--body-file': V, '-F': '--body-file', '--base': V, '-B': '--base', '--head': V, '-H': '--head', '--draft': B, '-d': '--draft' },
    run: (flags, words, { out }) => {
      if (words.length) fail('`gh pr create` takes no argument');
      for (const flag of ['--title', '--base', '--head']) if (!flags[flag]) fail(`forge's gh for the cloud needs ${flag}`);
      const body = bodyOf(flags) ?? fail('must provide `--body` or `--body-file`');
      const pr = rest(`repos/${repoOf(flags)}/pulls`, { method: 'POST', body: { title: flags['--title'], body, base: flags['--base'], head: flags['--head'], draft: Boolean(flags['--draft']) } });
      out(`${pr.html_url}\n`);
    },
  },

  'pr edit': {
    flags: { ...COMMON, '--title': V, '-t': '--title', '--body': V, '-b': '--body', '--body-file': V, '-F': '--body-file' },
    run: (flags, words, { out }) => {
      const change = {};
      if (flags['--title'] !== undefined) change.title = flags['--title'];
      const body = bodyOf(flags);
      if (body !== undefined) change.body = body;
      if (!Object.keys(change).length) fail('nothing to change: name at least one flag');
      const { repo, pr } = findPr(atMostOne(words, 'pr edit'), flags);
      out(`${rest(`repos/${repo}/pulls/${pr.number}`, { method: 'PATCH', body: change }).html_url}\n`);
    },
  },

  'pr comment': {
    flags: { ...COMMON, '--body': V, '-b': '--body', '--body-file': V, '-F': '--body-file' },
    run: (flags, words, { out }) => {
      const body = bodyOf(flags);
      if (!body) fail('must provide `--body` or `--body-file` with some text');
      const { repo, pr } = findPr(atMostOne(words, 'pr comment'), flags);
      out(`${rest(`repos/${repo}/issues/${pr.number}/comments`, { method: 'POST', body: { body } }).html_url}\n`);
    },
  },

  'pr ready': {
    flags: { ...COMMON, '--undo': B },
    run: (flags, words, { note }) => {
      const { repo, pr } = findPr(atMostOne(words, 'pr ready'), flags);
      const draft = Boolean(flags['--undo']);
      const what = draft ? 'a draft' : '"ready for review"';
      if (pr.state !== 'open') fail(`Pull request ${repo}#${pr.number} is closed. Only open pull requests can be marked as ${what}`);
      if (Boolean(pr.draft) === draft) return note(`! Pull request ${repo}#${pr.number} is already ${what}`);
      cloudOnly(() => rest(`repos/${repo}/pulls/${pr.number}/ccr/${draft ? 'convert_to_draft' : 'ready_for_review'}`, { method: 'POST' }));
      if (Boolean(rest(`repos/${repo}/pulls/${pr.number}`).draft) !== draft) fail(`GitHub still does not show ${repo}#${pr.number} as ${what}`);
      return note(`✓ Pull request ${repo}#${pr.number} is marked as ${what}`);
    },
  },

  'pr merge': {
    flags: { ...COMMON, '--squash': B, '-s': '--squash', '--merge': B, '-m': '--merge', '--rebase': B, '-r': '--rebase', '--match-head-commit': V, '--delete-branch': B, '-d': '--delete-branch', '--subject': V, '-t': '--subject', '--body': V, '-b': '--body' },
    run: (flags, words, { note }) => {
      const target = targetOf(atMostOne(words, 'pr merge'), flags) ?? fail("forge's gh for the cloud merges only a pull request named by its number or address");
      const methods = ['squash', 'merge', 'rebase'].filter((m) => flags[`--${m}`]);
      if (methods.length !== 1) fail('name exactly one of --merge, --rebase or --squash');
      const sha = flags['--match-head-commit'];
      if (!SHA.test(sha ?? '')) fail('--match-head-commit with the full SHA of the approved commit is required');
      const body = { merge_method: methods[0], sha };
      if (flags['--subject'] !== undefined) body.commit_title = flags['--subject'];
      if (flags['--body'] !== undefined) body.commit_message = flags['--body'];
      const answer = rest(`repos/${target.repo}/pulls/${target.number}/merge`, { method: 'PUT', body });
      if (!answer?.merged) fail(`GitHub did not merge ${target.repo}#${target.number}: ${answer?.message ?? 'no answer'}`);
      note(`✓ Merged pull request ${target.repo}#${target.number} (${answer.sha})`);
      if (flags['--delete-branch']) note('! The branch was not deleted: a cloud session may not delete one. Delete it on GitHub.');
    },
  },
};

function stateOf(flags, allowed) {
  const state = (flags['--state'] ?? 'open').toLowerCase();
  if (!allowed.includes(state)) fail(`invalid argument ${JSON.stringify(state)} for --state: valid values are {${allowed.join('|')}}`);
  return state;
}

function cloudOnly(call) {
  try {
    return call();
  } catch (error) {
    if (error instanceof GhError && error.http === 404) fail(`this needs the GitHub proxy of a Claude Code cloud session, which did not know the route (${error.message})`);
    throw error;
  }
}

// ---------------------------------------------------------------- `gh api graphql`: the review threads, and resolving one

const THREAD_WORDS = new Set(
  ('query owner String repo Int number endCursor repository name pullRequest reviewThreads first after totalCount pageInfo hasNextPage nodes ' +
    'id isResolved isOutdated path line comments last databaseId createdAt body author login __typename').split(' '),
);
const RESOLVE = /^mutation(?:\s+\w+)?\s*\(\s*\$(\w+)\s*:\s*ID!\s*\)\s*\{\s*resolveReviewThread\s*\(\s*input\s*:\s*\{\s*threadId\s*:\s*\$\1\s*\}\s*\)\s*\{\s*thread\s*\{\s*(?:id\s+)?isResolved\s*\}\s*\}\s*\}$/;

const threadId = (repo, number, commentId) => `forge_${Buffer.from(`${repo}/${number}/${commentId}`).toString('base64url')}`;
function parseThreadId(id) {
  const m = new RegExp(`^(${NAME}/${NAME})/([1-9]\\d*)/([1-9]\\d*)$`).exec(/^forge_[A-Za-z0-9_-]+$/.test(id ?? '') ? Buffer.from(id.slice(6), 'base64url').toString() : '');
  return m ? { repo: m[1], number: m[2], commentId: m[3] } : fail(`${JSON.stringify(id ?? null)} is not a thread id that forge's gh for the cloud gave`);
}

function threadsOf(repo, number, document) {
  const [, side, count] = /comments\s*\(\s*(first|last)\s*:\s*(\d+)\s*\)/.exec(document) ?? fail('the review thread query must ask for comments(first: N) or comments(last: N)');
  const comments = new Map(all(`repos/${repo}/pulls/${number}/comments`).map((c) => [c.id, c]));
  return cloudOnly(() => rest(`repos/${repo}/pulls/${number}/ccr/review_threads`)).map((t) => {
    const own = t.comment_ids.map((id) => comments.get(id)).filter(Boolean);
    const shown = side === 'last' ? own.slice(-Number(count)) : own.slice(0, Number(count));
    return {
      id: threadId(repo, number, t.comment_ids[0]), isResolved: t.resolved, isOutdated: t.outdated, path: t.path, line: t.line ?? null,
      comments: {
        totalCount: t.comment_ids.length,
        nodes: shown.map((c) => ({ databaseId: c.id, createdAt: c.created_at, body: c.body, author: c.user ? { login: login(c.user), __typename: c.user.type } : null })),
      },
    };
  });
}

// The fields of an `api graphql` call and, for the mutation, the name of its variable. Refuses every other document.
function prepareGraphql(args) {
  const { flags, words } = parseFlags({ '--raw-field': F, '-f': '--raw-field', '--field': F, '-F': '--field', '--paginate': B, '--jq': V, '-q': '--jq' }, args, 'api graphql');
  if (words.join() !== 'graphql') fail(`unexpected argument of \`gh api graphql\`: ${words.join(' ')}`);
  const fields = flags.fields ?? {};
  const document = (fields.query ?? fail('`gh api graphql` needs a query')).trim();
  const idVariable = RESOLVE.exec(document)?.[1];
  const unknown = (document.match(/[A-Za-z_]\w*/g) ?? []).find((word) => !THREAD_WORDS.has(word));
  if (!idVariable && (!/^query\b/.test(document) || !/\breviewThreads\s*\(/.test(document) || unknown)) {
    fail(`forge's gh for the cloud knows only the review thread query and resolveReviewThread, not this GraphQL document${unknown ? ` (${unknown})` : ''}`);
  }
  return { flags, fields, document, idVariable };
}

function graphql(args, { out }) {
  const { flags, fields, document, idVariable } = prepareGraphql(args);
  const print = (value) => out(flags['--jq'] !== undefined ? applyJq(flags['--jq'], value) : JSON.stringify(value));

  if (idVariable) {
    const { repo, number, commentId } = parseThreadId(fields[idVariable]);
    cloudOnly(() => rest(`repos/${repo}/pulls/${number}/ccr/comments/${commentId}/resolve`, { method: 'POST' }));
    const thread = rest(`repos/${repo}/pulls/${number}/ccr/review_threads`).find((t) => t.comment_ids.includes(Number(commentId)));
    return print({ data: { resolveReviewThread: { thread: { id: fields[idVariable], isResolved: Boolean(thread?.resolved) } } } });
  }

  const repo = parseRepo(`${fields.owner}/${fields.repo}`);
  if (!/^[1-9]\d*$/.test(fields.number ?? '')) fail('the review thread query needs number=<PR number>');
  const threads = threadsOf(repo, fields.number, document);
  const first = Number(/reviewThreads\s*\(\s*first\s*:\s*(\d+)/.exec(document)?.[1] ?? 100);
  // The route gives every thread at once, so with --paginate there is one page.
  const nodes = flags['--paginate'] ? threads : threads.slice(0, first);
  return print({ data: { repository: { pullRequest: { reviewThreads: { totalCount: threads.length, pageInfo: { hasNextPage: nodes.length < threads.length, endCursor: null }, nodes } } } } });
}

// ---------------------------------------------------------------- which kind of call

// 'here', 'graphql' or 'real'. gh takes flags before the subcommand too, but forge does not write them so.
export function classify(args) {
  if (args[0] === 'api') return args.some((a) => /^\/?graphql$/.test(a)) ? 'graphql' : 'real';
  return Object.hasOwn(COMMANDS, args.slice(0, 2).join(' ')) ? 'here' : 'real';
}

// What stops `args` before anything is asked: a message, or null. The test over the skills' commands uses it.
export function problemWith(args) {
  try {
    const kind = classify(args);
    if (kind === 'graphql') prepareGraphql(args.slice(1));
    if (kind === 'here' && !wantsHelp(args)) prepare(args);
    return null;
  } catch (error) {
    return error.message;
  }
}

const wantsHelp = (args) => args.slice(2).some((a) => a === '--help' || a === '-h');

function prepare(args) {
  const name = args.slice(0, 2).join(' ');
  const command = COMMANDS[name];
  const { flags, words } = parseFlags(command.flags, args.slice(2), name);
  checkFields(flags, command.fields ?? {}, name);
  return { command, flags, words };
}

function help(name) {
  const lines = Object.entries(COMMANDS[name].flags).filter(([flag]) => flag.startsWith('--')).map(([flag, kind]) => `  ${flag}${kind === B ? '' : ' <value>'}`);
  return `gh ${name}, answered by forge over REST in a cloud session.\n\nFLAGS\n${lines.join('\n')}\n`;
}

// All of `text` to stdout: one write to a pipe can take only a part, or none while a slow reader leaves it full.
function out(text) {
  let left = Buffer.from(text);
  while (left.length) {
    try {
      left = left.subarray(fs.writeSync(1, left));
    } catch (error) {
      if (error.code !== 'EAGAIN') throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
    }
  }
}

export function main(args) {
  const notes = new Set();
  const note = (text) => {
    if (!notes.has(text)) process.stderr.write(`${text}\n`);
    notes.add(text);
  };
  try {
    const kind = classify(args);
    if (kind === 'real') {
      const gh = realGh() ?? fail('gh is not installed');
      const r = spawnSync(gh, args, { stdio: 'inherit' });
      if (r.error) fail(`gh could not be run: ${r.error.message}`);
      return r.status ?? 1;
    }
    if (kind === 'graphql') {
      graphql(args.slice(1), { out });
      return 0;
    }
    if (wantsHelp(args)) {
      out(help(args.slice(0, 2).join(' ')));
      return 0;
    }
    const { command, flags, words } = prepare(args);
    command.run(flags, words, { out, note });
    return 0;
  } catch (error) {
    process.stderr.write(`${error instanceof GhError ? error.message : `forge-gh failed: ${error.stack}`}\n`);
    return 1;
  }
}

function invokedDirectly() {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (invokedDirectly()) process.exitCode = main(process.argv.slice(2));
