const { readFileSync } = require('node:fs');
const path = require('node:path');

const CODE_EXTENSIONS = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs']);
const FORMAT_EXTENSIONS = new Set([
  ...CODE_EXTENSIONS,
  '.json', '.jsonc', '.json5', '.md', '.mdx', '.yaml', '.yml',
  '.css', '.scss', '.html', '.svg',
]);
const SHA_PATTERN = /^[a-f0-9]{40}$/i;

function normalizeSourcePath(filePath) {
  if (
    typeof filePath !== 'string' ||
    filePath.length === 0 ||
    filePath.startsWith('/') ||
    filePath.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(filePath) ||
    filePath.split('/').some((segment) => segment === '' || segment === '.' || segment === '..') ||
    path.posix.normalize(filePath) !== filePath ||
    !FORMAT_EXTENSIONS.has(path.posix.extname(filePath).toLowerCase())
  ) {
    throw new Error('Rejected unsafe or unsupported auto-fix path: ' + String(filePath));
  }
  return filePath;
}

function decodeBase64(value, filePath) {
  if (typeof value !== 'string') {
    throw new Error('Missing base64 file content for ' + filePath + '.');
  }
  const decoded = Buffer.from(value, 'base64');
  if (decoded.toString('base64') !== value) {
    throw new Error('Invalid base64 file content for ' + filePath + '.');
  }
  return decoded;
}

function validateArtifactFiles(files, projectRoots, treeEntries) {
  if (!Array.isArray(files) || files.length === 0 || files.length > 200) {
    throw new Error('Auto-fix artifact must contain between 1 and 200 files.');
  }
  const seen = new Set();
  let totalBytes = 0;
  return files.map((file) => {
    const filePath = normalizeSourcePath(file && file.path);
    if (seen.has(filePath)) {
      throw new Error('Duplicate auto-fix path: ' + filePath);
    }
    seen.add(filePath);
    const belongsToProject = [...projectRoots].some((root) =>
      root === '' ? true : filePath.startsWith(root + '/'),
    );
    const belongsToFormatterScope = [...projectRoots].some((root) =>
      filePath.startsWith(root + '/src/') || filePath.startsWith(root + '/.storybook/'),
    );
    if (!belongsToProject || !belongsToFormatterScope) {
      throw new Error('Auto-fix path is outside the affected workspace formatter scope: ' + filePath);
    }
    const existing = treeEntries.get(filePath);
    if (!existing || existing.type !== 'blob' || !['100644', '100755'].includes(existing.mode)) {
      throw new Error('Auto-fix path is not an existing regular source file: ' + filePath);
    }
    const content = decodeBase64(file.content_base64, filePath);
    if (content.length > 1000000) {
      throw new Error('Auto-fix file exceeds 1 MB: ' + filePath);
    }
    totalBytes += content.length;
    if (totalBytes > 10000000) {
      throw new Error('Auto-fix artifact exceeds the 10 MB total limit.');
    }
    return { path: filePath, mode: existing.mode, content_base64: file.content_base64 };
  });
}

function isReusableFixCommit(commit, expectedHeadSha, expectedTreeSha) {
  return Boolean(
    commit &&
    Array.isArray(commit.parents) &&
    commit.parents.length === 1 &&
    commit.parents[0].sha === expectedHeadSha &&
    commit.tree &&
    commit.tree.sha === expectedTreeSha
  );
}

async function findProjectRoots(github, owner, repo, headSha, changedFiles) {
  const roots = new Set();
  const packageCache = new Map();
  for (const changed of changedFiles) {
    if (changed.status === 'removed' || !CODE_EXTENSIONS.has(path.posix.extname(changed.filename).toLowerCase())) {
      continue;
    }
    const segments = changed.filename.split('/');
    for (let depth = segments.length - 1; depth >= 1; depth -= 1) {
      const directory = segments.slice(0, depth).join('/');
      const packagePath = (directory ? directory + '/' : '') + 'package.json';
      if (!packageCache.has(packagePath)) {
        try {
          const response = await github.rest.repos.getContent({
            owner,
            repo,
            path: packagePath,
            ref: headSha,
          });
          if (response.data.type !== 'file' || !response.data.content) {
            packageCache.set(packagePath, null);
          } else {
            const packageJson = JSON.parse(Buffer.from(response.data.content, 'base64').toString('utf8'));
            packageCache.set(
              packagePath,
              packageJson.name && packageJson.scripts && packageJson.scripts.lint
                ? directory
                : null,
            );
          }
        } catch (error) {
          if (error.status === 404) packageCache.set(packagePath, null);
          else throw error;
        }
      }
      const projectRoot = packageCache.get(packagePath);
      if (projectRoot !== null) {
        roots.add(projectRoot);
        break;
      }
    }
  }
  return roots;
}

async function publishAutoFix({ github, context, core, payloadPath }) {
  const owner = context.repo.owner;
  const repo = context.repo.repo;
  const workflowRunId = context.payload.workflow_run.id;
  const workflowRunResponse = await github.rest.actions.getWorkflowRun({
    owner,
    repo,
    run_id: workflowRunId,
  });
  const workflowRun = workflowRunResponse.data;
  if (
    workflowRun.path !== '.github/workflows/auto-fix.yml' ||
    workflowRun.event !== 'pull_request' ||
    workflowRun.conclusion !== 'success' ||
    !workflowRun.repository ||
    workflowRun.repository.full_name !== owner + '/' + repo ||
    !workflowRun.head_repository ||
    workflowRun.head_repository.full_name !== owner + '/' + repo
  ) {
    throw new Error('The completed workflow run is not a trusted same-repository PR Auto-fix run.');
  }

  const payload = JSON.parse(readFileSync(payloadPath, 'utf8'));
  if (!payload || !Array.isArray(payload.files)) {
    throw new Error('Auto-fix artifact must contain a files array.');
  }
  const pullRequestNumber = workflowRun.pull_requests && workflowRun.pull_requests[0]
    ? workflowRun.pull_requests[0].number
    : null;
  if (
    payload.version !== 1 ||
    !SHA_PATTERN.test(payload.base_sha || '') ||
    payload.expected_head_sha !== workflowRun.head_sha ||
    payload.head_ref !== workflowRun.head_branch ||
    Number(payload.pr_number) !== pullRequestNumber
  ) {
    throw new Error('Auto-fix artifact metadata does not match its originating workflow run.');
  }
  if (payload.changed === false) {
    if (payload.files.length !== 0) throw new Error('A no-change artifact must not contain files.');
    core.info('Auto-fix found no changes; nothing to publish.');
    return;
  }
  if (payload.changed !== true) {
    throw new Error('Auto-fix artifact has an invalid changed flag.');
  }

  const pullRequestResponse = await github.rest.pulls.get({
    owner,
    repo,
    pull_number: pullRequestNumber,
  });
  const pullRequest = pullRequestResponse.data;
  if (
    pullRequest.state !== 'open' ||
    !pullRequest.head.repo ||
    pullRequest.head.repo.full_name !== owner + '/' + repo ||
    pullRequest.head.ref !== payload.head_ref
  ) {
    core.info('The target PR is closed or its head branch changed; skipping this stale auto-fix artifact.');
    return;
  }

  const changedFiles = await github.paginate(github.rest.pulls.listFiles, {
    owner,
    repo,
    pull_number: pullRequestNumber,
    per_page: 100,
  });
  const projectRoots = await findProjectRoots(
    github,
    owner,
    repo,
    payload.expected_head_sha,
    changedFiles,
  );
  if (projectRoots.size === 0) {
    throw new Error('Could not identify the lint-enabled workspace projects changed by this PR.');
  }

  const baseCommitResponse = await github.rest.git.getCommit({
    owner,
    repo,
    commit_sha: payload.expected_head_sha,
  });
  const baseTreeSha = baseCommitResponse.data.tree.sha;
  const treeResponse = await github.rest.git.getTree({
    owner,
    repo,
    tree_sha: baseTreeSha,
    recursive: '1',
  });
  if (treeResponse.data.truncated) {
    throw new Error('The PR source tree was truncated; refusing to validate a partial tree.');
  }
  const treeEntries = new Map(treeResponse.data.tree.map((entry) => [entry.path, entry]));
  const files = validateArtifactFiles(payload.files, projectRoots, treeEntries);

  const blobs = await Promise.all(files.map((file) =>
    github.rest.git.createBlob({
      owner,
      repo,
      content: file.content_base64,
      encoding: 'base64',
    }),
  ));
  const newTree = await github.rest.git.createTree({
    owner,
    repo,
    base_tree: baseTreeSha,
    tree: files.map((file, index) => ({
      path: file.path,
      mode: file.mode,
      type: 'blob',
      sha: blobs[index].data.sha,
    })),
  });

  let publishedHeadSha = null;
  if (pullRequest.head.sha !== payload.expected_head_sha) {
    const currentCommit = await github.rest.git.getCommit({
      owner,
      repo,
      commit_sha: pullRequest.head.sha,
    });
    if (!isReusableFixCommit(currentCommit.data, payload.expected_head_sha, newTree.data.sha)) {
      core.info('The PR branch advanced independently; skipping this stale auto-fix artifact.');
      return;
    }
    publishedHeadSha = pullRequest.head.sha;
    core.info('Reusing the previously published auto-fix commit ' + publishedHeadSha + '.');
  } else {
    const newCommit = await github.rest.git.createCommit({
      owner,
      repo,
      message: 'style(ci): auto-fix workspace lint issues',
      tree: newTree.data.sha,
      parents: [payload.expected_head_sha],
    });
    try {
      await github.rest.git.updateRef({
        owner,
        repo,
        ref: 'heads/' + payload.head_ref,
        sha: newCommit.data.sha,
        force: false,
      });
      publishedHeadSha = newCommit.data.sha;
      core.info('Published auto-fix commit ' + publishedHeadSha + '.');
    } catch (error) {
      const refreshedPullRequest = await github.rest.pulls.get({
        owner,
        repo,
        pull_number: pullRequestNumber,
      });
      const refreshedCommit = await github.rest.git.getCommit({
        owner,
        repo,
        commit_sha: refreshedPullRequest.data.head.sha,
      });
      if (!isReusableFixCommit(refreshedCommit.data, payload.expected_head_sha, newTree.data.sha)) {
        if (refreshedPullRequest.data.head.sha !== payload.expected_head_sha) {
          core.info('The PR advanced during publication; skipping this stale auto-fix artifact.');
          return;
        }
        throw error;
      }
      publishedHeadSha = refreshedPullRequest.data.head.sha;
      core.info('A concurrent publisher already pushed the matching auto-fix commit ' + publishedHeadSha + '.');
    }
  }

  const finalPullRequest = await github.rest.pulls.get({
    owner,
    repo,
    pull_number: pullRequestNumber,
  });
  if (finalPullRequest.data.head.sha !== publishedHeadSha) {
    core.info('The PR advanced after publication; skipping Gate Check dispatch for the stale commit.');
    return;
  }
  await github.rest.actions.createWorkflowDispatch({
    owner,
    repo,
    workflow_id: 'pull-request.yml',
    ref: payload.head_ref,
    inputs: {
      base_sha: finalPullRequest.data.base.sha,
      pr_number: String(pullRequestNumber),
    },
  });
  core.info('Dispatched Gate Check for PR #' + pullRequestNumber + ' at ' + publishedHeadSha + '.');
}

module.exports = {
  findProjectRoots,
  isReusableFixCommit,
  normalizeSourcePath,
  publishAutoFix,
  validateArtifactFiles,
};
