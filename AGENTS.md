# Instructions for coding agents

- Read the relevant source and tests before changing behavior. Keep changes focused and cover user-visible behavior with automated tests.
- Use conventional commit messages when preparing commits; they drive automated versioning and changelog generation.
- For release setup, release steps, or failed-publication recovery, follow [`docs/releasing.md`](docs/releasing.md).
- Do not bump package versions with `npm version`, create/push release tags manually, or publish from a developer machine. Release Please owns version updates and GitHub Actions publishes through npm Trusted Publishing.
- Keep `.github/workflows/publish.yml` as the workflow filename because npm Trusted Publisher is configured against it.

## Git workflow

- Start new work branches from the latest `main`, even when a feature or fix branch is checked out.
- A request to merge into `main` authorizes opening or reusing the relevant pull request and completing its merge. Use a Conventional Commit PR title, wait for the required checks and reviews, then squash and merge.
- After GitHub confirms that the PR is merged, verify a clean worktree and match the local work branch tip against the merged PR head before deleting it. Verify GitHub's automatic deletion of the remote branch. If it still exists, delete it only if its tip matches the merged PR head. Preserve any branch with a changed tip and report it.
