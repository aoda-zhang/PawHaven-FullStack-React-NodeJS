#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];

function read(path, required = true) {
  const full = join(root, path);
  if (!existsSync(full)) {
    if (required) failures.push(`missing required workflow file: ${path}`);
    return '';
  }
  return readFileSync(full, 'utf8');
}

function frontmatter(content, name) {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!match) {
    failures.push(`${name} is missing valid YAML frontmatter`);
    return '';
  }
  return match[1];
}

// OpenCode applies the last matching permission rule, so collect every rule for
// an action — legacy scalar map, legacy nested map, and the V2 list form — and
// judge by position.
function actionRules(text, action) {
  const key = action.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rules = [];

  for (const m of text.matchAll(
    new RegExp(`^[ \\t]*${key}:[ \\t]*(allow|deny)[ \\t]*$`, 'gm'),
  )) {
    rules.push({ index: m.index, resource: '*', effect: m[1] });
  }

  const block = text.match(
    new RegExp(`^[ \\t]*${key}:[ \\t]*\\n((?:[ \\t]{4,}[^\\n]*\\n?)*)`, 'm'),
  );
  if (block) {
    for (const m of block[1].matchAll(
      /['"]?([^'"\n]+?)['"]?[ \t]*:[ \t]*(allow|deny)/g,
    )) {
      rules.push({
        index: block.index + m.index,
        resource: m[1].trim(),
        effect: m[2],
      });
    }
  }

  for (const m of text.matchAll(
    new RegExp(
      `-\\s*action:\\s*${key}\\s*\\n\\s*resource:\\s*(.+?)\\s*\\n\\s*effect:\\s*(allow|deny)`,
      'gm',
    ),
  )) {
    rules.push({
      index: m.index,
      resource: m[1].replace(/^['"]|['"]$/g, '').trim(),
      effect: m[2],
    });
  }

  return rules.sort((a, b) => a.index - b.index);
}

function deniesAction(text, action) {
  const rules = actionRules(text, action);
  const wildcardDeny = rules.findLast(
    (rule) => rule.resource === '*' && rule.effect === 'deny',
  );
  if (!wildcardDeny) return false;
  return !rules.some(
    (rule) => rule.effect === 'allow' && rule.index > wildcardDeny.index,
  );
}

function deniesEdit(text) {
  return deniesAction(text, 'edit');
}

// pr-reviewer keeps the legacy nested `bash:` map; the V2 agents use `shell`.
function deniesShell(text) {
  return deniesAction(text, /\bbash\b/.test(text) ? 'bash' : 'shell');
}

function checkSkill(name, review = false) {
  const content = read(`.opencode/skills/${name}/SKILL.md`);
  const meta = frontmatter(content, `skill ${name}`);
  if (!new RegExp(`^name:\\s*${name}\\s*$`, 'm').test(meta)) {
    failures.push(`Skill frontmatter name must be ${name}`);
  }
  if (
    review &&
    !/finding format defined by the Reviewer agent/i.test(content)
  ) {
    failures.push(
      `${name} must reference the shared finding format instead of duplicating it`,
    );
  }
}

function requirePattern(content, pattern, message) {
  if (!pattern.test(content)) failures.push(message);
}

const agentNames = [
  'orchestrator',
  'architect',
  'explorer',
  'implementer',
  'tester',
  'reviewer',
  'pr-reviewer',
  'build',
];
const agents = Object.fromEntries(
  agentNames.map((name) => [name, read(`.opencode/agents/${name}.md`)]),
);
const commands = Object.fromEntries(
  ['feature', 'bug-fix', 'refactor', 'document'].map((name) => [
    name,
    read(`.opencode/commands/${name}.md`),
  ]),
);
const config = read('.opencode/opencode.json');
const constraints = read('docs/context/agent-constraints.md');
const instructions = read('AGENTS.md');
const prWorkflow = read('.github/workflows/opencode-review.yml.disabled');
const teamGuide = read('docs/how-i-build/how-i-build-my-agent-team.md');

for (const name of ['frontend', 'backend']) {
  if (existsSync(join(root, `.opencode/agents/${name}.md`)))
    failures.push(
      `fixed ${name} agent must be removed; route from actual scope`,
    );
}
if (!/"default_agent"\s*:\s*"orchestrator"/.test(config))
  failures.push('default_agent must remain orchestrator');

const orchestratorMeta = frontmatter(agents.orchestrator, 'orchestrator');
if (
  !deniesEdit(orchestratorMeta) ||
  !/explicit approval/i.test(agents.orchestrator) ||
  !/actual.*scope|scope.*actual/i.test(agents.orchestrator) ||
  !/not a fixed domain label|fixed frontend\/backend lanes/i.test(
    agents.orchestrator,
  )
) {
  failures.push(
    'orchestrator must deny edits, require approval, and route from actual scope, not fixed lanes',
  );
}

if (!deniesEdit(orchestratorMeta) || !deniesShell(orchestratorMeta)) {
  failures.push(
    'orchestrator must deny edit and shell so it cannot write files or run commands',
  );
}

const protectedCommands = ['git commit *', 'git push *'];

// The publishing gate is the only per-command restriction, so parse the list
// form and the legacy nested map together and include `ask`.
function shellRules(text) {
  const action = /\bbash\b/.test(text) ? 'bash' : 'shell';
  const rules = [];
  const block = text.match(
    new RegExp(`^[ \\t]*${action}:[ \\t]*\\n((?:[ \\t]{4,}[^\\n]*\\n?)*)`, 'm'),
  );
  if (block) {
    for (const m of block[1].matchAll(
      /['"]?([^'"\n]+?)['"]?[ \t]*:[ \t]*(allow|deny|ask)/g,
    )) {
      rules.push({
        index: block.index + m.index,
        resource: m[1].trim(),
        effect: m[2],
      });
    }
  }
  for (const m of text.matchAll(
    new RegExp(
      `-\\s*action:\\s*${action}\\s*\\n\\s*resource:\\s*(.+?)\\s*\\n\\s*effect:\\s*(allow|deny|ask)`,
      'gm',
    ),
  )) {
    rules.push({
      index: m.index,
      resource: m[1].replace(/^['"]|['"]$/g, '').trim(),
      effect: m[2],
    });
  }
  return rules.sort((a, b) => a.index - b.index);
}

for (const name of agentNames) {
  const rules = shellRules(frontmatter(agents[name], name));
  const broad = rules.findLast((rule) => rule.resource === '*');
  if (!broad) {
    failures.push(`${name} must declare a broad shell permission`);
    continue;
  }
  const after = rules.filter((rule) => rule.index > broad.index);
  // Resources are globs and OpenCode applies the last match, so `git *: allow`
  // after an exact `git push *: deny` re-enables publishing.
  const resourcePattern = (resource) =>
    new RegExp(
      `^${resource
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\\\*/g, '.*')}$`,
    );
  const effectFor = (command) => {
    const rule = after.findLast((candidate) =>
      resourcePattern(candidate.resource).test(command),
    );
    return rule?.effect ?? broad.effect;
  };
  const unsupported = after.filter(
    (rule) =>
      !protectedCommands.includes(rule.resource) && rule.effect !== 'allow',
  );
  if (unsupported.length) {
    failures.push(
      `${name} must restrict only ${protectedCommands.join(' and ')}, found ${unsupported
        .map((rule) => rule.resource)
        .join(', ')}`,
    );
  }
  if (name === 'build') {
    if (!protectedCommands.every((command) => effectFor(command) === 'allow')) {
      failures.push('build must allow git commit and git push');
    }
    continue;
  }
  if (broad.effect === 'allow') {
    failures.push(`${name} must not allow every shell command`);
  }
  if (name === 'tester' && broad.effect !== 'ask') {
    failures.push('tester must ask before every shell command');
  }
  const protectedEffects = protectedCommands.map((command) =>
    effectFor(command),
  );
  if (
    broad.effect !== 'deny' &&
    !protectedEffects.every((effect) => effect === 'deny')
  ) {
    failures.push(
      `${name} must deny all shell or deny git commit and git push`,
    );
  } else if (
    broad.effect === 'deny' &&
    !protectedEffects.every((effect) => effect === 'deny')
  ) {
    failures.push(
      `${name} must not re-allow git commit or git push after denying shell`,
    );
  }
}

const allowedSubagents = [
  'architect',
  'explorer',
  'implementer',
  'tester',
  'reviewer',
  'pr-reviewer',
];
const subagentRules = actionRules(orchestratorMeta, 'subagent');
const wildcardDeny = subagentRules.findLast(
  (rule) => rule.resource === '*' && rule.effect === 'deny',
);
const deniedThenAllowed = (name) => {
  if (wildcardDeny === undefined) return false;
  const rule = subagentRules
    .filter((candidate) => candidate.resource === name)
    .at(-1);
  return rule?.effect === 'allow' && rule.index > wildcardDeny.index;
};
if (
  !wildcardDeny ||
  !allowedSubagents.every(deniedThenAllowed) ||
  subagentRules.some(
    (rule) =>
      rule.index > wildcardDeny.index &&
      rule.effect === 'allow' &&
      !allowedSubagents.includes(rule.resource),
  )
) {
  failures.push(
    'orchestrator must deny all subagents, then allow only architect, explorer, implementer, tester, reviewer, and pr-reviewer',
  );
}

if (
  !/explicitly approved/i.test(agents.implementer) ||
  !/`development`/.test(agents.implementer) ||
  !/`ui-component-catalog`/.test(agents.implementer) ||
  !/action:\s*skill/.test(frontmatter(agents.implementer, 'implementer'))
) {
  failures.push(
    'implementer must require approval and route through development Skills',
  );
}
if (!/`verification`/.test(agents.tester)) {
  failures.push(
    'tester must load shared verification guidance and relevant test Skills',
  );
}
function requireRoutingInstruction(content, conditionPattern, actionPattern, message) {
  const matchingLine = content
    .split(/\r?\n/)
    .find((line) => conditionPattern.test(line) && actionPattern.test(line));
  if (
    !matchingLine ||
    /\b(?:do not|don't|never|must not|should not)\b/i.test(matchingLine)
  ) {
    failures.push(message);
  }
}

requireRoutingInstruction(
  agents.implementer,
  /creating or changing tests, fixtures, test configuration, coverage, or test-related CI/i,
  /also `testing`/i,
  'implementer must positively route test changes and test infrastructure to the Testing Skill',
);
requireRoutingInstruction(
  agents.tester,
  /verification.*execution\/evidence rules/i,
  /`testing`.*test-quality.*layer-selection rules/i,
  'tester must load Testing Skill for test-quality and layer-selection rules',
);
requireRoutingInstruction(
  agents.reviewer,
  /test files, fixtures, test configuration, coverage/i,
  /`testing`.*in addition to `code-review`/i,
  'reviewer must positively route test-related diffs to the Testing Skill',
);
requireRoutingInstruction(
  agents['pr-reviewer'],
  /test files, fixtures, test configuration, coverage, or test-related CI/i,
  /also load `testing`/i,
  'pr-reviewer must positively route test-related diffs to the Testing Skill',
);
for (const skill of [
  'development',
  'verification',
  'ui-component-catalog',
  'code-commit',
  'testing',
])
  checkSkill(skill);
checkSkill('code-review', true);
for (const name of ['code-review']) {
  if (!agents.reviewer.includes(name) || !agents['pr-reviewer'].includes(name))
    failures.push(
      `reviewer and pr-reviewer must route to ${name} when applicable`,
    );
}
for (const [name, content] of Object.entries(commands)) {
  if (
    !/wait for explicit user approval|wait for explicit approval/i.test(
      content,
    ) ||
    !/before (any )?(modification|editing|modifying files)/i.test(content)
  ) {
    failures.push(`${name} command must enforce approval before modifications`);
  }
}
if (
  !/approval before every modification/i.test(constraints) ||
  !/No size-, urgency-, reversibility-, or domain-based exception/i.test(
    constraints,
  )
) {
  failures.push(
    'canonical constraints must require approval before every modification without exceptions',
  );
}
if (
  !/agent-constraints\.md/.test(instructions) ||
  !/explicit user approval/i.test(instructions)
) {
  failures.push(
    'AGENTS.md must point to canonical constraints and state the approval gate',
  );
}
const prMeta = frontmatter(agents['pr-reviewer'], 'pr-reviewer');
if (
  !/edit:\s*deny/.test(prMeta) ||
  !deniesShell(prMeta) ||
  !/agent:\s*pr-reviewer/.test(prWorkflow) ||
  !/contents:\s*read/.test(prWorkflow) ||
  /contents:\s*write/.test(prWorkflow) ||
  !/pull-requests:\s*write/.test(prWorkflow)
) {
  failures.push(
    'PR review must remain read-only for repository contents and use the dedicated reviewer',
  );
}

requirePattern(
  teamGuide,
  /Agent execution matrix/i,
  'agent-team guide must document the execution matrix',
);
requirePattern(
  teamGuide,
  /Parallelization contract/i,
  'agent-team guide must document parallelization conditions',
);
requirePattern(
  teamGuide,
  /Human approval/i,
  'agent-team guide must retain the human approval gate',
);
requirePattern(
  agents.orchestrator,
  /Parallelization gate/i,
  'orchestrator must define a parallelization gate',
);
requirePattern(
  agents.architect,
  /work units/i,
  'architect must define bounded work units',
);
requirePattern(
  agents.architect,
  /file ownership/i,
  'architect must define file ownership boundaries',
);
requirePattern(
  agents.implementer,
  /Never concurrently edit the same file/i,
  'implementer must prevent concurrent file-write conflicts',
);
requirePattern(
  agents.tester,
  /Before parallel execution/i,
  'tester must check isolation before parallel test execution',
);
requirePattern(
  agents.reviewer,
  /Loading multiple Skills.*does not create independent reviewers/i,
  'reviewer must distinguish Skills from independent reviewers',
);
requirePattern(
  agents.reviewer,
  /deduplicate/i,
  'reviewer must consolidate duplicate findings',
);

if (/\bscout\b/.test(commands['bug-fix']))
  failures.push('bug-fix command references undefined scout agent');

if (failures.length) {
  for (const failure of failures) console.error(`FAIL ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    'agent-workflow-check: OK — approval gates, scope-based Skill routing, parallelization safety, shared review format, and read-only PR review are configured',
  );
}
