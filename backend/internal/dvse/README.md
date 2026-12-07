# DropVault Storage Engine (DVSE)

DVSE is the local-first, content-addressed blob-storage foundation for DropVault. It is independent of S3-compatible SDKs and cloud storage APIs.

## Current scope

- Streams writes to a private staging directory without buffering whole files in memory.
- Enforces a configurable maximum object size while streaming.
- Computes a SHA-256 digest as bytes are written.
- Publishes completed objects atomically using a same-filesystem hard link.
- Uses digest-derived paths, never client-provided filenames.
- Treats duplicate content as idempotent.
- Verifies stored bytes against their digest.
- Rejects invalid digest paths, non-regular object files, and corrupt existing objects.
- Uses restrictive directory and file permissions on supported operating systems.

## Layout

```text
<root>/
  .staging/          temporary uploads; removed after Put returns
  objects/
    ab/
      cdef...        object whose full key is its SHA-256 digest
```

The digest is the object's identifier. File names, owners, sharing permissions, retention, and quotas belong in the metadata/API layer, not in the blob engine.

## Example

```go
store, err := dvse.New(dvse.Config{
    RootDir:       "/var/lib/dropvault",
    MaxObjectSize: 100 << 20, // 100 MiB
})
if err != nil {
    return err
}

obj, err := store.Put(ctx, request.Body)
if err != nil {
    return err
}

reader, metadata, err := store.Open(obj.Digest)
if err != nil {
    return err
}
defer reader.Close()
_ = metadata
// Stream reader to the authorized client.
```

## Run tests

From the repository root:

```bash
go test ./backend/internal/dvse
go test ./...
go test -race ./backend/internal/dvse
```

## Operational limits

This is a single-node local-disk engine, not a distributed storage cluster. It does not yet provide replication, erasure coding, encryption at rest, garbage collection, per-tenant quotas, or crash-recovery journaling. The caller must enforce authorization and malware scanning before making an object available to users. Back up the storage root and metadata database together. Do not point this engine at ephemeral serverless filesystems or deploy it on Vercel Functions.
