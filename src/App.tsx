import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDownToLine, ArrowUpRight, Check, Clock3, CloudUpload, Copy, File, LockKeyhole, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import { api, type FileRecord, type ShareInfo, type User } from "./api";
import { auth } from "./auth";

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + " GB";
};
const uploadEnv = (import.meta as ImportMeta & { env?: { VITE_UPLOADS_ENABLED?: string; VITE_UPLOAD_SCAN_MODE?: string } }).env;
const uploadsEnabled = uploadEnv?.VITE_UPLOADS_ENABLED !== "false";
const uploadScanMode = uploadEnv?.VITE_UPLOAD_SCAN_MODE ?? "clamav";
const isAllowedUpload = (file: File | null) => Boolean(file && /\\.(txt|md|json)$/i.test(file.name) && file.size > 0 && file.size <= 5 * 1024 * 1024);
const shareToken = () => {
  const match = window.location.pathname.match(/^\/share\/([A-Za-z0-9_-]+)\/?$/);
  return match?.[1] ?? null;
};

export function App() {
  const token = shareToken();
  const inputRef = useRef<HTMLInputElement>(null);
  const [user, setUser] = useState<User | null>(null);
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [share, setShare] = useState<ShareInfo | null>(null);
  const resetToken = new URLSearchParams(window.location.search).get("token");
  const resetError = new URLSearchParams(window.location.search).get("error");
  const [mode, setMode] = useState<"login" | "register" | "forgot" | "reset">(() => resetToken || resetError ? "reset" : "register");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileExpiry, setFileExpiry] = useState(720);
  const [shareExpiry, setShareExpiry] = useState(24);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [shareURL, setShareURL] = useState("");
  const [shareId, setShareId] = useState("");

  const refreshFiles = async () => setFiles(await api.files());

  useEffect(() => {
    if (token) {
      api.share(token).then(setShare).catch((e: Error) => setError(e.message));
      return;
    }
    api.me().then(setUser).catch(() => setUser(null));
  }, [token]);

  useEffect(() => {
    if (user) refreshFiles().catch((e: Error) => setError(e.message));
  }, [user]);

  const authenticate = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      if (mode === "forgot") {
        await auth.requestPasswordReset(email, window.location.origin + "/");
        setNotice("If an account exists for that email, a password reset link has been sent. Check your inbox and spam folder.");
        return;
      }
      if (mode === "reset") {
        if (!resetToken) throw new Error("This reset link is missing or invalid. Request a new one.");
        if (password !== passwordConfirm) throw new Error("The passwords do not match.");
        await auth.resetPassword(password, resetToken);
        window.history.replaceState({}, "", window.location.pathname);
        setPassword(""); setPasswordConfirm(""); setMode("login");
        setNotice("Password updated. You can now sign in with your new password.");
        return;
      }
      if (mode === "register") await auth.signUp(email, password);
      else await auth.signIn(email, password);
      const signedIn = await api.me();
      setUser(signedIn); setPassword(""); setNotice(mode === "register" ? "Your account is ready." : "Signed in.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not complete the request."); }
    finally { setBusy(false); }
  };

  const upload = async () => {
    if (!file) return;
    setBusy(true); setError(""); setNotice(""); setProgress(5); setShareURL("");
    try {
      const id = await api.upload(file, fileExpiry, setProgress);
      const link = await api.createShare(id, Math.min(shareExpiry, fileExpiry));
      setShareURL(link.url); setShareId(link.id);
      setNotice(uploadScanMode === "text-only"
        ? "Text-only checks passed and your file is stored. This mode does not provide antivirus scanning."
        : "Upload scanned and stored. Your share link is ready.");
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      await refreshFiles();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
      await refreshFiles().catch(() => undefined);
    } finally { setBusy(false); }
  };

  const createLink = async (item: FileRecord) => {
    setBusy(true); setError(""); setNotice("");
    try {
      const link = await api.createShare(item.id, 24);
      setShareURL(link.url); setShareId(link.id); setNotice("A new share link was created.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create link."); }
    finally { setBusy(false); }
  };

  const removeFile = async (item: FileRecord) => {
    if (!window.confirm(`Permanently delete "${item.name}" and revoke its links?`)) return;
    setBusy(true); setError("");
    try { await api.deleteFile(item.id); await refreshFiles(); setNotice("File deleted and its share links revoked."); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not delete file."); }
    finally { setBusy(false); }
  };

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(shareURL); setNotice("Share link copied."); }
    catch { setError("Clipboard access is unavailable. Copy the link manually."); }
  };

  const revokeCurrentShare = async () => {
    if (!shareId) return;
    setBusy(true); setError("");
    try { await api.revokeShare(shareId); setShareURL(""); setShareId(""); setNotice("Share link revoked. It can no longer be used."); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not revoke link."); }
    finally { setBusy(false); }
  };

  const signOut = async () => {
    try { await auth.signOut(); } finally { setUser(null); setFiles([]); setNotice(""); }
  };

  if (token) return (
    <main className="share-page">
      <a className="brand" href="/"><span className="brand-mark"><LockKeyhole size={19} /></span><span>dropvault<span className="brand-dot">.</span></span></a>
      <section className="share-card">
        <span className="share-icon"><ShieldCheck size={28} /></span>
        <div className="eyebrow">SECURE FILE SHARE</div>
        {share ? <>
          <h1>Your file is ready.</h1>
          <p className="share-filename">{share.name}</p>
          <p className="muted">{formatBytes(share.size_bytes)} · Expires {new Date(share.expires_at).toLocaleString()}</p>
          <a className="primary-button" href={api.downloadURL(token)}><ArrowDownToLine size={17} /> Download file</a>
          <p className="fine-print">This link grants access to this file. Only download files you trust.</p>
        </> : error ? <><h1>Share unavailable</h1><p className="muted">{error}</p></> : <><h1>Checking your link…</h1><p className="muted">Verifying expiration and access.</p></>}
      </section>
    </main>
  );

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/"><span className="brand-mark"><LockKeyhole size={19} /></span><span>dropvault<span className="brand-dot">.</span></span></a>
        <div className="topbar-right">
          <span className="secure-label"><ShieldCheck size={15} /> PRIVATE FILE SHARING</span>
          {user && <button className="signout-button" onClick={signOut}><LogOut size={15} /> Sign out</button>}
        </div>
      </header>

      {!user ? (
        <section className="auth-layout">
          <div className="auth-intro">
            <div className="eyebrow"><span className="pulse" /> PRIVATE FILE SHARING, SIMPLIFIED</div>
            <h1>Share files.<br /><span>Keep control.</span></h1>
            <p className="hero-description">{uploadScanMode === "text-only"
              ? "Store small text files in private cloud storage. Text-only checks reject binary content, but this free mode does not provide antivirus scanning."
              : "Upload files to private cloud storage, scan them before sharing, and control access with links that expire."}</p>
            <div className="trust-line"><ShieldCheck size={16} /> {uploadScanMode === "text-only" ? "Private storage · Text-only checks (no antivirus) · Revocable links" : "Private storage · Malware scanning · Revocable links"}</div>
          </div>
          <form className="auth-card" onSubmit={authenticate}>
            <div className="eyebrow">YOUR DROPVAULT ACCOUNT</div>
            <h2>{mode === "register" ? "Create your account" : mode === "forgot" ? "Reset your password" : mode === "reset" ? "Choose a new password" : "Welcome back"}</h2>
            <p className="muted">{mode === "forgot" ? "Enter your account email and we’ll send a secure reset link if it exists." : mode === "reset" ? "Choose a new password for your DropVault account." : "Your files are private to your account."}</p>
            {mode !== "reset" && <label>Email address<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>}
            {(mode === "login" || mode === "register" || mode === "reset") && <label>{mode === "reset" ? "New password" : "Password"}<input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "login" ? 1 : 12} required value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === "login" ? "Your password" : "At least 12 characters"} /></label>}
            {mode === "reset" && <label>Confirm new password<input type="password" autoComplete="new-password" minLength={12} required value={passwordConfirm} onChange={e => setPasswordConfirm(e.target.value)} placeholder="Enter the new password again" /></label>}
            {mode === "register" && <p className="fine-print">Use at least 12 characters. Keep your password private.</p>}
            {mode === "login" && <p className="auth-switch"><button type="button" onClick={() => { setMode("forgot"); setError(""); setNotice(""); }}>Forgot password?</button></p>}
            {mode === "reset" && !resetToken && <p className="error-message" role="alert">This reset link is missing. Request a new password reset link.</p>}
            {resetError && mode === "reset" && <p className="error-message" role="alert">This reset link is invalid or expired. Request a new one.</p>}
            {error && <p className="error-message" role="alert">{error}</p>}
            {notice && <p className="success-message" role="status">{notice}</p>}
            <button className="create-button" disabled={busy || (mode === "reset" && !resetToken)}>{busy ? "Please wait…" : mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : mode === "reset" ? "Update password" : "Sign in"} <ArrowUpRight size={16} /></button>
            {mode === "forgot" || mode === "reset" ? <p className="auth-switch"><button type="button" onClick={() => { setMode("login"); setError(""); setNotice(""); }}>Back to sign in</button></p> : <p className="auth-switch">{mode === "register" ? "Already have an account?" : "New to DropVault?"} <button type="button" onClick={() => { setMode(mode === "register" ? "login" : "register"); setError(""); setNotice(""); }}>{mode === "register" ? "Sign in" : "Create account"}</button></p>}
          </form>
        </section>
      ) : (
        <section className="dashboard">
          <div className="dashboard-heading"><div><div className="eyebrow">YOUR PRIVATE WORKSPACE</div><h1>Good to see you.</h1><p className="muted">{user.email}</p></div><div className="storage-chip"><ShieldCheck size={16} /> Files stay private until you share them</div></div>
          <div className="dashboard-grid">
            <section className="panel upload-panel-real">
              <div className="panel-heading"><div><div className="eyebrow">UPLOAD</div><h2>Share a new file</h2></div><CloudUpload size={23} /></div>
              <input ref={inputRef} type="file" accept=".txt,.md,.json,text/plain,text/markdown,application/json" hidden onChange={e => setFile(e.target.files?.[0] ?? null)} />
              <button className="drop-zone" onClick={() => inputRef.current?.click()} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); setFile(e.dataTransfer.files?.[0] ?? null); }}>
                <span className="upload-icon"><CloudUpload size={28} /></span>
                <strong>{file ? file.name : "Drop a file here, or browse"}</strong>
                <span>{file ? formatBytes(file.size) : uploadScanMode === "text-only" ? "TXT, Markdown, JSON · Maximum 5 MB" : "Maximum file size: 100 MB"}</span>
              </button>
              {file && !isAllowedUpload(file) && <p className="error-message" role="alert">Choose a .txt, .md, or .json file up to 5 MB.</p>}
              <div className="form-row"><label htmlFor="file-expiry">Delete file after</label><select id="file-expiry" value={fileExpiry} onChange={e => setFileExpiry(Number(e.target.value))}><option value={24}>24 hours</option><option value={168}>7 days</option><option value={720}>30 days</option></select></div>
              <div className="form-row"><label htmlFor="share-expiry">Share link expires after</label><select id="share-expiry" value={shareExpiry} onChange={e => setShareExpiry(Number(e.target.value))}><option value={1}>1 hour</option><option value={24}>24 hours</option><option value={168}>7 days</option><option value={720}>30 days</option></select></div>
              {busy && progress > 0 && <div className="progress-wrap"><div className="progress-track"><span style={{ width: progress + "%" }} /></div><small>{progress < 85 ? "Uploading…" : uploadScanMode === "text-only" ? "Checking text and finalizing…" : "Scanning and finalizing…"}</small></div>}
              <button className="create-button" disabled={!uploadsEnabled || !isAllowedUpload(file) || busy} onClick={upload}>{!uploadsEnabled ? "Uploads paused in preview" : busy ? "Working…" : "Upload and create link"} <ArrowUpRight size={16} /></button>
              <p className="fine-print">{!uploadsEnabled ? "Uploads are temporarily disabled in this preview." : uploadScanMode === "text-only" ? "Free limited mode: .txt, .md, and .json only, up to 5 MB. Text validation is not antivirus scanning." : "Uploads are sent directly to private object storage and must pass malware scanning before sharing."}</p>
            </section>

            <section className="panel files-panel">
              <div className="panel-heading"><div><div className="eyebrow">YOUR STORAGE</div><h2>Your files <span className="count-pill">{files.length}</span></h2></div><button className="refresh-button" onClick={() => refreshFiles()} aria-label="Refresh files">↻</button></div>
              {files.length === 0 ? <div className="empty-state"><File size={28} /><strong>No files yet</strong><span>Your uploaded files will appear here.</span></div> :
                <div className="file-list">{files.map(item => <article className="file-row" key={item.id}><span className="file-row-icon"><File size={18} /></span><div className="file-row-info"><strong title={item.name}>{item.name}</strong><span>{formatBytes(item.size_bytes)} · {item.status === "available" ? uploadScanMode === "text-only" ? "Text checks passed" : "Scanned and ready" : item.status.replace("_", " ")}</span></div><div className="file-row-actions">{item.status === "available" && <button title="Create share link" onClick={() => createLink(item)} disabled={busy}><Copy size={15} /></button>}<button title="Delete file" onClick={() => removeFile(item)} disabled={busy}><Trash2 size={15} /></button></div></article>)}</div>}
            </section>
          </div>
          {shareURL && <div className="share-result"><div><Check size={18} /><div><strong>Your share link is ready</strong><span>{shareURL}</span></div></div><div className="share-actions"><button onClick={copyLink}><Copy size={15} /> Copy link</button><button className="revoke-button" onClick={revokeCurrentShare} disabled={busy}>Revoke</button></div></div>}
          {error && <p className="error-message" role="alert">{error}</p>}
          {notice && <p className="success-message" role="status">{notice}</p>}
        </section>
      )}
      <footer><a className="brand" href="/"><span className="brand-mark"><LockKeyhole size={16} /></span><span>dropvault<span className="brand-dot">.</span></span></a><span><ShieldCheck size={13} /> Secure sharing, with control.</span><span>© {new Date().getFullYear()} DropVault</span></footer>
    </main>
  );
}
