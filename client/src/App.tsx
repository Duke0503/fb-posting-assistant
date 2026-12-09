import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe2,
  ImagePlus,
  Info,
  LockKeyhole,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

type Audience = 'Public' | 'Friends' | 'Only me';
type ImageItem = { id: string; file: File; url: string };

const API_BASE_URL = 'http://127.0.0.1:3001';

const audienceOptions: { value: Audience; label: string; icon: typeof Globe2; description: string }[] = [
  { value: 'Public', label: 'Public', icon: Globe2, description: 'Anyone on or off Facebook' },
  { value: 'Friends', label: 'Friends', icon: Users, description: 'Your friends on Facebook' },
  { value: 'Only me', label: 'Only me', icon: LockKeyhole, description: 'Only you can see this post' },
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Failed to read image "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [content, setContent] = useState('');
  const [audience, setAudience] = useState<Audience>('Public');
  const [images, setImages] = useState<ImageItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const imagesRef = useRef<ImageItem[]>([]);
  imagesRef.current = images;

  const charCount = content.length;
  const selectedAudience = audienceOptions.find((item) => item.value === audience)!;
  const canPublish = content.trim().length > 0 || images.length > 0;
  const imageSize = useMemo(() => images.reduce((sum, item) => sum + item.file.size, 0), [images]);

  useEffect(() => () => imagesRef.current.forEach((item) => URL.revokeObjectURL(item.url)), []);

  function addImages(fileList: FileList | null) {
    if (!fileList) return;
    const accepted = Array.from(fileList).filter((file) => file.type.startsWith('image/'));
    const rejected = fileList.length - accepted.length;
    const next = accepted.map((file) => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) }));
    setImages((current) => [...current, ...next]);
    setNotice(rejected ? { type: 'info', text: `Skipped ${rejected} non-image file(s).` } : null);
  }

  function removeImage(id: string) {
    setImages((current) => {
      const target = current.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return current.filter((item) => item.id !== id);
    });
  }

  async function copyText() {
    if (!content.trim()) {
      setNotice({ type: 'info', text: 'Enter some content before copying.' });
      return;
    }
    try {
      await navigator.clipboard.writeText(content);
      setNotice({ type: 'success', text: 'Copied content to clipboard. You can paste it with Ctrl + V.' });
    } catch {
      setNotice({ type: 'error', text: 'Clipboard access was blocked. Please select and copy the text manually.' });
    }
  }

  async function openFacebook() {
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/browser/open-facebook`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to open Facebook.');
      setNotice({ type: 'success', text: data.message || 'Chromium opened Facebook. Sign in manually if needed.' });
    } catch (error) {
      setNotice({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not connect to the local helper. Check the terminal window.',
      });
    } finally {
      setBusy(false);
    }
  }

  function downloadImage(item: ImageItem) {
    const link = document.createElement('a');
    link.href = item.url;
    link.download = item.file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function publishToFacebook() {
    if (!canPublish) {
      setNotice({ type: 'info', text: 'Enter post content or select at least one image before publishing.' });
      return;
    }
    setPublishing(true);
    setNotice({ type: 'info', text: 'Opening Facebook and filling your post in Chromium...' });
    try {
      const encodedImages = await Promise.all(
        images.map(async (item) => ({
          name: item.file.name,
          dataBase64: await fileToBase64(item.file),
        }))
      );
      const response = await fetch(`${API_BASE_URL}/api/browser/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, audience, images: encodedImages }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to publish post to Facebook.');
      setNotice({ type: 'success', text: data.message || 'Published to Facebook!' });
    } catch (error) {
      setNotice({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not connect to the local helper.',
      });
    } finally {
      setPublishing(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="PostMate home">
          <span className="brand-mark"><Sparkles size={19} /></span>
          <span>postmate<span className="brand-dot">.</span></span>
        </a>
        <div className="topbar-right">
          <span className="local-pill"><span className="status-dot" /> Running locally on your machine</span>
        </div>
      </header>

      <section className="hero" id="top">
        <div className="eyebrow"><span className="eyebrow-line" /> PERSONAL POSTING ASSISTANT</div>
        <h1>Your idea.<br /><span>One post ready to go.</span></h1>
        <p className="hero-copy">
          Draft your post, attach images, preview it, and publish directly to Facebook<br className="desktop-break" /> through your local Chromium session.
        </p>
      </section>

      <div className="workspace">
        <section className="editor-card panel">
          <div className="panel-heading">
            <div><div className="step-label">01 / COMPOSE</div><h2>Write your post</h2></div>
            <span className="draft-tag">DRAFT</span>
          </div>

          <label className="field-label" htmlFor="post-content">Post content</label>
          <textarea
            id="post-content"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder="What's on your mind? Write something to share..."
            maxLength={63206}
          />
          <div className="textarea-footer">
            <span>Write naturally in your own voice.</span>
            <span className="counter">{charCount.toLocaleString('en-US')} characters</span>
          </div>

          <div className="section-divider" />
          <div className="upload-heading">
            <div>
              <div className="field-label">Attached images</div>
              <p className="muted">Choose one or more images from your device.</p>
            </div>
            <span className="image-count">{images.length} {images.length === 1 ? 'image' : 'images'}</span>
          </div>

          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(event) => {
              addImages(event.target.files);
              event.currentTarget.value = '';
            }}
          />
          <button
            className="upload-zone"
            type="button"
            onClick={() => fileInput.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              addImages(event.dataTransfer.files);
            }}
          >
            <span className="upload-icon"><ImagePlus size={21} /></span>
            <span className="upload-main">Select images from computer</span>
            <span className="upload-sub">or drag and drop here · PNG, JPG, WEBP</span>
          </button>

          {images.length > 0 && (
            <div className="image-grid">
              {images.map((item) => (
                <div className="image-tile" key={item.id}>
                  <img src={item.url} alt={item.file.name} />
                  <button
                    className="remove-image"
                    type="button"
                    onClick={() => removeImage(item.id)}
                    aria-label={`Remove ${item.file.name}`}
                  >
                    <X size={15} />
                  </button>
                  <div className="image-meta">
                    <span title={item.file.name}>{item.file.name}</span>
                    <small>{(item.file.size / 1024 / 1024).toFixed(2)} MB</small>
                    <button className="download-link" type="button" onClick={() => downloadImage(item)}>
                      <Download size={13} /> Download
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {images.length > 0 && (
            <p className="total-size">Total size: {(imageSize / 1024 / 1024).toFixed(2)} MB</p>
          )}

          <div className="section-divider" />
          <div className="field-label audience-label">Target audience</div>
          <div className="audience-options">
            {audienceOptions.map((option) => {
              const Icon = option.icon;
              return (
                <button
                  type="button"
                  key={option.value}
                  onClick={() => setAudience(option.value)}
                  className={`audience-option ${audience === option.value ? 'selected' : ''}`}
                >
                  <span className="audience-icon"><Icon size={17} /></span>
                  <span className="audience-text">
                    <strong>{option.label}</strong>
                    <small>{option.description}</small>
                  </span>
                  <span className="radio-dot" />
                </button>
              );
            })}
          </div>

          <div className="audience-warning">
            <Info size={15} />
            <span>
              PostMate will select this audience in the Facebook composer. If &ldquo;Only me&rdquo; cannot be verified, publishing stops automatically to prevent unintended visibility.
            </span>
          </div>

          <div className="action-row">
            <button className="secondary-button" type="button" onClick={copyText}>
              <Copy size={16} /> Copy text
            </button>
            <button className="primary-button" type="button" disabled={!canPublish || publishing} onClick={publishToFacebook}>
              {publishing ? <><span className="spinner" /> Publishing...</> : <><Send size={16} /> Post to Facebook</>}
            </button>
          </div>
          {notice && (
            <div className={`notice ${notice.type}`} role="status">
              {notice.type === 'success' ? <Check size={16} /> : <Info size={16} />}
              {notice.text}
            </div>
          )}
        </section>

        <aside className="side-column">
          <section className="preview-card panel">
            <div className="panel-heading">
              <div><div className="step-label">02 / PREVIEW</div><h2>Preview</h2></div>
              <span className="preview-live"><span /> LIVE</span>
            </div>
            <div className="facebook-preview">
              <div className="fake-profile">
                <div className="avatar">Y</div>
                <div className="profile-info">
                  <strong>Your Profile</strong>
                  <span>Just now · {selectedAudience.label} <selectedAudience.icon size={12} /></span>
                </div>
                <span className="more-dots">···</span>
              </div>
              <div className="preview-content">
                {content.trim() ? content : <span className="placeholder-text">Your post content will appear here...</span>}
              </div>
              {images.length > 0 && (
                <div className={`preview-images count-${Math.min(images.length, 4)}`}>
                  {images.slice(0, 4).map((item) => (
                    <img key={item.id} src={item.url} alt="Post preview" />
                  ))}
                  {images.length > 4 && <div className="more-images">+{images.length - 4}</div>}
                </div>
              )}
              <div className="preview-reactions">
                <span>👍 ❤️</span>
                <span>0 comments · 0 shares</span>
              </div>
              <div className="preview-actions">
                <span>👍 Like</span>
                <span>💬 Comment</span>
                <span>↗ Share</span>
              </div>
            </div>
            <p className="preview-footnote">* Preview is for reference only; actual Facebook layout may differ.</p>
          </section>

          <section className="launch-card">
            <div className="launch-icon"><ExternalLink size={19} /></div>
            <div className="step-label">03 / OPEN FACEBOOK</div>
            <h3>Sign in to Facebook</h3>
            <p>Open Facebook in a dedicated Chromium window to sign in or manage your session before publishing.</p>
            <button className="launch-button" type="button" onClick={openFacebook} disabled={busy}>
              {busy ? <><span className="spinner" /> Opening...</> : <>Open Facebook <ExternalLink size={15} /></>}
            </button>
            <div className="secure-note">
              <ShieldCheck size={15} />
              <span>Your login session is stored locally in a dedicated Chromium profile on your machine.</span>
            </div>
          </section>
        </aside>
      </div>

      <footer className="footer">
        <span>POSTMATE <span className="brand-dot">·</span> LOCAL TOOL</span>
        <span>Your content and images never leave your machine except to post to Facebook.</span>
      </footer>
    </main>
  );
}
