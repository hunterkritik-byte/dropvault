import { useRef, useState } from "react";
import { CloudUpload, ShieldCheck, Clock3, Link2, File, X, ArrowUpRight, LockKeyhole, Menu } from "lucide-react";

type SelectedFile = { name: string; size: number; type: string };

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
};

export function App() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<SelectedFile | null>(null);
  const [expiry, setExpiry] = useState("24 hours");
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState("Choose a file to preview the sharing flow.");
  const [menuOpen, setMenuOpen] = useState(false);

  const chooseFile = (candidate?: globalThis.File) => {
    if (!candidate) return;
    if (candidate.size > 10 * 1024 * 1024) {
      setNotice("This preview is limited to 10 MB per file.");
      setFile(null);
      return;
    }
    setFile({ name: candidate.name, size: candidate.size, type: candidate.type || "Unknown file type" });
    setCopied(false);
    setNotice("File selected. Upload and sharing will be enabled when the storage service is connected.");
  };

  const copyDemoLink = async () => {
    const demoLink = "https://dropvault.example/share/demo-link";
    try {
      await navigator.clipboard.writeText(demoLink);
      setCopied(true);
      setNotice("Demo link copied. This is a placeholder, not a live share link.");
    } catch {
      setNotice("Clipboard access is unavailable in this browser.");
    }
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="DropVault home">
          <span className="brand-mark"><LockKeyhole size={19} /></span>
          <span>dropvault<span className="brand-dot">.</span></span>
        </a>
        <nav className={menuOpen ? "nav-links open" : "nav-links"}>
          <a href="#how-it-works">How it works</a>
          <a href="#security">Security</a>
          <a href="#pricing">Pricing</a>
        </nav>
        <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation"><Menu /></button>
        <a className="top-cta" href="#upload">Get started <ArrowUpRight size={15} /></a>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="pulse" /> PRIVATE FILE SHARING, SIMPLIFIED</div>
          <h1>Share files.<br /><span>Keep control.</span></h1>
          <p className="hero-description">A calmer way to send files. Create temporary links, choose when they expire, and stay in control of what you share.</p>
          <div className="hero-actions">
            <a className="primary-button" href="#upload">Share a file <ArrowUpRight size={17} /></a>
            <a className="text-button" href="#how-it-works">See how it works <span>→</span></a>
          </div>
          <div className="trust-line"><ShieldCheck size={16} /> Designed around privacy and control</div>
        </div>
        <div className="hero-visual" aria-label="Illustration of a file being securely shared">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="glow" />
          <div className="floating-chip chip-top"><ShieldCheck size={15} /> Private by design</div>
          <div className="file-card">
            <div className="file-icon"><File size={28} /></div>
            <div className="file-meta"><strong>project-brief.pdf</strong><span>2.4 MB · PDF document</span></div>
            <span className="file-check"><ShieldCheck size={17} /></span>
            <div className="file-progress"><span /></div>
            <div className="file-card-foot"><span>Ready to share</span><span>100%</span></div>
          </div>
          <div className="floating-chip chip-bottom"><Clock3 size={15} /> Link expires automatically</div>
        </div>
      </section>

      <section className="feature-strip" id="how-it-works">
        <article><span className="feature-icon"><Link2 /></span><div><strong>Links you control</strong><p>Share with a link you can revoke.</p></div></article>
        <article><span className="feature-icon"><Clock3 /></span><div><strong>Automatic expiry</strong><p>Choose how long access lasts.</p></div></article>
        <article id="security"><span className="feature-icon"><ShieldCheck /></span><div><strong>Privacy-first design</strong><p>Private storage is the default.</p></div></article>
      </section>

      <section className="upload-section" id="upload">
        <div className="section-heading"><div className="eyebrow">THE SIMPLE WAY TO SHARE</div><h2>Ready when you are.</h2><p>Choose a file and preview your sharing settings.</p></div>
        <div className="upload-panel">
          <input ref={inputRef} type="file" hidden onChange={(event) => chooseFile(event.target.files?.[0])} />
          <button className="drop-zone" onClick={() => inputRef.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); chooseFile(event.dataTransfer.files?.[0]); }}>
            <span className="upload-icon"><CloudUpload size={28} /></span>
            <strong>Drop a file here, or <u>browse</u></strong>
            <span>Preview limit: 10 MB · Any file type shown for demo</span>
          </button>
          {file && <div className="selected-file"><span className="selected-file-icon"><File size={18} /></span><div><strong>{file.name}</strong><span>{formatBytes(file.size)} · {file.type}</span></div><button onClick={() => setFile(null)} aria-label="Remove selected file"><X size={17} /></button></div>}
          <div className="settings-row"><label htmlFor="expiry">Link expiration</label><select id="expiry" value={expiry} onChange={(event) => setExpiry(event.target.value)}><option>1 hour</option><option>24 hours</option><option>7 days</option><option>30 days</option></select></div>
          <button className="create-button" disabled={!file} onClick={() => setNotice("Demo only: connect the Go API and private object storage before creating real share links.")}>Create secure link <ArrowUpRight size={17} /></button>
          <div className="notice" role="status">{notice}</div>
          {file && <button className="demo-copy" onClick={copyDemoLink}>{copied ? "Copied placeholder link" : "Preview copy-link interaction"} <Link2 size={14} /></button>}
        </div>
        <p className="disclaimer">This initial build is an interface preview. Files are not uploaded or stored yet, and generated links are not live.</p>
      </section>

      <section className="pricing-section" id="pricing"><div><div className="eyebrow">SIMPLE PLANS</div><h2>Start free. Share with confidence.</h2><p>Pricing will be activated after storage and billing are integrated.</p></div><div className="price-card"><span>COMING SOON</span><strong>Free <small>/ beta</small></strong><p>Early access while we build the core sharing experience.</p></div></section>
      <footer><a className="brand" href="#"><span className="brand-mark"><LockKeyhole size={16} /></span><span>dropvault<span className="brand-dot">.</span></span></a><span>Share with control.</span><span>© {new Date().getFullYear()} DropVault</span></footer>
    </main>
  );
}
