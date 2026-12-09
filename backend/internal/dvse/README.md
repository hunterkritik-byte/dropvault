# DropVault Storage Engine (DVSE)

DVSE is DropVault's local-first, content-addressed blob-storage foundation. It stores objects on a persistent local filesystem and does not require an S3-compatible service.

## Initial free-tier target

- **Global capacity:** 10 GiB (10,737,418,240 bytes) shared by all DropVault users on this engine instance.
- **Maximum object size:** 1 GiB by default.
- **Quota behavior:** committed object bytes count once; identical content is deduplicated; deleting an object releases its bytes.
- **Restart behavior:** usage is reconstructed by scanning the objects directory at startup.
- **Configuration:** set `Config.MaxStorageBytes` to change the capacity. A value <= 0 selects the 10 GiB default.

This is a logical storage quota, not free disk supplied by the software. The host still needs at least the required persistent disk capacity. Temporary staging uploads can also require additional free disk space while an upload is in progress.

## Current scope

- Streams writes to a private staging directory without buffering whole files in memory.
- Enforces a configurable maximum object size and global committed-storage quota.
- Computes SHA-256 while writing and publishes completed objects atomically.
- Uses digest-derived paths, never client-provided filenames.
- Deduplicates identical content and verifies stored bytes.
- Reconstructs committed usage after restart.
- Exposes `Usage()` for used and configured capacity.

## Layout

```text
<root>/
  .staging/
  objects/
    ab/
      cdef...  # full SHA-256 key
```

Names, owners, permissions, retention, and per-user quotas belong in the metadata/API layer, not the blob engine.

## Example

```go
store, err := dvse.New(dvse.Config{
    RootDir:         "/var/lib/dropvault",
    MaxObjectSize:   1 << 30,
    MaxStorageBytes: 10 << 30,
})
if err != nil { return err }

obj, err := store.Put(ctx, request.Body)
if err != nil { return err }
_ = obj
used, capacity := store.Usage()
_, _ = used, capacity
```

## Tests

```bash
go test ./backend/internal/dvse
go test -race ./backend/internal/dvse
```

## Important limitations

This remains a single-node filesystem engine, not a distributed cloud cluster. The in-process mutex protects quota updates within one engine process; do not run multiple independent processes against the same storage root yet. Multi-process coordination, per-user quota controls beyond the API's initial per-account limit, encryption at rest, backups, garbage collection, replication, erasure coding, and crash-recovery journaling remain future work. The Go API now streams local-mode uploads into DVSE and scans them with ClamAV before sharing; this API integration is single-process only. Use persistent disk, and do not deploy the storage root on ephemeral serverless filesystems such as Vercel Functions.
