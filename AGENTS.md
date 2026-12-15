# AGENTS.md

This file provides guidance to AI coding agents when working with code in this repository.


## Development Workflow

1. Use `rg` for text and file discovery; read the relevant code before editing.
2. Run the narrowest relevant local checks before pushing. Common checks:
   - Backend: `cargo test` or a focused `cargo test <name>`
   - Frontend: `cd frontend && npm test` / `npm run build` as relevant
   - Formatting/sanity: `git diff --check`

## Commands

### Rust Backend
```bash
cargo run                    # Dev mode
cargo build --release        # Release build
cargo test                   # All tests
cargo test --lib <test_name> # Single test
```

### Local Dev
- Default to single-port mode: build the frontend, run the Rust server, and open `http://localhost:18080`.
- Do not start the Vite dev server (`5173`) unless the user explicitly asks for frontend hot reload/debugging.
- Default backend port is `18080`; check whether the port is already in use before starting the server.
- If `18080` is occupied, use the next available port instead of reclaiming the process blindly.
- Prefer explicit port override for local runs: `SERVER_PORT=18080 cargo run`.

### Frontend
```bash
cd frontend && npm install && npm run dev    # Hot-reload frontend only; keep proxy aligned with SERVER_PORT
cd frontend && npm run build                 # Builds to frontend/dist/
```

## Contribution Workflow

- Changes never land on `main` directly: branch -> PR -> merge. Branch names: `feat/xxx`, `fix/xxx`, `chore/xxx`.
- Commit messages follow Conventional Commits: `<type>(<scope>): <description>`; types: `feat` / `fix` / `docs` / `refactor` / `test` / `chore`.
- A PR is merged only after the "CI" workflow is green (cargo check/test, frontend test/build, dependency audit).
- Version numbers move only through release PRs prepared by `scripts/release.sh`; `Cargo.lock` must stay in sync with `Cargo.toml` (Docker builds with `cargo build --locked`).

## Release Workflow

- Releases use the two-phase `scripts/release.sh` (fork-only; it refuses to run unless the remote resolves to `shuiyind/reader-next`):
  1. `./scripts/release.sh [vX.Y.Z|--major|--minor|--patch]`: bumps Cargo.toml, Cargo.lock, frontend and tests/e2e versions on branch `chore/release-vX.Y.Z` and opens a draft PR.
  2. After CI is green and the PR is merged: `git switch main && git pull --ff-only origin main && ./scripts/release.sh --finish vX.Y.Z`: pushes the tag (triggering the Docker publish workflow) and creates the GitHub Release.
- Do not push version tags or create GitHub Releases by hand; the script is idempotent and safe to re-run.
- After the Docker publish workflow is queued or running, do not wait for completion by default. Wait only when the user explicitly needs immediate deploy verification or the workflow has recently been unstable.
- Release notes must summarize the actual service/product changes since the previous release. Inspect the diff, relevant files, and user-facing behavior; do not copy commit messages directly as release details.
- When writing release notes, call out backend/API/schema/storage changes, frontend behavior changes, deployment or Docker-impacting changes, and known risks or follow-up checks.

## Configuration

Loaded from `.env` file (via `dotenvy`) or environment variables. Separator is `__` for nested keys. See `.env.example` for all options.

Key settings:
- `SERVER_HOST` / `SERVER_PORT` — default `0.0.0.0:18080`
- `DATABASE_URL` — SQLite path, default `sqlite:storage/reader.db?mode=rwc`
- `WEB_ROOT` — static files path, default `frontend/dist`
- `SECURE` / `SECURE_KEY` — security mode toggle
- `INVITE_CODE` — registration gate
- `USER_LIMIT` / `USER_BOOK_LIMIT` — default 50 / 2000
- `LOG_LEVEL` — default `info`
- `REQUEST_TIMEOUT_SECS` — default 15
