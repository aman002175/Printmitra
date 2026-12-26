'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Lang = 'en' | 'hi';

type Preset = { id: string; en: string; hi: string; w: number; h: number; pxW: number; pxH: number };

export type PhotoSheetInfo = {
  fileName: string;
  note: string;
  pages: number;
  copies: number;
  color: 'color';
  sides: 'one';
  estimate: number;
};

export const PHOTO_PRESETS: Preset[] = [
  { id: 'passport2x2', en: 'Passport · 2×2 in', hi: 'पासपोर्ट · 2×2 इंच', w: 51, h: 51, pxW: 600, pxH: 600 },
  { id: 'p35x45', en: 'Passport · 35×45 mm', hi: 'पासपोर्ट · 35×45 मिमी', w: 35, h: 45, pxW: 413, pxH: 531 },
  { id: 'sq51', en: 'Square · 51×51 mm', hi: 'स्क्वायर · 51×51 मिमी', w: 51, h: 51, pxW: 602, pxH: 602 },
  { id: 'aadhaar', en: 'Aadhaar · 35×45 mm', hi: 'आधार · 35×45 मिमी', w: 35, h: 45, pxW: 413, pxH: 531 },
  { id: 'idcard', en: 'ID card · 25×35 mm', hi: 'आईडी कार्ड · 25×35 मिमी', w: 25, h: 35, pxW: 295, pxH: 413 },
  { id: 'epassport', en: 'e-Passport · 51×51 mm', hi: 'ई-पासपोर्ट · 51×51 मिमी', w: 51, h: 51, pxW: 600, pxH: 600 },
];

const TXT = {
  title: { en: 'Passport photo · auto-crop', hi: 'पासपोर्ट फोटो · ऑटो-क्रॉप' },
  lead: {
    en: 'Upload a photo. The tool finds the face, crops it to the size you pick and builds a contact sheet. Everything runs on this phone.',
    hi: 'फोटो अपलोड करें। टूल चेहरा ढूँढकर आपके चुने साइज़ में क्रॉप करता है और शीट बनाता है। सब कुछ इसी फोन में चलता है।',
  },
  choosePhoto: { en: 'Choose a photo', hi: 'फोटो चुनें' },
  changePhoto: { en: 'Change photo', hi: 'फोटो बदलें' },
  size: { en: 'Photo size', hi: 'फोटो साइज़' },
  sheet: { en: 'Photos on one sheet', hi: 'एक शीट पर फोटो' },
  zoom: { en: 'Zoom', hi: 'ज़ूम' },
  nudge: { en: 'Nudge the crop', hi: 'क्रॉप खिसकाएँ' },
  redetect: { en: 'Auto-fit', hi: 'ऑटो-फिट' },
  preview: { en: 'Cropped photo', hi: 'क्रॉप की गई फोटो' },
  sheetPreview: { en: 'Print-ready sheet (4×6 in · 300 DPI)', hi: 'प्रिंट-रेडी शीट (4×6 इंच · 300 DPI)' },
  download: { en: 'Download sheet PNG', hi: 'शीट PNG डाउनलोड करें' },
  send: { en: 'Send sheet to shop', hi: 'शीट दुकान को भेजें' },
  sending: { en: 'Sending…', hi: 'भेज रहे हैं…' },
  noFace: { en: 'Face not found clearly. Using a centre crop — adjust with zoom and nudge.', hi: 'चेहरा साफ नहीं मिला। बीच से क्रॉप किया है — ज़ूम और खिसकाकर ठीक करें।' },
  faceFound: { en: 'Face detected.', hi: 'चेहरा मिल गया।' },
  hint: { en: 'Use a front-facing photo with a plain background for the best result.', hi: 'सामने से ली गई, सादे बैकग्राउंड वाली फोटो से सबसे अच्छा नतीजा मिलेगा।' },
  errType: { en: 'Please choose an image file (JPG, PNG or WebP).', hi: 'कृपया इमेज फाइल चुनें (JPG, PNG या WebP)।' },
  errBig: { en: 'This photo is larger than 25 MB.', hi: 'यह फोटो 25 MB से बड़ी है।' },
  errRead: { en: 'Could not read this photo. Try another one.', hi: 'यह फोटो पढ़ी नहीं जा सकी। दूसरी आज़माएँ।' },
  copiesWord: { en: 'copies', hi: 'कॉपी' },
} as const;

function tx(key: keyof typeof TXT, lang: Lang) {
  return TXT[key][lang];
}

type FaceBox = { cx: number; cy: number; size: number; auto: boolean };

async function loadImageSource(file: File): Promise<{ src: CanvasImageSource; w: number; h: number }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { src: bmp, w: bmp.width, h: bmp.height };
    } catch {
      // fall through to <img>
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('img load failed'));
      img.src = url;
    });
    return { src: img, w: img.naturalWidth || img.width, h: img.naturalHeight || img.height };
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

async function detectFace(src: CanvasImageSource, w: number, h: number): Promise<FaceBox> {
  const scale = Math.min(1, 480 / Math.max(w, h));
  const aw = Math.max(1, Math.round(w * scale));
  const ah = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = aw;
  canvas.height = ah;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { cx: w * 0.5, cy: h * 0.38, size: Math.min(w, h) * 0.36, auto: false };
  ctx.drawImage(src, 0, 0, aw, ah);

  // 1. native FaceDetector when the browser has it
  try {
    const FD = (window as unknown as { FaceDetector?: new (opts: { fastMode: boolean; maxDetectedFaces: number }) => { detect: (c: HTMLCanvasElement) => Promise<Array<{ boundingBox: { x: number; y: number; width: number; height: number } }>> } }).FaceDetector;
    if (FD) {
      const faces = await new FD({ fastMode: true, maxDetectedFaces: 1 }).detect(canvas);
      if (faces && faces.length > 0) {
        const b = faces[0].boundingBox;
        return {
          cx: (b.x + b.width / 2) / scale,
          cy: (b.y + b.height / 2) / scale,
          size: Math.max(b.width, b.height) / scale,
          auto: true,
        };
      }
    }
  } catch {
    // ignore and use the heuristic
  }

  // 2. skin-tone heuristic
  try {
    const { data } = ctx.getImageData(0, 0, aw, ah);
    const rowCounts = new Array<number>(ah).fill(0);
    const rowMin = new Array<number>(ah).fill(aw);
    const rowMax = new Array<number>(ah).fill(-1);
    let total = 0;
    const maxRow = Math.floor(ah * 0.85);
    for (let y = 0; y < maxRow; y++) {
      for (let x = 0; x < aw; x++) {
        const i = (y * aw + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (r > 80 && g > 30 && b > 15 && r > g && r > b && r - Math.min(g, b) > 15 && Math.max(r, g, b) - Math.min(r, g, b) > 12) {
          rowCounts[y]++;
          total++;
          if (x < rowMin[y]) rowMin[y] = x;
          if (x > rowMax[y]) rowMax[y] = x;
        }
      }
    }
    const peak = Math.max(...rowCounts);
    if (total > aw * ah * 0.008 && peak > aw * 0.06) {
      const th = peak * 0.22;
      let top = -1;
      let bottom = -1;
      for (let y = 0; y < maxRow; y++) {
        if (rowCounts[y] >= th) {
          if (top === -1) top = y;
          bottom = y;
        }
      }
      if (top >= 0 && bottom > top) {
        // allow a few empty rows (eyes, glasses) inside the band
        let xmin = aw;
        let xmax = -1;
        for (let y = top; y <= bottom; y++) {
          if (rowCounts[y] === 0) continue;
          if (rowMin[y] < xmin) xmin = rowMin[y];
          if (rowMax[y] > xmax) xmax = rowMax[y];
        }
        if (xmax > xmin) {
          const bw = (xmax - xmin + 1) / scale;
          const bh = (bottom - top + 1) / scale;
          return {
            cx: ((xmin + xmax) / 2) / scale,
            cy: ((top + bottom) / 2) / scale,
            size: Math.max(bw, bh * 0.82),
            auto: true,
          };
        }
      }
    }
  } catch {
    // ignore
  }

  // 3. fallback: centre-top
  return { cx: w * 0.5, cy: h * 0.38, size: Math.min(w * 0.9, h * 0.5) * 0.62, auto: false };
}

export default function PhotoTool({
  slug,
  serviceKey,
  cleanupMinutes,
  lang,
  onSent,
  toast,
}: {
  slug: string;
  serviceKey: string;
  cleanupMinutes: number;
  lang: Lang;
  onSent: (printId: string, jobs: number, info?: PhotoSheetInfo) => void;
  toast: (m: string) => void;
}) {
  const [img, setImg] = useState<{ src: CanvasImageSource; w: number; h: number } | null>(null);
  const [presetId, setPresetId] = useState('p35x45');
  const [count, setCount] = useState(6);
  const [zoom, setZoom] = useState(1);
  const [offX, setOffX] = useState(0);
  const [offY, setOffY] = useState(0);
  const [face, setFace] = useState<FaceBox | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const sheetRef = useRef<HTMLCanvasElement | null>(null);

  const preset = PHOTO_PRESETS.find((p) => p.id === presetId) || PHOTO_PRESETS[1];

  const onFile = useCallback(
    async (file: File | null | undefined) => {
      if (!file) return;
      setError('');
      if (!file.type.startsWith('image/')) {
        setError(tx('errType', lang));
        return;
      }
      if (file.size > 25 * 1024 * 1024) {
        setError(tx('errBig', lang));
        return;
      }
      setBusy(true);
      try {
        const loaded = await loadImageSource(file);
        const detected = await detectFace(loaded.src, loaded.w, loaded.h);
        setImg(loaded);
        setFace(detected);
        setZoom(1);
        setOffX(0);
        setOffY(0);
      } catch {
        setError(tx('errRead', lang));
      } finally {
        setBusy(false);
      }
    },
    [lang]
  );

  async function autoFit() {
    if (!img) return;
    setBusy(true);
    try {
      const detected = await detectFace(img.src, img.w, img.h);
      setFace(detected);
      setZoom(1);
      setOffX(0);
      setOffY(0);
    } finally {
      setBusy(false);
    }
  }

  // render cropped preview + contact sheet
  useEffect(() => {
    if (!img || !face) return;
    const pv = previewRef.current;
    const sh = sheetRef.current;
    if (!pv || !sh) return;

    const aspect = preset.pxW / preset.pxH;
    let cropH = (face.size * 1.55) / Math.max(0.5, zoom);
    let cropW = cropH * aspect;
    if (cropW > img.w) {
      cropW = img.w;
      cropH = cropW / aspect;
    }
    if (cropH > img.h) {
      cropH = img.h;
      cropW = cropH * aspect;
    }
    const cx = face.cx + offX * cropH;
    const cy = face.cy + offY * cropH;
    const sx = Math.min(Math.max(cx - cropW / 2, 0), Math.max(0, img.w - cropW));
    const sy = Math.min(Math.max(cy - cropH / 2, 0), Math.max(0, img.h - cropH));

    pv.width = preset.pxW;
    pv.height = preset.pxH;
    const pctx = pv.getContext('2d');
    if (!pctx) return;
    pctx.imageSmoothingEnabled = true;
    pctx.imageSmoothingQuality = 'high';
    pctx.fillStyle = '#ffffff';
    pctx.fillRect(0, 0, pv.width, pv.height);
    pctx.drawImage(img.src, sx, sy, cropW, cropH, 0, 0, pv.width, pv.height);

    // 4x6 inch sheet at 300 DPI
    const SW = 1200;
    const SH = 1800;
    sh.width = SW;
    sh.height = SH;
    const sctx = sh.getContext('2d');
    if (!sctx) return;
    sctx.fillStyle = '#ffffff';
    sctx.fillRect(0, 0, SW, SH);

    const cols = count === 4 ? 2 : count === 6 ? 2 : 4;
    const rows = count === 4 ? 2 : count === 6 ? 3 : 2;
    const margin = 44;
    const gap = 26;
    const maxW = (SW - margin * 2 - gap * (cols - 1)) / cols;
    const maxH = (SH - margin * 2 - gap * (rows - 1)) / rows;
    let w = maxW;
    let h = w / aspect;
    if (h > maxH) {
      h = maxH;
      w = h * aspect;
    }
    const gridW = cols * w + (cols - 1) * gap;
    const gridH = rows * h + (rows - 1) * gap;
    const startX = (SW - gridW) / 2;
    const startY = (SH - gridH) / 2;

    for (let i = 0; i < count; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = startX + col * (w + gap);
      const y = startY + row * (h + gap);
      sctx.drawImage(pv, x, y, w, h);
      sctx.strokeStyle = '#b3b3b3';
      sctx.lineWidth = 2;
      sctx.setLineDash([10, 8]);
      sctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
      sctx.setLineDash([]);
    }

    sctx.fillStyle = '#8b8b8b';
    sctx.font = '500 20px monospace';
    sctx.textAlign = 'center';
    sctx.fillText(`${preset.en} · ${count} copies · 300 DPI`, SW / 2, SH - 18);
  }, [img, face, preset, zoom, offX, offY, count]);

  async function downloadSheet() {
    const sh = sheetRef.current;
    if (!sh) return;
    sh.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `photo-sheet-${count}-${preset.id}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/png');
  }

  async function sendSheet() {
    const sh = sheetRef.current;
    if (!sh) return;
    setSending(true);
    setError('');
    try {
      const blob = await new Promise<Blob | null>((resolve) => sh.toBlob((b) => resolve(b), 'image/png'));
      if (!blob) throw new Error('Could not build the sheet.');
      const fd = new FormData();
      fd.append('service_key', serviceKey);
      fd.append('copies', '1');
      fd.append('color', 'color');
      fd.append('sides', 'one');
      fd.append('cleanup_minutes', String(cleanupMinutes || 30));
      const fileName = `photo-sheet-${count}-${preset.id}.png`;
      const sheetNote = `Photo sheet: ${count} × ${preset.en}`;
      fd.append('note', sheetNote);
      fd.append('files', new File([blob], fileName, { type: 'image/png' }));
      const res = await fetch(`/api/public/${slug}/jobs`, { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send the sheet.');
      const first = data.jobs && data.jobs[0] ? data.jobs[0] : null;
      onSent(data.printId, data.jobs?.length || 1, {
        fileName,
        note: sheetNote,
        pages: 1,
        copies: 1,
        color: 'color',
        sides: 'one',
        estimate: Number(first?.estimate) || 0,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not send the sheet.';
      setError(msg);
      toast(msg);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="panel card-pad">
        <div className="eyebrow">{tx('title', lang)}</div>
        <p className="hint" style={{ marginTop: 6, marginBottom: 14, fontSize: 14.5 }}>{tx('lead', lang)}</p>

        <input
          ref={fileRef}
          id="photo-input"
          type="file"
          accept="image/*"
          style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <div className="row row-wrap">
          <label htmlFor="photo-input" className="btn btn-ink" style={{ cursor: 'pointer' }}>
            {busy ? (lang === 'hi' ? 'फोटो पढ़ रहे हैं…' : 'Reading photo…') : img ? tx('changePhoto', lang) : tx('choosePhoto', lang)}
          </label>
          {img && (
            <button type="button" className="btn btn-sm" onClick={autoFit} disabled={busy}>
              {tx('redetect', lang)}
            </button>
          )}
          <span className="hint">{tx('hint', lang)}</span>
        </div>
        {error && (
          <div className="error-text" role="alert" style={{ marginTop: 10 }}>
            {error}
          </div>
        )}
      </div>

      {img && face && (
        <>
          <div className="grid-2">
            {/* controls + preview */}
            <div className="panel card-pad">
              <div className="spread" style={{ marginBottom: 10 }}>
                <h3 className="h3">{tx('preview', lang)}</h3>
                <span className={`tag ${face.auto ? 'tag-green' : 'tag-yellow'}`}>{face.auto ? tx('faceFound', lang) : lang === 'hi' ? 'सेंटर क्रॉप' : 'Centre crop'}</span>
              </div>
              <div className="crop-stage" style={{ minHeight: 220, padding: 14 }}>
                <canvas ref={previewRef} aria-label={tx('preview', lang)} style={{ maxHeight: 300, width: 'auto', border: '2px solid #fff', background: '#fff' }} />
              </div>
              {!face.auto && <p className="hint" style={{ marginTop: 8 }}>{tx('noFace', lang)}</p>}

              <div className="field" style={{ marginTop: 14 }}>
                <label htmlFor="photo-zoom">
                  {tx('zoom', lang)} · {zoom.toFixed(2)}×
                </label>
                <input id="photo-zoom" type="range" min={0.7} max={2.2} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} style={{ width: '100%' }} />
              </div>
              <div className="row" style={{ marginTop: 10, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <span className="label">{tx('nudge', lang)}</span>
                <div className="row" style={{ gap: 6 }}>
                  <button type="button" className="btn btn-sm" onClick={() => setOffY((v) => Math.max(-0.6, v - 0.06))} aria-label="Move crop up">
                    ↑
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => setOffY((v) => Math.min(0.6, v + 0.06))} aria-label="Move crop down">
                    ↓
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => setOffX((v) => Math.max(-0.6, v - 0.06))} aria-label="Move crop left">
                    ←
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => setOffX((v) => Math.min(0.6, v + 0.06))} aria-label="Move crop right">
                    →
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => {
                      setZoom(1);
                      setOffX(0);
                      setOffY(0);
                    }}
                  >
                    Reset
                  </button>
                </div>
              </div>
            </div>

            {/* size + sheet */}
            <div className="panel card-pad">
              <h3 className="h3" style={{ marginBottom: 10 }}>{tx('sheetPreview', lang)}</h3>
              <div className="sheet-preview">
                <canvas ref={sheetRef} aria-label={tx('sheetPreview', lang)} />
              </div>

              <div className="field" style={{ marginTop: 14 }}>
                <label>{tx('size', lang)}</label>
                <div className="opt-row">
                  {PHOTO_PRESETS.map((p) => (
                    <button key={p.id} type="button" className="btn btn-sm" aria-pressed={presetId === p.id} onClick={() => setPresetId(p.id)} style={presetId === p.id ? { background: 'var(--butter)' } : undefined}>
                      {lang === 'hi' ? p.hi : p.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field" style={{ marginTop: 14 }}>
                <label>{tx('sheet', lang)}</label>
                <div className="seg" role="group" aria-label={tx('sheet', lang)}>
                  {[4, 6, 8].map((n) => (
                    <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)}>
                      {n} {tx('copiesWord', lang)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="row row-wrap">
            <button type="button" className="btn btn-yellow" onClick={downloadSheet}>
              {tx('download', lang)}
            </button>
            <button type="button" className="btn btn-ink" onClick={sendSheet} disabled={sending}>
              {sending ? tx('sending', lang) : tx('send', lang)}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
