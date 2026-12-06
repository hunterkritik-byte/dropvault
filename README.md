# DropVault

A privacy-first file-sharing platform with temporary links, expiration controls, and private file management.

> **Current status:** Early foundation / UI preview. The current web interface does not upload or store files. Real sharing must not be enabled until the backend storage, authentication, malware scanning, authorization, and deletion pipeline are implemented and tested.

## Applications

- **Web:** React + TypeScript + Vite
- **Android:** Capacitor Android wrapper around the same web UI
- **API:** Go standard-library HTTP server
- **API checks:** `GET /api/v1/health`

## Repository layout

```text
backend/                 Go API
  cmd/api/               API entrypoint
  internal/httpapi/      HTTP handlers and tests
src/                     React web application
.github/workflows/       CI and Android APK build
capacitor.config.ts      Capacitor app configuration
```

## Requirements

- Go 1.24+
- Node.js 24+
- npm
- Android SDK and JDK 21 for local APK builds

## Run the web app

```bash
npm install
npm run dev
```

Create a production web build:

```bash
npm run build
```

## Run the Go API

From the repository root:

```bash
go run ./backend/cmd/api
```

The API listens on `:8080` by default. Check:

```bash
curl http://localhost:8080/api/v1/health
```

Run API tests:

```bash
go test ./...
```

## Build Android locally

After installing the Android SDK and Java:

```bash
npm install
npm run build
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```

The debug APK is created at:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

## Build Android with GitHub Actions

The **Android APK** workflow runs on pushes to `main` and `feat/**`, and can also be started manually from the repository's Actions tab.

1. Open the repository's **Actions** tab.
2. Select **Android APK**.
3. Open the completed workflow run.
4. Download the `dropvault-android-debug` artifact.

This is a debug APK for testing, not a Play Store release. A production release needs a release keystore and signing secrets stored in GitHub Actions, never committed to the repository.

## Security roadmap before real file hosting

- User authentication and authorization
- Private object storage with short-lived signed URLs
- Strict upload size and content-type validation
- Malware scanning before downloads
- High-entropy share tokens (store only token hashes)
- Expiration, revocation, and reliable object deletion
- Rate limiting, abuse reporting, audit events, and backups

Never put API keys, storage credentials, signing keystores, or passwords in source control.
