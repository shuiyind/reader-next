# Docker Deployment and Release

This document is the single Docker runbook for Reader Next.

## File layout

```text
Dockerfile                         # canonical image build entrypoint
deploy/
  compose.yml                      # simple user deployment
  compose.local.yml                # local always-on container bound to repo storage/
  Caddyfile                        # Caddy HTTPS reverse proxy config
  compose.caddy.yml                # production sample with Caddy
  env.docker.example               # deploy/compose.yml environment template
  env.prod.example                 # VPS deployment environment template
.github/workflows/docker-publish-user.yml # multi-arch GHCR publishing
```

Deprecated root files were removed: `Dockerfile.prod`, `Dockerfile.x86`, `docker-compose.prod.yml`, `DOCKER_RELEASE.md`, and `RELEASE_WORKFLOW.md`.

## Published image

Default image repo: `ghcr.io/shuiyind/reader-next`.

Tags:

- `latest`: newest tagged release.
- `vX.Y.Z`: exact release tag.
- `X.Y.Z`: exact release tag without the leading `v`.
- `X.Y`: newest patch release in a minor line.

Architectures:

- `linux/amd64`
- `linux/arm64`

## User deployment

Run from the repository root:

```bash
cp deploy/env.docker.example .env.docker
docker compose -f deploy/compose.yml up -d
```

Upgrade:

```bash
docker compose -f deploy/compose.yml pull
docker compose -f deploy/compose.yml up -d
```

Runtime contract:

- Container port: `18080`.
- Persistent data: `/app/storage`.
- Static frontend: `/app/web/dist`.
- Default database URL: `sqlite:/app/storage/reader.db?mode=rwc`.
- Secrets stay in `.env.docker` or `.env.prod`; never bake `SECURE_KEY` or `INVITE_CODE` into the image.

## Local dual-db workflow

If you want an always-on local container for day-to-day reading while keeping development writes isolated, run:

```bash
docker compose -f deploy/compose.local.yml up -d
```

Contract:

- Host port defaults to `28080`.
- Repo `storage/` is bind-mounted into `/app/storage`.
- The container uses the repo's current `storage/reader.db`.
- Local development should use a separate db such as `dev-storage/reader.db`.

Recommended dev startup:

```bash
cp .env.dev.example .env.dev
./scripts/run-dev.sh
```

## Production sample with Caddy

Set a real public hostname and edit the generated secrets before starting:

```bash
READER_DOMAIN=reader.example.com APP_DIR=/opt/reader/app scripts/deploy-do.sh
```

The script requires `READER_DOMAIN`, creates `.env.prod` with random `SECURE_KEY` and `INVITE_CODE`, and stores the file with mode `600`. Caddy listens on ports 80 and 443 and obtains/renews TLS certificates automatically for the configured public hostname. Port 80 is used only for ACME HTTP-01 and HTTP-to-HTTPS redirect.

If Caddy runs behind another TLS terminator, use `deploy/compose.yml` and bind `READER_PORT` only to the trusted proxy network instead of exposing it publicly.

## Backups and recovery

`/opt/reader/storage` contains SQLite data, uploads, and caches and must remain mounted across upgrades. Create an online SQLite-consistent archive with:

```bash
STORAGE_DIR=/opt/reader/storage \
BACKUP_DIR=/opt/reader/backups \
BACKUP_RETENTION_DAYS=14 \
/opt/reader/app/scripts/backup-storage.sh
```

Schedule that command daily with cron or a systemd timer. Keep backups on separate storage and periodically restore one into a staging directory to verify recovery. Back up `.env.prod` separately with restrictive permissions; never include secrets in the data archive.

The production compose file requires `.env.prod`, uses a persistent host directory for application data, and persists Caddy certificates/config under `/opt/reader`.

## Release flow

1. Verify changes locally.
2. Merge pull requests into `main` with squash merge; the PR title must be a conventional commit (`fix: ...`, `feat: ...`, `feat!: ...`), because release-please derives the version bump from it.
3. release-please then opens or updates the Release PR (`chore(main): release X.Y.Z`), which bumps `Cargo.toml`, `Cargo.lock`, `frontend/package*.json`, `tests/e2e/package*.json` and updates `CHANGELOG.md`.
4. Merge the Release PR. release-please tags `vX.Y.Z` and creates the GitHub Release, which triggers `.github/workflows/docker-publish-user.yml`.
5. The workflow builds `amd64` and `arm64` natively, then creates a multi-arch manifest.

Wait until the `Publish Docker image` workflow run for the `vX.Y.Z` tag has completed successfully, then verify the published image:

```bash
read -r -p 'Release tag (vX.Y.Z): ' release_tag
docker buildx imagetools inspect "ghcr.io/shuiyind/reader-next:${release_tag:?Enter the release tag}"
```

## Manual image test

```bash
docker build -t reader-next:local .
docker run --rm -p 18080:18080 -v reader-storage-test:/app/storage reader-next:local
```

Open `http://localhost:18080`.
