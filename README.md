# DropVault

Privacy-first file sharing with private object storage, malware scanning, expiring links, and account-controlled deletion.

**Current implementation:** functional MVP foundation on the `feat/production-core` branch. The web app is connected to the Go API. Production infrastructure credentials and hosted services must be configured before public launch.

## Stack

- Web: React, TypeScript, Vite
- Android: Capacitor Android wrapper; GitHub Actions builds a debug APK
- API: Go 1.24, `net/http`
- Database: PostgreSQL with embedded SQL migrations
- Object storage: S3-compatible private bucket (default) or local DVSE filesystem engine (10 GiB shared quota by default)
- Malware scanning: ClamAV daemon; files stay quarantined unless scanning returns clean
- Password hashing: Argon2id
- Sessions: random opaque tokens, SHA-256 hashes stored server-side, HttpOnly cookies

## What works in this branch

- Email/password registration and login
- Database-backed sessions and logout
- File upload tickets using short-lived size-restricted S3 POST policies
- Upload size verification and ClamAV scan before making files shareable
- Private file listing and owner-authorized deletion
- Random share tokens (only token hashes are stored)
- Expiring/revocable share links and short-lived signed downloads
- Expired-file and expired-session cleanup worker
- Per-IP request limits on registration, login, uploads and share creation
- Web account, upload, file-list and share-link screens

The UI is not a storage simulator. Uploads are sent to the configured object store. Share links work only after the file passes ClamAV.

## Repository layout

```text
backend/
  cmd/api/                 API entrypoint
  internal/config/         Environment configuration
  internal/database/       PostgreSQL and migrations
  internal/httpapi/        Auth, uploads, shares, cleanup, rate limits
  internal/scanner/        ClamAV streaming client
  internal/storage/        S3-compatible object storage
  Dockerfile
src/                       React web app
.github/workflows/         CI and Android APK workflows
docker-compose.yml         Local PostgreSQL, MinIO and ClamAV
.env.example               Local environment template
```

## Local development

Requirements: Go 1.24+, Node.js 24+, npm, Docker Compose, and an Android SDK only if building the APK locally.

1. Start local infrastructure:

   ```bash
   docker compose up -d
   ```

2. Copy the environment template:

   ```bash
   cp .env.example .env
   ```

   The values in `.env.example` are local-development credentials only. Go does not load `.env` automatically; export the variables in your shell or use a local environment loader. Vite reads `VITE_*` variables from `.env`. The Compose stack also creates the local bucket and applies its browser CORS policy.

3. Run the Go API from the repository root:

   ```bash
   go mod tidy
   go run ./backend/cmd/api
   ```

   The API runs on `:8080`. Check health and readiness:

   ```bash
   curl http://localhost:8080/api/v1/health
   curl http://localhost:8080/api/v1/ready
   ```

4. Run the web app in another terminal:

   ```bash
   npm install
   npm run dev
   ```

   Open `http://localhost:5173`.

5. Run tests and create a production web build:

   ```bash
   go test ./...
   npm run build
   ```

## Required environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `S3_ENDPOINT` | S3 endpoint hostname, without scheme |
| `S3_ACCESS_KEY` / `S3_SECRET_KEY` | Object storage credentials |
| `S3_BUCKET` | Private bucket name |
| `S3_REGION` | S3 region |
| `S3_USE_SSL` | Use TLS to object storage |
| `CLAMAV_ADDRESS` | ClamAV daemon address, usually `host:3310` |
| `PUBLIC_APP_URL` | Public web origin used to create share links |
| `ALLOWED_ORIGINS` | Comma-separated exact browser origins |
| `COOKIE_SECURE` | Must be true on HTTPS deployments |
| `VITE_API_BASE_URL` | API origin embedded into web and APK builds |

The API always requires PostgreSQL, ClamAV, a public app URL, and allowed origins. With `STORAGE_BACKEND=s3` it also requires S3 credentials. With `STORAGE_BACKEND=dvse`, uploads stream through the Go API into the local DVSE engine and the S3 credentials are not required. The local disk must be persistent.

## Object-storage CORS

The browser uploads directly to the object store using a presigned URL. Configure the bucket's CORS policy for the actual web and Android origins. Example for local development:

```json
{
  "CORSRules": [
    {
      "AllowedOrigins": ["http://localhost:5173", "https://localhost"],
      "AllowedMethods": ["POST", "GET", "HEAD"],
      "AllowedHeaders": ["*"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3000
    }
  ]
}
```

Keep the bucket private. Do not enable public-read access. Never expose S3 credentials in the frontend.

## API routes

| Method | Route | Access |
|---|---|---|
| GET | `/api/v1/health` | Public liveness |
| GET | `/api/v1/ready` | Public readiness |
| POST | `/api/v1/auth/register` | Public, rate limited |
| POST | `/api/v1/auth/login` | Public, rate limited |
| POST | `/api/v1/auth/logout` | Session cookie |
| GET | `/api/v1/auth/me` | Session cookie |
| POST | `/api/v1/uploads` | Session cookie |
| POST | `/api/v1/uploads/{id}/complete` | Session cookie |
| GET | `/api/v1/files` | Session cookie |
| DELETE | `/api/v1/files/{id}` | Session cookie |
| POST | `/api/v1/files/{id}/shares` | Session cookie |
| DELETE | `/api/v1/shares/{id}` | Session cookie |
| GET | `/api/v1/shares/{token}` | Public token |
| GET | `/api/v1/shares/{token}/download` | Public token |

Registration requires a password of at least 12 characters. Uploads are limited to 100 MB per file and 1 GB per account; file/share expiry is limited to 30 days in this initial release.

## Android APK

The Android app packages the same web client using Capacitor.

- GitHub Actions workflow: **Android APK**
- Workflow file: `.github/workflows/android-apk.yml`
- Set repository Actions variable `VITE_API_BASE_URL` to the deployed API origin before building an APK intended to connect to a hosted service.
- Download `dropvault-android-debug` from a successful workflow run.

The debug APK is for testing. A Play Store release needs a release keystore and signing secrets stored in GitHub Actions, never committed to this repository.

## Deploying

Build the Go API container from the repository root:

```bash
docker build -f backend/Dockerfile -t dropvault-api .
```

Deploy the API with managed PostgreSQL, private S3-compatible object storage, and a reachable ClamAV service. Configure HTTPS, exact `ALLOWED_ORIGINS`, `PUBLIC_APP_URL`, and `VITE_API_BASE_URL`. Deploy the web frontend to Vercel or another static host. Prefer a custom domain where the web app and API are same-site (for example, `dropvault.example` and `api.dropvault.example`) so browser cookie restrictions do not block authenticated cross-origin requests.

## DropVault Storage Engine (DVSE)

A local-first Go blob engine is being developed in `backend/internal/dvse`. It stores content-addressed objects on a persistent local filesystem, streams uploads through a private staging directory, verifies SHA-256 integrity, and now has a default 10 GiB global capacity limit shared by all users of one engine instance. It reconstructs committed usage at startup, deduplicates identical blobs, and releases capacity when blobs are deleted.

**Important:** DVSE remains an isolated engine package. Its in-process quota is not yet connected to the account/upload API, which still uses the S3-compatible adapter. Multi-process quota coordination and distributed storage are not implemented. The next integration step is to add a storage interface and an explicit local-disk configuration mode, then run end-to-end tests before switching any real uploads.

Set `STORAGE_BACKEND=dvse`, `DVSE_ROOT_DIR=/var/lib/dropvault`, and optionally `DVSE_MAX_STORAGE_BYTES=10737418240`. See [the DVSE design and usage notes](backend/internal/dvse/README.md).

## Before a broad public launch

This is an MVP implementation, not a completed security certification. Complete and verify these operational controls before accepting public customer data:

- Email verification, password reset, account recovery, and account deletion
- Distributed rate limiting and bot/abuse controls (the current limiter is in-process)
- API-integrated storage lifecycle policies, per-user quotas, bandwidth limits, and cost alerts (the DVSE global quota is not yet enforced by the current API)
- Automated integration tests against real PostgreSQL, S3-compatible storage, and ClamAV
- Monitoring, structured audit logs, alerting, backup/restore drills, and incident response
- Privacy policy, terms, abuse reporting/takedown workflow, and retention policy
- Payment provider eligibility and billing only after business/legal requirements are satisfied

Never commit secrets, production credentials, signing keys, customer files, or database dumps.
