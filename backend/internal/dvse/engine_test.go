package dvse

import (
	"bytes"
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"
)

func newTestEngine(t *testing.T, max int64) *Engine {
	t.Helper()
	e, err := New(Config{RootDir: filepath.Join(t.TempDir(), "store"), MaxObjectSize: max})
	if err != nil {
		t.Fatal(err)
	}
	return e
}

func TestPutOpenVerifyAndDelete(t *testing.T) {
	e := newTestEngine(t, 1024)
	want := []byte("DropVault local storage engine")
	obj, err := e.Put(context.Background(), bytes.NewReader(want))
	if err != nil {
		t.Fatal(err)
	}
	if obj.Size != int64(len(want)) || len(obj.Digest) != 64 {
		t.Fatalf("unexpected object metadata: %+v", obj)
	}
	reader, opened, err := e.Open(obj.Digest)
	if err != nil {
		t.Fatal(err)
	}
	defer reader.Close()
	if opened != obj {
		t.Fatalf("opened metadata = %+v, want %+v", opened, obj)
	}
	got := new(bytes.Buffer)
	if _, err := got.ReadFrom(reader); err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(got.Bytes(), want) {
		t.Fatalf("read %q, want %q", got.Bytes(), want)
	}
	if _, err := e.Verify(obj.Digest); err != nil {
		t.Fatal(err)
	}
	if err := e.Delete(obj.Digest); err != nil {
		t.Fatal(err)
	}
	if _, _, err := e.Open(obj.Digest); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("Open after Delete error = %v, want not-exist", err)
	}
}

func TestPutIsContentAddressedAndIdempotent(t *testing.T) {
	e := newTestEngine(t, 1024)
	data := []byte("same bytes, same key")
	first, err := e.Put(context.Background(), bytes.NewReader(data))
	if err != nil {
		t.Fatal(err)
	}
	second, err := e.Put(context.Background(), bytes.NewReader(data))
	if err != nil {
		t.Fatal(err)
	}
	if first != second {
		t.Fatalf("objects differ: %+v != %+v", first, second)
	}
}

func TestPutRejectsOversizedObjectAndCleansStaging(t *testing.T) {
	e := newTestEngine(t, 4)
	if _, err := e.Put(context.Background(), bytes.NewReader([]byte("12345"))); !errors.Is(err, ErrTooLarge) {
		t.Fatalf("Put error = %v, want ErrTooLarge", err)
	}
	entries, err := os.ReadDir(filepath.Join(e.root, ".staging"))
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 0 {
		t.Fatalf("staging directory contains %d leftover files", len(entries))
	}
}

func TestRejectsInvalidDigest(t *testing.T) {
	e := newTestEngine(t, 1024)
	for _, digest := range []string{"", "../etc/passwd", string(bytes.Repeat([]byte("A"), 64)), string(bytes.Repeat([]byte("z"), 64))} {
		if _, _, err := e.Open(digest); !errors.Is(err, ErrInvalidDigest) {
			t.Errorf("Open(%q) error = %v, want ErrInvalidDigest", digest, err)
		}
	}
}

func TestVerifyDetectsModifiedBlob(t *testing.T) {
	e := newTestEngine(t, 1024)
	obj, err := e.Put(context.Background(), bytes.NewReader([]byte("original")))
	if err != nil {
		t.Fatal(err)
	}
	path, err := e.objectPath(obj.Digest)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte("modified"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := e.Verify(obj.Digest); !errors.Is(err, ErrCorruptObject) {
		t.Fatalf("Verify error = %v, want ErrCorruptObject", err)
	}
}
