# Contributing to PawHaven

Thank you for your interest in PawHaven. Contributions are welcome, whether they improve the application, documentation, tests, tooling, or animal-rescue knowledge.

## 1. Start with an issue

**Create an issue before starting implementation and before opening a pull request.** This applies to every proposed contribution, including bug fixes, features, refactors, and documentation changes.

1. Search existing issues to avoid duplicates.
2. Open an issue describing the problem or proposal, its context, and the expected outcome. For defects, include reproducible steps and the observed behavior where possible.
3. Discuss the scope and proposed approach with the maintainers.
4. Wait until the issue is accepted and its scope is clear before implementing it.

For small changes, keep the issue concise, but do not skip this step. If an existing issue already covers the work, use that issue rather than creating a duplicate.

## 2. Set up your working branch

Choose the workflow that matches your repository permissions. **Forking is not required for contributors who already have write access.**

### External contributors (no write access)

1. Fork the repository to your GitHub account.
2. Clone your fork and configure the upstream repository:

   ```bash
   git clone https://github.com/<your-github-username>/PawHaven-FullStack-React-NodeJS.git
   cd PawHaven-FullStack-React-NodeJS
   git remote add upstream https://github.com/aoda-zhang/PawHaven-FullStack-React-NodeJS.git
   ```

3. Fetch the latest upstream changes and create your branch from the target base branch:

   ```bash
   git fetch upstream
   git switch -c docs/pw-<issue-number>-short-description upstream/main
   ```

4. Push the branch to your fork and open a pull request against the corresponding upstream base branch.

### Collaborators (write access)

1. Clone the main repository if you have not already:

   ```bash
   git clone https://github.com/aoda-zhang/PawHaven-FullStack-React-NodeJS.git
   cd PawHaven-FullStack-React-NodeJS
   ```

2. Update the target base branch and create a focused branch:

   ```bash
   git switch main
   git pull --ff-only
   git switch -c docs/pw-<issue-number>-short-description
   ```

3. Push the branch to the main repository and open a pull request against the intended base branch.

Use the issue number in the branch name (for example, `docs/pw-322-contributor-guidance`). Choose a type prefix that reflects the change, such as `feat/`, `fix/`, `refactor/`, `docs/`, or `chore/`. Follow any more specific branch rules documented by the repository.

## 3. Implement a focused change

- Keep each pull request focused on one issue and one coherent outcome.
- Do not bundle unrelated cleanup, refactoring, formatting, or behavior changes.
- Follow the existing architecture, development patterns, and conventions in the relevant project documentation.
- Add or update tests when behavior changes; update documentation when usage or project behavior changes.
- Avoid introducing dependencies or abstractions that are not needed for the issue.
- If investigation shows that the agreed scope must change, discuss the change in the issue before expanding the implementation.

## 4. Validate your changes

Run the checks relevant to the files and behavior you changed. For code changes, use the repository's existing scripts as applicable:

```bash
pnpm typecheck
pnpm lint
pnpm test
```

Run additional focused tests or build checks when relevant. Do not report checks as passing unless they actually ran and passed. If a check cannot be run, explain why in the pull request.

For local setup and available scripts, see [Local Development](./docs/context/development.md).

## 5. Open a pull request linked to the issue

1. Open a pull request against the intended base branch.
2. Use the repository pull request template.
3. Include the issue reference in the pull request description using GitHub closing syntax, for example:

   ```text
   Closes #322
   ```

4. Summarize what changed, why it changed, and how it was verified. Include screenshots or other evidence for user-facing changes where useful.
5. Keep the pull request limited to the issue's agreed scope and respond to review feedback with focused follow-up commits.

**Every pull request must link to its issue.** A pull request without a valid issue reference is not ready for review. GitHub's closing keywords (such as `Closes`, `Fixes`, or `Resolves`) automatically close the linked issue when the pull request is merged.

## 6. Review and merge

- Maintainers review contributions for correctness, scope, tests, security, accessibility, and consistency with project architecture.
- Address requested changes and keep the discussion focused on the issue.
- Required status checks must pass before merge.
- Maintainers decide when a contribution is ready to merge. Opening a pull request does not imply approval or merge.

Thank you for helping improve PawHaven and the support it provides to stray animals.
