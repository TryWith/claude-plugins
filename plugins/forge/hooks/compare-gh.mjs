// Compares forge-gh.mjs with the real gh: the same reads through both, on public pull requests and Issues.
// Run by hand, on a machine where `gh` is logged in, after a change to forge-gh.mjs or a new gh version:
//
//   node plugins/forge/hooks/compare-gh.mjs
//
// It only reads. It is not a test in CI, because it needs a login, the network and other people's pull requests, which
// change. The review threads and the draft mark cannot be compared: their routes exist only in a cloud session.
// Exit 1 when an answer differs in a way KNOWN does not list.
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { realGh } from './forge-gh.mjs';

const PROGRAM = path.join(path.dirname(fileURLToPath(import.meta.url)), 'forge-gh.mjs');

// What REST does not give, as the header of forge-gh.mjs says, by the end of the path. Not counted as a difference.
const KNOWN = /\.(?:isMinimized|minimizedReason|reactionGroups|viewerDidAuthor|includesCreatedEdit|author\.name|authors|repository\.id|repository\.owner\.id)$/;

const PR = 'number,title,body,state,isDraft,url,baseRefName,headRefName,headRefOid,isCrossRepository,labels,files,commits,comments,reviews,reviewRequests,reviewDecision,statusCheckRollup,closingIssuesReferences,createdAt,mergedAt,closedAt,mergeable,author,headRepositoryOwner';
const ISSUE = 'number,title,body,state,url,labels,milestone,createdAt,closedAt,comments,parent,subIssues,blockedBy,blocking,closedByPullRequestsReferences,issueType,author';
const HERE = 'TryWith/trywith-dev-agent-plugins';
const pr = (repo, n) => ['pr', 'view', String(n), '-R', repo, '--json', PR];
const issue = (repo, n) => ['issue', 'view', String(n), '-R', repo, '--json', ISSUE];
const checks = (repo, n) => ['pr', 'checks', String(n), '-R', repo, '--json', 'name,state,bucket,link,startedAt'];
const CASES = [
  ...[1, 25, 26].flatMap((n) => [pr(HERE, n), checks(HERE, n)]),
  ...[15407, 15446, 15436, 15431].flatMap((n) => [pr('cli/cli', n), checks('cli/cli', n)]),
  ...[15390, 15449, 15448, 15438].map((n) => issue('cli/cli', n)),
  issue('microsoft/vscode', 353081),
  ['issue', 'view', '999999999', '-R', HERE, '--json', 'title'],
  ['pr', 'view', '999999999', '-R', HERE, '--json', 'title'],
  ['pr', 'view', '25', '-R', HERE, '--json', 'body', '--template', '{{.body}}'],
  ['pr', 'view', '25', '-R', HERE, '--json', 'number,mergedAt,labels,title', '--jq', '.number,.mergedAt,.labels,.title'],
  ['pr', 'list', '-R', HERE, '--state', 'all', '--limit', '10', '--json', 'number,title,state,isDraft,url,headRefName,headRefOid,baseRefName,isCrossRepository'],
  ['pr', 'list', '-R', HERE, '--state', 'all', '--head', 'claude/forge-design-testcases', '--json', 'number,state'],
  ['issue', 'list', '-R', 'cli/cli', '--state', 'all', '--limit', '20', '--json', 'number,title,state,labels,milestone,url,createdAt'],
  ['label', 'list', '-R', HERE, '--limit', '100'],
  ['repo', 'view', HERE, '--json', 'nameWithOwner,visibility,defaultBranchRef,url'],
  ['search', 'issues', 'credential', 'helper', 'absolute', 'path', '--repo', 'cli/cli', '--include-prs', '--limit', '50', '--json', 'number,title,state,url,isPullRequest'],
];

function run(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { env: { ...process.env, FORGE_GH_REST: '1', GH_PROMPT_DISABLED: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', (e) => resolve({ status: -1, out, err: String(e) }));
    child.on('close', (status) => resolve({ status, out, err }));
  });
}

const parse = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

// Lists the paths where the two values differ. Lists of objects are compared in order, except the checks, which gh sorts.
function differences(real, ours, at, found) {
  if (Array.isArray(real) && Array.isArray(ours)) {
    if (real.length !== ours.length) found.push(`${at}: ${real.length} items, here ${ours.length}`);
    const key = (x) => (x && typeof x === 'object' && ('bucket' in x || 'conclusion' in x || 'context' in x) ? JSON.stringify([x.name ?? x.context, x.link ?? x.detailsUrl ?? x.targetUrl]) : '');
    const a = [...real].sort((x, y) => key(x).localeCompare(key(y)));
    const b = [...ours].sort((x, y) => key(x).localeCompare(key(y)));
    for (let i = 0; i < Math.min(a.length, b.length); i++) differences(a[i], b[i], `${at}[]`, found);
  } else if (real && ours && typeof real === 'object' && typeof ours === 'object') {
    for (const k of new Set([...Object.keys(real), ...Object.keys(ours)])) {
      if (KNOWN.test(`${at}.${k}`)) continue;
      if (!(k in ours)) found.push(`${at}.${k}: not given here (gh: ${JSON.stringify(real[k])})`);
      else if (!(k in real)) found.push(`${at}.${k}: only here (${JSON.stringify(ours[k])})`);
      else differences(real[k], ours[k], `${at}.${k}`, found);
    }
  } else if (at.endsWith('.reviewDecision') && ours === 'UNKNOWN') {
    // The rules of a repository are readable only with admin rights.
    console.log(`          reviewDecision: gh ${JSON.stringify(real)}, here UNKNOWN`);
  } else if (real !== ours) {
    found.push(`${at}: gh ${JSON.stringify(real)?.slice(0, 120)}, here ${JSON.stringify(ours)?.slice(0, 120)}`);
  }
}

const gh = realGh() ?? (console.error('gh is not installed'), process.exit(1));
let bad = 0;
const queue = [...CASES];
async function worker() {
  for (let args = queue.shift(); args; args = queue.shift()) {
    const [real, ours] = await Promise.all([run(gh, args), run(process.execPath, [PROGRAM, ...args])]);
    const found = [];
    if (real.status !== ours.status) found.push(`exit code: gh ${real.status}, here ${ours.status} (${ours.err.trim() || real.err.trim()})`);
    // Every search hit has the same score, so the order changes from one call to the next.
    const answers = [real, ours].map((r) => (args[0] === 'search' ? parse(r.out).sort((x, y) => x.number - y.number) : parse(r.out)));
    differences(...answers, '', found);
    const counts = new Map();
    for (const f of found) {
      const place = f.slice(0, f.indexOf(':'));
      counts.set(place, [...(counts.get(place) ?? []), f]);
    }
    if (found.length) bad++;
    console.log(`${found.length ? 'DIFFERS' : 'same   '} gh ${args.filter((a) => a !== PR && a !== ISSUE).join(' ')}`);
    for (const list of counts.values()) console.log(`          ${list[0]}${list.length > 1 ? ` (and ${list.length - 1} more)` : ''}`);
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
console.log(`${CASES.length} commands, ${bad} with differences`);
process.exitCode = bad ? 1 : 0;
